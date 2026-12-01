/**
 * Small, provider-neutral tool loop. This module never executes project code,
 * persists credentials, logs model payloads, or retries an uncertain request.
 * Only visible final text leaves runAgent; private reasoning stays in memory.
 */

export type Provider = "openai" | "anthropic";
export type ToolDefinition = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};
export type AgentRequest = {
  provider: Provider;
  model: string;
  effort?: "medium" | "high";
  instructions: string;
  prompt: string;
  tools: ToolDefinition[];
  onTool: (name: string, args: unknown) => Promise<unknown>;
  images?: Array<{ mimeType: string; data: string }>;
  maxTurns: number;
  maxOutputTokens: number;
};
export type LedgerEntry = {
  id: number;
  provider: Provider;
  model: string;
  estimatedInputTokens: number;
  reservation: number;
  status: "reserved" | "completed" | "uncertain";
  inputTokens: number | null;
  outputTokens: number | null;
};
export type LedgerSnapshot = {
  maxTokens: number;
  maxRequests: number;
  requests: number;
  completedRequests: number;
  inputTokens: number;
  outputTokens: number;
  actualTokens: number;
  reservedTokens: number;
  accountedTokens: number;
  remainingTokens: number;
  entries: LedgerEntry[];
};

/** Errors intentionally exclude upstream bodies, model text and credentials. */
export class AgentError extends Error {
  readonly code: string;
  readonly provider?: Provider;
  readonly status?: number;

  constructor(code: string, message: string, provider?: Provider, status?: number) {
    super(message);
    this.name = "AgentError";
    this.code = code;
    this.provider = provider;
    this.status = status;
  }
}

function integer(value: unknown, minimum = 0): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}

/**
 * A mission-wide token reservation ledger, shared across providers and repairs.
 * Token counters are estimates: reserve a small margin, reconcile actual usage,
 * and stop if provider accounting exceeds the configured token ceiling.
 * This is not a currency spending guarantee.
 */
export class TokenLedger {
  readonly maxTokens: number;
  readonly maxRequests: number;
  #entries: LedgerEntry[] = [];

  constructor(options: { maxTokens: number; maxRequests: number }) {
    if (!integer(options.maxTokens, 1) || !integer(options.maxRequests, 1)) {
      throw new AgentError("INVALID_BUDGET", "Token and request limits must be positive integers.");
    }
    this.maxTokens = options.maxTokens;
    this.maxRequests = options.maxRequests;
  }

  assertCanRequest(): void {
    if (this.#entries.length >= this.maxRequests) {
      throw new AgentError("REQUEST_LIMIT", "The mission's model request limit has been reached.");
    }
    if (this.snapshot().accountedTokens >= this.maxTokens) {
      throw new AgentError("TOKEN_LIMIT", "The mission's token limit has been reached.");
    }
  }

  reserve(provider: Provider, model: string, inputTokens: number, maxOutputTokens: number): number {
    this.assertCanRequest();
    if (!integer(inputTokens) || !integer(maxOutputTokens, 1)) {
      throw new AgentError("INVALID_USAGE", "The provider returned an invalid token count.", provider);
    }
    // Anthropic documents small differences between token counts and billed input.
    const reservation = Math.ceil(inputTokens * 1.05) + 256 + maxOutputTokens;
    if (!Number.isSafeInteger(reservation) || this.snapshot().accountedTokens + reservation > this.maxTokens) {
      throw new AgentError("TOKEN_LIMIT", "The next request cannot fit within the remaining token reserve.", provider);
    }
    const id = this.#entries.length + 1;
    this.#entries.push({ id, provider, model, estimatedInputTokens: inputTokens, reservation, status: "reserved", inputTokens: null, outputTokens: null });
    return id;
  }

  complete(id: number, inputTokens: number, outputTokens: number): void {
    const entry = this.#entries.find((item) => item.id === id);
    if (!entry || entry.status === "completed" || !integer(inputTokens) || !integer(outputTokens)) {
      throw new AgentError("INVALID_USAGE", "The provider did not return usable token accounting.");
    }
    entry.status = "completed";
    entry.inputTokens = inputTokens;
    entry.outputTokens = outputTokens;
    if (this.snapshot().accountedTokens > this.maxTokens) {
      throw new AgentError("ACTUAL_TOKEN_LIMIT", "Actual provider usage exceeded the token reserve; the mission has stopped.", entry.provider);
    }
  }

  uncertain(id: number): void {
    const entry = this.#entries.find((item) => item.id === id);
    if (entry && entry.status === "reserved") entry.status = "uncertain";
  }

  snapshot(): LedgerSnapshot {
    let inputTokens = 0;
    let outputTokens = 0;
    let reservedTokens = 0;
    let completedRequests = 0;
    for (const entry of this.#entries) {
      if (entry.status === "completed") {
        completedRequests++;
        inputTokens += entry.inputTokens ?? 0;
        outputTokens += entry.outputTokens ?? 0;
      } else {
        reservedTokens += entry.reservation;
      }
    }
    const actualTokens = inputTokens + outputTokens;
    const accountedTokens = actualTokens + reservedTokens;
    return {
      maxTokens: this.maxTokens, maxRequests: this.maxRequests,
      requests: this.#entries.length, completedRequests, inputTokens, outputTokens,
      actualTokens, reservedTokens, accountedTokens,
      remainingTokens: Math.max(0, this.maxTokens - accountedTokens),
      entries: this.#entries.map((entry) => ({ ...entry })),
    };
  }
}

type JsonObject = Record<string, unknown>;
type RunOptions = { fetchImpl?: typeof fetch; env?: Record<string, string | undefined> };
const ENDPOINTS = {
  openai: { count: "https://api.openai.com/v1/responses/input_tokens", generate: "https://api.openai.com/v1/responses" },
  anthropic: { count: "https://api.anthropic.com/v1/messages/count_tokens", generate: "https://api.anthropic.com/v1/messages" },
} as const;
const REQUEST_TIMEOUT_MS = 120_000;
const MAX_TOOL_RESULT_CHARS = 120_000;
const MAX_RESPONSE_CHARS = 16 * 1024 * 1024;
const MAX_TOOLS_PER_TURN = 32;
// A completed but oversized batch can be rejected back to the model once.
// No requested action runs; transport failures and truncated responses still stop.
const MAX_RECOVERABLE_TOOL_CALLS = 128;
const OVERSIZED_BATCH_ERROR = JSON.stringify({ error: "Lot refusé intégralement : aucun de ces outils n’a été exécuté. Reprends avec au plus 16 lectures ou 2 courts remplacements dans ce tour, puis répartis le reste sur les tours disponibles. Une seconde réponse de plus de 32 appels arrête la mission." });
// The server clears old tool results without changing the signed client history.
// https://platform.claude.com/docs/en/build-with-claude/context-editing
const ANTHROPIC_CONTEXT_MANAGEMENT = {
  edits: [{
    type: "clear_tool_uses_20250919",
    trigger: { type: "input_tokens", value: 30_000 },
    keep: { type: "tool_uses", value: 6 },
    clear_at_least: { type: "input_tokens", value: 5_000 },
    exclude_tools: ["replace_text", "create_file"],
    clear_tool_inputs: false,
  }],
};

function object(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function strictSchema(schema: JsonObject, depth = 0): JsonObject {
  if (depth > 20) throw new AgentError("INVALID_TOOL", "Tool schemas are nested too deeply.");
  const result: JsonObject = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === "properties" && object(value)) {
      const properties: JsonObject = {};
      for (const [name, child] of Object.entries(value)) {
        if (!object(child)) throw new AgentError("INVALID_TOOL", "A tool parameter has an invalid schema.");
        properties[name] = strictSchema(child, depth + 1);
      }
      result.properties = properties;
    } else if (key === "items" && object(value)) {
      result.items = strictSchema(value, depth + 1);
    } else if (["anyOf", "oneOf", "allOf"].includes(key) && Array.isArray(value)) {
      result[key] = value.map((child) => {
        if (!object(child)) throw new AgentError("INVALID_TOOL", "A tool parameter has an invalid schema.");
        return strictSchema(child, depth + 1);
      });
    } else {
      result[key] = value;
    }
  }
  if (schema.type === "object" || (Array.isArray(schema.type) && schema.type.includes("object"))) {
    if (!object(result.properties)) result.properties = {};
    result.additionalProperties = false;
    result.required = Object.keys(result.properties as JsonObject);
  }
  return result;
}

function validateRequest(request: AgentRequest): void {
  if (!["openai", "anthropic"].includes(request.provider)
    || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,127}$/.test(request.model)
    || (request.effort !== undefined && request.effort !== "medium" && request.effort !== "high")
    || !integer(request.maxTurns, 1) || request.maxTurns > 64
    || !integer(request.maxOutputTokens, 1) || request.maxOutputTokens > 128_000
    || typeof request.instructions !== "string" || typeof request.prompt !== "string"
    || !Array.isArray(request.tools) || request.tools.length > 32
    || typeof request.onTool !== "function") {
    throw new AgentError("INVALID_REQUEST", "The agent configuration is invalid.");
  }
  const names = new Set<string>();
  for (const tool of request.tools) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(tool.name) || names.has(tool.name)
      || typeof tool.description !== "string" || !object(tool.parameters) || tool.parameters.type !== "object") {
      throw new AgentError("INVALID_TOOL", "The tool definitions are invalid.");
    }
    names.add(tool.name);
  }
  const images = request.images ?? [];
  if (images.length > 12 || images.some((image) =>
    !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(image.mimeType)
    || typeof image.data !== "string" || image.data.length > 8 * 1024 * 1024
    || !/^[a-zA-Z0-9+/]+={0,2}$/.test(image.data))) {
    throw new AgentError("INVALID_IMAGE", "Agent images must be bounded base64 raster images.");
  }
}

function redactor(env: Record<string, string | undefined>): (text: string) => string {
  const secrets = [env.OPENAI_API_KEY, env.ANTHROPIC_API_KEY]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .flatMap((value) => [value, value.trim()]);
  return (text) => {
    let result = text;
    for (const secret of secrets) result = result.replaceAll(secret, "[REDACTED]");
    return result;
  };
}

async function postJson(
  provider: Provider, kind: "count" | "generate", body: JsonObject,
  headers: Record<string, string>, fetchImpl: typeof fetch,
): Promise<JsonObject> {
  try {
    const response = await fetchImpl(ENDPOINTS[provider][kind], {
      method: "POST", headers, body: JSON.stringify(body),
      redirect: "error", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new AgentError("PROVIDER_HTTP", `${provider} ${kind} request failed (HTTP ${response.status}).`, provider, response.status);
    }
    const text = await response.text();
    if (text.length > MAX_RESPONSE_CHARS) throw new AgentError("PROVIDER_RESPONSE", "The provider response exceeded the allowed size.", provider);
    const result: unknown = JSON.parse(text);
    if (!object(result)) throw new AgentError("PROVIDER_RESPONSE", "The provider returned an invalid response.", provider);
    return result;
  } catch (error) {
    if (error instanceof AgentError) throw error;
    // Do not attach the original error: SDK/fetch errors may contain credentials.
    throw new AgentError("PROVIDER_TRANSPORT", `${provider} ${kind} request could not be completed. No automatic retry was attempted.`, provider);
  }
}

function usage(provider: Provider, response: JsonObject): { input: number; output: number } {
  if (!object(response.usage) || !integer(response.usage.input_tokens) || !integer(response.usage.output_tokens)) {
    throw new AgentError("INVALID_USAGE", "The provider did not return usable token accounting.", provider);
  }
  let input = response.usage.input_tokens;
  if (provider === "anthropic") {
    for (const key of ["cache_creation_input_tokens", "cache_read_input_tokens"]) {
      const value = response.usage[key];
      if (value !== undefined && value !== null) {
        if (!integer(value)) throw new AgentError("INVALID_USAGE", "The provider returned invalid cache accounting.", provider);
        input += value;
      }
    }
  }
  if (!Number.isSafeInteger(input)) throw new AgentError("INVALID_USAGE", "The provider returned invalid usage totals.", provider);
  return { input, output: response.usage.output_tokens };
}

async function accountedRequest(
  provider: Provider, model: string, countBody: JsonObject, generationBody: JsonObject,
  maxOutputTokens: number, ledger: TokenLedger,
  headers: Record<string, string>, fetchImpl: typeof fetch,
): Promise<JsonObject> {
  ledger.assertCanRequest();
  const count = await postJson(provider, "count", countBody, headers, fetchImpl);
  if (!integer(count.input_tokens)) throw new AgentError("INVALID_COUNT", "The provider did not return a valid input token count.", provider);
  const reservation = ledger.reserve(provider, model, count.input_tokens, maxOutputTokens);
  try {
    const response = await postJson(provider, "generate", generationBody, headers, fetchImpl);
    const tokens = usage(provider, response);
    ledger.complete(reservation, tokens.input, tokens.output);
    return response;
  } catch (error) {
    ledger.uncertain(reservation);
    throw error;
  }
}

async function executeTool(
  request: AgentRequest, name: string, args: unknown, redact: (value: string) => string,
): Promise<{ text: string; isError: boolean }> {
  if (!request.tools.some((tool) => tool.name === name) || !object(args)) {
    return { text: JSON.stringify({ error: "Unknown tool or invalid arguments." }), isError: true };
  }
  try {
    const result = await request.onTool(name, args);
    const text = redact(typeof result === "string" ? result : JSON.stringify(result ?? null));
    if (text.length > MAX_TOOL_RESULT_CHARS) {
      return { text: JSON.stringify({ error: "Tool output exceeded the limit. Use narrower arguments." }), isError: true };
    }
    return { text, isError: false };
  } catch (error) {
    const message = error instanceof Error ? redact(error.message).slice(0, 600) : "Tool execution failed.";
    return { text: JSON.stringify({ error: message }), isError: true };
  }
}

function checkCallIds(calls: JsonObject[], key: string, seen: Set<string>, provider: Provider): void {
  if (calls.length > MAX_RECOVERABLE_TOOL_CALLS) throw new AgentError("TOOL_LIMIT", "The provider requested too many tools in one turn.", provider);
  const batch = new Set<string>();
  for (const call of calls) {
    const id = call[key];
    if (typeof id !== "string" || !id || seen.has(id) || batch.has(id) || typeof call.name !== "string") {
      throw new AgentError("PROVIDER_PROTOCOL", "The provider returned duplicate or invalid tool call identifiers.", provider);
    }
    batch.add(id);
  }
  for (const id of batch) seen.add(id);
}

function turnNotice(request: AgentRequest, turn: number, ledger: TokenLedger): string {
  const budget = ledger.snapshot();
  return `État du contrôleur avant génération : tour ${turn}/${request.maxTurns}. Budget restant de la mission : ${budget.remainingTokens}/${budget.maxTokens} tokens et ${budget.maxRequests - budget.requests}/${budget.maxRequests} générations. Ce budget est partagé avec les étapes suivantes. ${turn === request.maxTurns
    ? "Dernier tour : aucun nouvel outil. Fournis le compte rendu des travaux réellement effectués et indique ce qui reste à faire, sans prétendre avoir passé des contrôles non fournis."
    : "Regroupe les lectures utiles en lots de 16 appels d’outils maximum par génération ; pour les écritures, au plus 2 courts remplacements par génération. Répartis les autres sur les tours suivants. Ne répète pas des fonctions entières dans old_text/new_text : cible les quelques lignes à changer. Toute réponse contenant plus de 32 appels d’outils est refusée intégralement, sans aucune exécution ; une seule nouvelle proposition plus petite est permise, dans les mêmes budgets. Réserve le dernier tour au compte rendu."}`;
}

async function runOpenAI(
  request: AgentRequest, ledger: TokenLedger, headers: Record<string, string>,
  fetchImpl: typeof fetch, redact: (value: string) => string,
): Promise<{ text: string; turns: number }> {
  const content: JsonObject[] = [{ type: "input_text", text: request.prompt }];
  for (const image of request.images ?? []) {
    content.push({ type: "input_image", image_url: `data:${image.mimeType};base64,${image.data}`, detail: "auto" });
  }
  const input: JsonObject[] = [{ role: "user", content }];
  const tools = request.tools.map((tool) => ({ type: "function", name: tool.name, description: tool.description, parameters: strictSchema(tool.parameters), strict: true }));
  const seen = new Set<string>();
  let rejectedOversizedBatch = false;
  for (let turn = 1; turn <= request.maxTurns; turn++) {
    // Updates are append-only: changing the original prompt or previous tool
    // results can invalidate reasoning bound to that prefix.
    input.push({ role: "user", content: [{ type: "input_text", text: turnNotice(request, turn, ledger) }] });
    const countBody: JsonObject = {
      model: request.model, instructions: request.instructions, input,
      ...(request.effort ? { reasoning: { effort: request.effort } } : {}),
      // Several tool requests may share one generation. Execution below stays
      // sequential, so dependent edits never race and permissions stay unchanged.
      ...(tools.length ? { tools, parallel_tool_calls: true, ...(turn === request.maxTurns ? { tool_choice: "none" } : {}) } : {}),
    };
    const response = await accountedRequest("openai", request.model, countBody, {
      ...countBody, store: false, include: ["reasoning.encrypted_content"], max_output_tokens: request.maxOutputTokens,
    }, request.maxOutputTokens, ledger, headers, fetchImpl);
    if (response.status !== "completed") {
      throw new AgentError(response.status === "incomplete" ? "MODEL_TRUNCATED" : "MODEL_FAILED", "The OpenAI response did not complete; its output will not be accepted.", "openai");
    }
    if (!Array.isArray(response.output) || !response.output.every(object)) {
      throw new AgentError("PROVIDER_PROTOCOL", "OpenAI returned an invalid output sequence.", "openai");
    }
    const output = response.output as JsonObject[];
    const calls = output.filter((item) => item.type === "function_call");
    if (!calls.length) {
      let refused = false;
      const text = output.filter((item) => item.type === "message").flatMap((item) => Array.isArray(item.content) ? item.content : [])
        .filter((item): item is JsonObject => object(item)).map((item) => {
          if (item.type === "refusal") refused = true;
          return item.type === "output_text" && typeof item.text === "string" ? item.text : "";
        }).filter(Boolean).join("\n").trim();
      if (refused) throw new AgentError("MODEL_REFUSED", "The OpenAI model declined this task.", "openai");
      if (!text) throw new AgentError("EMPTY_RESPONSE", "OpenAI returned no final text.", "openai");
      return { text: redact(text), turns: turn };
    }
    if (turn === request.maxTurns) throw new AgentError("TURN_LIMIT", "The agent reached its turn limit before completing the task.", "openai");
    checkCallIds(calls, "call_id", seen, "openai");
    const oversized = calls.length > MAX_TOOLS_PER_TURN;
    if (oversized && rejectedOversizedBatch) throw new AgentError("TOOL_LIMIT", "The provider repeated an oversized tool batch; no tools in that batch were executed.", "openai");
    rejectedOversizedBatch ||= oversized;
    // Keep every output item, including encrypted reasoning, in its original order.
    input.push(...output);
    for (const call of calls) {
      let args: unknown;
      try { args = typeof call.arguments === "string" ? JSON.parse(call.arguments) : null; } catch { args = null; }
      const result = oversized ? { text: OVERSIZED_BATCH_ERROR, isError: true } : await executeTool(request, call.name as string, args, redact);
      input.push({ type: "function_call_output", call_id: call.call_id, output: result.text });
    }
  }
  throw new AgentError("TURN_LIMIT", "The agent did not complete within its turn limit.", "openai");
}

async function runAnthropic(
  request: AgentRequest, ledger: TokenLedger, headers: Record<string, string>,
  fetchImpl: typeof fetch, redact: (value: string) => string,
): Promise<{ text: string; turns: number }> {
  const content: JsonObject[] = [{ type: "text", text: request.prompt }];
  for (const image of request.images ?? []) {
    content.push({ type: "image", source: { type: "base64", media_type: image.mimeType, data: image.data } });
  }
  const messages: JsonObject[] = [{ role: "user", content }];
  const tools = request.tools.map((tool) => ({ name: tool.name, description: tool.description, input_schema: strictSchema(tool.parameters) }));
  const seen = new Set<string>();
  let rejectedOversizedBatch = false;
  for (let turn = 1; turn <= request.maxTurns; turn++) {
    // All tool results stay immediately after their assistant turn; the notice
    // follows them in a new message and is never rewritten on a later turn.
    messages.push({ role: "user", content: [{ type: "text", text: turnNotice(request, turn, ledger) }] });
    const countBody: JsonObject = {
      model: request.model, system: request.instructions, messages,
      ...(request.effort ? { output_config: { effort: request.effort }, thinking: { type: "adaptive" } } : {}),
      ...(tools.length ? {
        tools,
        tool_choice: turn === request.maxTurns ? { type: "none" } : { type: "auto", disable_parallel_tool_use: false },
        context_management: ANTHROPIC_CONTEXT_MANAGEMENT,
      } : {}),
    };
    const response = await accountedRequest("anthropic", request.model, countBody, {
      ...countBody, max_tokens: request.maxOutputTokens,
    }, request.maxOutputTokens, ledger, headers, fetchImpl);
    if (response.stop_reason === "max_tokens") throw new AgentError("MODEL_TRUNCATED", "The Claude response reached its output limit and will not be accepted.", "anthropic");
    if (response.stop_reason === "refusal") throw new AgentError("MODEL_REFUSED", "The Claude model declined this task.", "anthropic");
    if (!Array.isArray(response.content) || !response.content.every(object)) {
      throw new AgentError("PROVIDER_PROTOCOL", "Claude returned an invalid content sequence.", "anthropic");
    }
    const blocks = response.content as JsonObject[];
    const calls = blocks.filter((block) => block.type === "tool_use");
    if (!calls.length && response.stop_reason === "end_turn") {
      const text = blocks.filter((block) => block.type === "text" && typeof block.text === "string").map((block) => block.text).join("\n").trim();
      if (!text) throw new AgentError("EMPTY_RESPONSE", "Claude returned no final text.", "anthropic");
      return { text: redact(text), turns: turn };
    }
    if (response.stop_reason !== "tool_use" || !calls.length) {
      throw new AgentError("MODEL_FAILED", "The Claude response did not complete; its output will not be accepted.", "anthropic");
    }
    if (turn === request.maxTurns) throw new AgentError("TURN_LIMIT", "The agent reached its turn limit before completing the task.", "anthropic");
    checkCallIds(calls, "id", seen, "anthropic");
    const oversized = calls.length > MAX_TOOLS_PER_TURN;
    if (oversized && rejectedOversizedBatch) throw new AgentError("TOOL_LIMIT", "The provider repeated an oversized tool batch; no tools in that batch were executed.", "anthropic");
    rejectedOversizedBatch ||= oversized;
    // Preserve thinking signatures and all content blocks exactly as returned.
    messages.push({ role: "assistant", content: blocks });
    const results: JsonObject[] = [];
    for (const call of calls) {
      const result = oversized ? { text: OVERSIZED_BATCH_ERROR, isError: true } : await executeTool(request, call.name as string, call.input, redact);
      results.push({ type: "tool_result", tool_use_id: call.id, content: result.text, ...(result.isError ? { is_error: true } : {}) });
    }
    messages.push({ role: "user", content: results });
  }
  throw new AgentError("TURN_LIMIT", "The agent did not complete within its turn limit.", "anthropic");
}

export async function runAgent(request: AgentRequest, ledger: TokenLedger, options: RunOptions = {}): Promise<{ text: string; turns: number }> {
  validateRequest(request);
  const env = options.env ?? process.env;
  const keyName = request.provider === "openai" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY";
  const apiKey = env[keyName]?.trim();
  if (!apiKey || /[\r\n]/.test(apiKey)) throw new AgentError("MISSING_CREDENTIAL", `Configure ${keyName} in the workflow secrets.`, request.provider);
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" };
  if (request.provider === "anthropic") {
    headers["anthropic-version"] = "2026-10-21";
    if (request.tools.length) headers["anthropic-beta"] = "context-management-2025-06-27";
    if (env.ANTHROPIC_WORKSPACE_ID?.trim()) {
      if (/[\r\n]/.test(env.ANTHROPIC_WORKSPACE_ID)) throw new AgentError("INVALID_WORKSPACE", "The Anthropic workspace identifier is invalid.", "anthropic");
      headers["anthropic-workspace-id"] = env.ANTHROPIC_WORKSPACE_ID.trim();
    }
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const redact = redactor(env);
  return request.provider === "openai"
    ? runOpenAI(request, ledger, headers, fetchImpl, redact)
    : runAnthropic(request, ledger, headers, fetchImpl, redact);
}
