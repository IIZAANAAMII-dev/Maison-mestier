import assert from "node:assert/strict";
import test from "node:test";
import { AgentError, TokenLedger, runAgent, type AgentRequest, type Provider } from "./providers.mts";

const env = { OPENAI_API_KEY: "test-openai-secret", ANTHROPIC_API_KEY: "test-anthropic-secret" };
const tool = { name: "read_file", description: "Read a safe repository file.", parameters: { type: "object", properties: { path: { type: "string" } } } };
const request = (provider: Provider, overrides: Partial<AgentRequest> = {}): AgentRequest => ({
  provider, model: provider === "openai" ? "gpt-6.2-sol" : "claude-sonnet-5-5",
  instructions: "Follow the brief and tool policy.", prompt: "Read the component and propose a change.",
  tools: [tool], onTool: async () => ({ text: "export const example = true;" }),
  maxTurns: 4, maxOutputTokens: 200, ...overrides,
});
const ledger = () => new TokenLedger({ maxTokens: 10_000, maxRequests: 8 });
const count = (input_tokens = 100) => ({ input_tokens });
const openaiFinal = (text = "Finished.") => ({
  status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text }] }],
  usage: { input_tokens: 100, output_tokens: 20 },
});
const claudeFinal = (text = "Finished.") => ({
  stop_reason: "end_turn", content: [{ type: "text", text }], usage: { input_tokens: 100, output_tokens: 20 },
});
type Captured = { url: string; body: Record<string, unknown>; init: RequestInit };
function mockFetch(responses: Array<unknown | Error | Response>) {
  const calls: Captured[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(typeof init?.body, "string");
    calls.push({ url: String(input), body: JSON.parse(init?.body as string), init: init! });
    const next = responses.shift();
    assert.notEqual(next, undefined, "An unexpected request was made");
    if (next instanceof Error) throw next;
    return next instanceof Response ? next : Response.json(next);
  }) as typeof fetch;
  return { fetchImpl, calls };
}
const hasCode = (code: string) => (error: unknown) => error instanceof AgentError && error.code === code;

test("OpenAI replays complete output and matching tool IDs without exposing reasoning", async () => {
  const reasoning = { id: "rs_1", type: "reasoning", encrypted_content: "opaque-state", summary: [] };
  const call = { id: "fc_1", type: "function_call", name: "read_file", call_id: "call_1", arguments: '{"path":"app/page.tsx"}' };
  const intermediate = { status: "completed", output: [reasoning, call], usage: { input_tokens: 100, output_tokens: 30 } };
  const mock = mockFetch([count(), intermediate, count(200), openaiFinal()]);
  const budget = ledger();
  const executed: unknown[] = [];
  const result = await runAgent(request("openai", { effort: "high", onTool: async (name, args) => {
    executed.push({ name, args });
    return { value: `safe ${env.OPENAI_API_KEY}` };
  } }), budget, { env, fetchImpl: mock.fetchImpl });
  assert.deepEqual(result, { text: "Finished.", turns: 2 });
  assert.deepEqual(executed, [{ name: "read_file", args: { path: "app/page.tsx" } }]);
  const initialInput = mock.calls[1].body.input as unknown[];
  const continuedInput = mock.calls[3].body.input as unknown[];
  assert.deepEqual(initialInput[0], { role: "user", content: [{ type: "input_text", text: request("openai").prompt }] });
  assert.deepEqual(continuedInput.slice(0, initialInput.length), initialInput);
  assert.deepEqual(continuedInput.slice(initialInput.length, initialInput.length + 2), [reasoning, call]);
  assert.deepEqual(continuedInput[initialInput.length + 2], { type: "function_call_output", call_id: "call_1", output: '{"value":"safe [REDACTED]"}' });
  assert.deepEqual(mock.calls[2].body.input, mock.calls[3].body.input);
  assert.equal(mock.calls[1].body.store, false);
  assert.deepEqual(mock.calls[1].body.include, ["reasoning.encrypted_content"]);
  for (const call of mock.calls) {
    assert.deepEqual(call.body.reasoning, { effort: "high" });
    assert.equal(call.body.instructions, request("openai").instructions);
    assert.deepEqual(call.body.tools, mock.calls[0].body.tools);
  }
  const schema = ((mock.calls[1].body.tools as Record<string, unknown>[])[0].parameters as Record<string, unknown>);
  assert.deepEqual(schema.required, ["path"]);
  assert.equal(schema.additionalProperties, false);
  assert.equal(budget.snapshot().actualTokens, 250);
  assert.equal(budget.snapshot().reservedTokens, 0);
  assert.doesNotMatch(JSON.stringify(budget.snapshot()), /opaque-state|safe|secret/);
});

test("Claude preserves thinking signatures and sends all tool results immediately", async () => {
  const blocks = [
    { type: "thinking", thinking: "", signature: "signed-state" },
    { type: "text", text: "Inspecting the two files." },
    { type: "tool_use", id: "tool_1", name: "read_file", input: { path: "app/page.tsx" } },
    { type: "tool_use", id: "tool_2", name: "read_file", input: { path: "app/layout.tsx" } },
  ];
  const mock = mockFetch([count(), { stop_reason: "tool_use", content: blocks, usage: { input_tokens: 100, output_tokens: 50 } }, count(250), claudeFinal()]);
  const result = await runAgent(request("anthropic", { effort: "high" }), ledger(), { env: { ...env, ANTHROPIC_WORKSPACE_ID: "wrkspc_example" }, fetchImpl: mock.fetchImpl });
  assert.deepEqual(result, { text: "Finished.", turns: 2 });
  const initialMessages = mock.calls[1].body.messages as Array<Record<string, unknown>>;
  const messages = mock.calls[3].body.messages as Array<Record<string, unknown>>;
  assert.deepEqual(initialMessages[0], { role: "user", content: [{ type: "text", text: request("anthropic").prompt }] });
  assert.deepEqual(messages.slice(0, initialMessages.length), initialMessages);
  assert.deepEqual(messages[initialMessages.length], { role: "assistant", content: blocks });
  assert.deepEqual((messages[initialMessages.length + 1].content as Array<Record<string, unknown>>).map((item) => ({ type: item.type, id: item.tool_use_id })), [
    { type: "tool_result", id: "tool_1" }, { type: "tool_result", id: "tool_2" },
  ]);
  const headers = mock.calls[0].init.headers as Record<string, string>;
  assert.equal(headers["anthropic-version"], "2026-10-21");
  assert.equal(headers["anthropic-workspace-id"], "wrkspc_example");
  assert.equal(headers.Authorization, `Bearer ${env.ANTHROPIC_API_KEY}`);
  assert.equal(headers["x-api-key"], undefined);
  assert.equal(mock.calls[1].body.temperature, undefined);
  assert.equal(mock.calls[1].body.max_tokens, 200);
  assert.equal(mock.calls[0].body.max_tokens, undefined);
  for (const call of mock.calls) {
    assert.deepEqual(call.body.output_config, { effort: "high" });
    assert.deepEqual(call.body.thinking, { type: "adaptive" });
    assert.equal(call.body.system, request("anthropic").instructions);
    assert.deepEqual(call.body.tools, mock.calls[0].body.tools);
  }
});

for (const provider of ["openai", "anthropic"] as const) {
  test(`${provider} appends turn and remaining budget notices and disables tools on the final turn`, async () => {
    const call = provider === "openai"
      ? { type: "function_call", call_id: "one", name: "read_file", arguments: '{"path":"app/page.tsx"}' }
      : { type: "tool_use", id: "one", name: "read_file", input: { path: "app/page.tsx" } };
    const intermediate = provider === "openai"
      ? { status: "completed", output: [call], usage: { input_tokens: 100, output_tokens: 30 } }
      : { stop_reason: "tool_use", content: [call], usage: { input_tokens: 100, output_tokens: 30 } };
    const mock = mockFetch([count(), intermediate, count(200), provider === "openai" ? openaiFinal() : claudeFinal()]);
    const budget = ledger();
    let executed = 0;
    const result = await runAgent(request(provider, { maxTurns: 2, onTool: async () => { executed++; return "component source"; } }), budget, { env, fetchImpl: mock.fetchImpl });
    assert.deepEqual(result, { text: "Finished.", turns: 2 });
    assert.equal(executed, 1);
    const field = provider === "openai" ? "input" : "messages";
    const first = mock.calls[1].body[field] as Array<Record<string, unknown>>;
    const last = mock.calls[3].body[field] as Array<Record<string, unknown>>;
    assert.deepEqual(last.slice(0, first.length), first, "existing history must remain an exact prefix");
    const notice = (items: Array<Record<string, unknown>>) => (items.at(-1)!.content as Array<{ text: string }>)[0].text;
    assert.match(notice(first), /tour 1\/2/);
    assert.match(notice(first), /10000\/10000 tokens et 8\/8 générations/);
    assert.match(notice(first), /16 appels d’outils maximum par génération/);
    assert.match(notice(first), /[Rr]épartis les autres sur les tours suivants/);
    assert.match(notice(first), /au plus 2 courts remplacements/);
    assert.match(notice(first), /plus de 32 appels d’outils est refusée/);
    assert.match(notice(last), /tour 2\/2/);
    assert.match(notice(last), /9870\/10000 tokens et 7\/8 générations/);
    assert.match(notice(last), /Dernier tour/);
    assert.deepEqual(mock.calls[2].body.tool_choice, provider === "openai" ? "none" : { type: "none" });
    assert.deepEqual(mock.calls[3].body.tool_choice, mock.calls[2].body.tool_choice);
    assert.deepEqual(mock.calls[3].body.tools, mock.calls[1].body.tools, "tools must not be removed or rewritten");
    for (const [counted, generated] of [[mock.calls[0], mock.calls[1]], [mock.calls[2], mock.calls[3]]]) {
      const common = { ...generated.body };
      for (const key of ["store", "include", "max_output_tokens", "max_tokens"]) delete common[key];
      assert.deepEqual(counted.body, common, "count and generation must share the exact context and choices");
    }
  });
}

for (const provider of ["openai", "anthropic"] as const) {
  const batch = (prefix: string, size: number) => {
    const calls = Array.from({ length: size }, (_, index) => provider === "openai"
      ? { type: "function_call", call_id: `${prefix}-${index}`, name: "read_file", arguments: JSON.stringify({ path: `${prefix}-${index}` }) }
      : { type: "tool_use", id: `${prefix}-${index}`, name: "read_file", input: { path: `${prefix}-${index}` } });
    return provider === "openai"
      ? { status: "completed", output: calls, usage: { input_tokens: 100, output_tokens: 30 } }
      : { stop_reason: "tool_use", content: calls, usage: { input_tokens: 100, output_tokens: 30 } };
  };

  test(`${provider} rejects an oversized batch without side effects and accepts one smaller proposal within the same budget`, async () => {
    const mock = mockFetch([count(), batch("rejected", 33), count(), batch("accepted", 2), count(), provider === "openai" ? openaiFinal() : claudeFinal()]);
    const executed: string[] = [];
    const budget = ledger();
    const result = await runAgent(request(provider, { maxTurns: 3, onTool: async (_name, args) => {
      executed.push((args as { path: string }).path);
      return { updated: true };
    } }), budget, { env, fetchImpl: mock.fetchImpl });
    assert.deepEqual(result, { text: "Finished.", turns: 3 });
    assert.deepEqual(executed, ["accepted-0", "accepted-1"], "no call in the rejected batch may run");
    const history = mock.calls[3].body[provider === "openai" ? "input" : "messages"] as Array<Record<string, unknown>>;
    const results = provider === "openai"
      ? history.filter(item => item.type === "function_call_output")
      : history.flatMap(item => Array.isArray(item.content) ? item.content : []).filter(item => item.type === "tool_result");
    assert.equal(results.length, 33, "every rejected call must get its matching protocol result");
    for (const [index, output] of results.entries()) {
      assert.equal(output[provider === "openai" ? "call_id" : "tool_use_id"], `rejected-${index}`);
      assert.match(String(output[provider === "openai" ? "output" : "content"]), /aucun de ces outils n’a été exécuté/);
      if (provider === "anthropic") assert.equal(output.is_error, true);
    }
    assert.equal(mock.calls.length, 6);
    assert.equal(budget.snapshot().requests, 3);
    assert.equal(budget.snapshot().actualTokens, 380);
    assert.equal(budget.snapshot().maxTokens, 10_000);
    assert.equal(budget.snapshot().maxRequests, 8);
    assert.equal(mock.calls[5].body[provider === "openai" ? "max_output_tokens" : "max_tokens"], 200);
  });

  test(`${provider} stops on a second oversized batch without executing either batch`, async () => {
    const mock = mockFetch([count(), batch("first", 33), count(), batch("second", 33)]);
    let executed = 0;
    const budget = ledger();
    await assert.rejects(runAgent(request(provider, { onTool: async () => { executed++; } }), budget, { env, fetchImpl: mock.fetchImpl }), hasCode("TOOL_LIMIT"));
    assert.equal(executed, 0);
    assert.equal(mock.calls.length, 4);
    assert.equal(budget.snapshot().requests, 2);
    assert.equal(budget.snapshot().actualTokens, 260);
  });

  test(`${provider} never turns an oversized response into an extra generation beyond the configured limit`, async () => {
    const mock = mockFetch([count(), batch("last", 33)]);
    let executed = 0;
    await assert.rejects(runAgent(request(provider, { maxTurns: 1, onTool: async () => { executed++; } }), ledger(), { env, fetchImpl: mock.fetchImpl }), hasCode("TURN_LIMIT"));
    assert.equal(executed, 0);
    assert.equal(mock.calls.length, 2);
  });

  test(`${provider} still rejects exceptionally large batches before any callback`, async () => {
    const mock = mockFetch([count(), batch("excessive", 129)]);
    let executed = 0;
    await assert.rejects(runAgent(request(provider, { onTool: async () => { executed++; } }), ledger(), { env, fetchImpl: mock.fetchImpl }), hasCode("TOOL_LIMIT"));
    assert.equal(executed, 0);
    assert.equal(mock.calls.length, 2);
  });
}

test("Claude server context editing shares the counted policy and accounts compacted input and actual usage once", async () => {
  const mock = mockFetch([
    { input_tokens: 120, context_management: { original_input_tokens: 60_000 } },
    { ...claudeFinal(), usage: { input_tokens: 110, output_tokens: 20, cache_creation_input_tokens: 5, cache_read_input_tokens: 5 },
      context_management: { applied_edits: [{ type: "clear_tool_uses_20250919", cleared_tool_uses: 10, cleared_input_tokens: 59_880 }] } },
  ]);
  const budget = new TokenLedger({ maxTokens: 1_000, maxRequests: 4 });
  await runAgent(request("anthropic"), budget, { env, fetchImpl: mock.fetchImpl });
  const policy = { edits: [{
    type: "clear_tool_uses_20250919", trigger: { type: "input_tokens", value: 30_000 },
    keep: { type: "tool_uses", value: 6 }, clear_at_least: { type: "input_tokens", value: 5_000 },
    exclude_tools: ["replace_text", "create_file"], clear_tool_inputs: false,
  }] };
  for (const call of mock.calls) {
    assert.equal((call.init.headers as Record<string, string>)["anthropic-beta"], "context-management-2025-06-27");
    assert.deepEqual(call.body.context_management, policy);
  }
  const snapshot = budget.snapshot();
  assert.equal(mock.calls.length, 2);
  assert.equal(snapshot.requests, 1);
  assert.equal(snapshot.entries[0].estimatedInputTokens, 120);
  assert.equal(snapshot.inputTokens, 120);
  assert.equal(snapshot.outputTokens, 20);
  assert.equal(snapshot.actualTokens, 140);
  assert.equal(snapshot.remainingTokens, 860);
  assert.equal(snapshot.reservedTokens, 0);
});

for (const provider of ["openai", "anthropic"] as const) {
  test(`${provider} groups tool requests but executes each edit in order`, async () => {
    const calls = ["first", "second"].map(id => provider === "openai"
      ? { type: "function_call", call_id: id, name: "read_file", arguments: JSON.stringify({ path: id }) }
      : { type: "tool_use", id, name: "read_file", input: { path: id } });
    const intermediate = provider === "openai"
      ? { status: "completed", output: calls, usage: { input_tokens: 100, output_tokens: 50 } }
      : { stop_reason: "tool_use", content: calls, usage: { input_tokens: 100, output_tokens: 50 } };
    const mock = mockFetch([count(), intermediate, count(), provider === "openai" ? openaiFinal() : claudeFinal()]);
    const events: string[] = [];
    let active = false;
    const result = await runAgent(request(provider, { onTool: async (_name, args) => {
      assert.equal(active, false, "tool execution must remain sequential");
      active = true;
      const path = (args as { path: string }).path;
      events.push(`start:${path}`);
      await Promise.resolve();
      events.push(`end:${path}`);
      active = false;
      return { updated: true };
    } }), ledger(), { env, fetchImpl: mock.fetchImpl });
    assert.equal(result.turns, 2);
    assert.deepEqual(events, ["start:first", "end:first", "start:second", "end:second"]);
    for (const call of mock.calls) {
      if (provider === "openai") assert.equal(call.body.parallel_tool_calls, true);
      else assert.deepEqual(call.body.tool_choice, { type: "auto", disable_parallel_tool_use: false });
    }
  });
}

for (const provider of ["openai", "anthropic"] as const) {
  test(`${provider} counts and generates with medium effort and preserves omission`, async () => {
    for (const effort of ["medium", undefined] as const) {
      const mock = mockFetch([count(), provider === "openai" ? openaiFinal() : claudeFinal()]);
      await runAgent(request(provider, { effort }), ledger(), { env, fetchImpl: mock.fetchImpl });
      assert.equal(mock.calls.length, 2);
      for (const call of mock.calls) {
        if (provider === "openai") {
          assert.deepEqual(call.body.reasoning, effort ? { effort } : undefined);
        } else {
          assert.deepEqual(call.body.output_config, effort ? { effort } : undefined);
          assert.deepEqual(call.body.thinking, effort ? { type: "adaptive" } : undefined);
        }
      }
    }
  });
}

test("invalid effort is rejected before any network request or reservation", async () => {
  for (const provider of ["openai", "anthropic"] as const) {
    for (const value of ["low", "max", "HIGH", "", null, 1, {}]) {
      const mock = mockFetch([]);
      const budget = ledger();
      const invalid = { ...request(provider), effort: value } as unknown as AgentRequest;
      await assert.rejects(runAgent(invalid, budget, { env, fetchImpl: mock.fetchImpl }), hasCode("INVALID_REQUEST"));
      assert.equal(mock.calls.length, 0);
      assert.equal(budget.snapshot().requests, 0);
    }
  }
});

test("a request that cannot fit is refused after counting and before generation", async () => {
  const mock = mockFetch([count()]);
  const budget = new TokenLedger({ maxTokens: 500, maxRequests: 5 });
  await assert.rejects(runAgent(request("openai"), budget, { env, fetchImpl: mock.fetchImpl }), hasCode("TOKEN_LIMIT"));
  assert.equal(mock.calls.length, 1);
  assert.match(mock.calls[0].url, /input_tokens$/);
  assert.equal(budget.snapshot().requests, 0);
});

test("request limit applies across runs and before further counting requests", async () => {
  const mock = mockFetch([count(), openaiFinal()]);
  const budget = new TokenLedger({ maxTokens: 10_000, maxRequests: 1 });
  await runAgent(request("openai"), budget, { env, fetchImpl: mock.fetchImpl });
  await assert.rejects(runAgent(request("anthropic"), budget, { env, fetchImpl: mock.fetchImpl }), hasCode("REQUEST_LIMIT"));
  assert.equal(mock.calls.length, 2);
});

test("an ambiguous generation timeout keeps its complete reservation and never retries", async () => {
  const mock = mockFetch([count(), new DOMException(`request contained ${env.OPENAI_API_KEY}`, "TimeoutError")]);
  const budget = ledger();
  await assert.rejects(runAgent(request("openai"), budget, { env, fetchImpl: mock.fetchImpl }), (error: unknown) => {
    assert.ok(error instanceof AgentError);
    assert.equal(error.code, "PROVIDER_TRANSPORT");
    assert.doesNotMatch(String(error), /test-openai-secret/);
    assert.equal(error.cause, undefined);
    return true;
  });
  assert.equal(mock.calls.length, 2);
  assert.equal(budget.snapshot().reservedTokens, 561);
  assert.equal(budget.snapshot().entries[0].status, "uncertain");
  assert.ok(mock.calls[1].init.signal);
  assert.equal(mock.calls[1].init.redirect, "error");
});

test("token-count transport failures do not reserve an unsent generation", async () => {
  const mock = mockFetch([new Error(`count error ${env.ANTHROPIC_API_KEY}`)]);
  const budget = ledger();
  await assert.rejects(runAgent(request("anthropic"), budget, { env, fetchImpl: mock.fetchImpl }), hasCode("PROVIDER_TRANSPORT"));
  assert.equal(budget.snapshot().requests, 0);
});

test("HTTP errors never surface provider bodies or secret values", async () => {
  const mock = mockFetch([count(), Response.json({ error: { message: env.OPENAI_API_KEY, code: env.ANTHROPIC_API_KEY } }, { status: 401 })]);
  await assert.rejects(runAgent(request("openai"), ledger(), { env, fetchImpl: mock.fetchImpl }), (error: unknown) => {
    assert.ok(error instanceof AgentError);
    assert.equal(error.status, 401);
    assert.match(error.message, /HTTP 401/);
    assert.doesNotMatch(JSON.stringify(error), /test-openai-secret|test-anthropic-secret/);
    return true;
  });
});

for (const provider of ["openai", "anthropic"] as const) {
  test(`${provider} rejects truncated output before invoking a tool and records usage`, async () => {
    let executed = 0;
    const output = provider === "openai"
      ? { status: "incomplete", output: [{ type: "function_call", name: "read_file", call_id: "one", arguments: "{}" }], usage: { input_tokens: 100, output_tokens: 200 } }
      : { stop_reason: "max_tokens", content: [{ type: "tool_use", id: "one", name: "read_file", input: {} }], usage: { input_tokens: 100, output_tokens: 200 } };
    const mock = mockFetch([count(), output]);
    const budget = ledger();
    await assert.rejects(runAgent(request(provider, { onTool: async () => { executed++; } }), budget, { env, fetchImpl: mock.fetchImpl }), hasCode("MODEL_TRUNCATED"));
    assert.equal(executed, 0);
    assert.equal(budget.snapshot().actualTokens, 300);
    assert.equal(budget.snapshot().reservedTokens, 0);
  });

  test(`${provider} counts and submits the same base64 image`, async () => {
    const mock = mockFetch([count(), provider === "openai" ? openaiFinal() : claudeFinal()]);
    await runAgent(request(provider, { images: [{ mimeType: "image/png", data: "aW1hZ2U=" }] }), ledger(), { env, fetchImpl: mock.fetchImpl });
    const field = provider === "openai" ? "input" : "messages";
    assert.deepEqual(mock.calls[0].body[field], mock.calls[1].body[field]);
    assert.match(JSON.stringify(mock.calls[0].body[field]), /aW1hZ2U=/);
  });
}

test("Claude cache creation and cache reads are included once in actual input usage", async () => {
  const response = { ...claudeFinal(), usage: { input_tokens: 100, output_tokens: 20, cache_creation_input_tokens: 40, cache_read_input_tokens: 60, cache_creation: { ephemeral_5m_input_tokens: 40 } } };
  const mock = mockFetch([count(200), response]);
  const budget = ledger();
  await runAgent(request("anthropic"), budget, { env, fetchImpl: mock.fetchImpl });
  assert.equal(budget.snapshot().inputTokens, 200);
  assert.equal(budget.snapshot().actualTokens, 220);
  const snapshot = budget.snapshot();
  snapshot.entries[0].inputTokens = 999;
  assert.equal(budget.snapshot().inputTokens, 200);
});

test("unusable usage accounting keeps the reservation instead of assuming zero cost", async () => {
  const mock = mockFetch([count(), { ...openaiFinal(), usage: null }]);
  const budget = ledger();
  await assert.rejects(runAgent(request("openai"), budget, { env, fetchImpl: mock.fetchImpl }), hasCode("INVALID_USAGE"));
  assert.equal(budget.snapshot().reservedTokens, 561);
});

test("unexpected provider token drift stops the mission after recording actual usage", async () => {
  const mock = mockFetch([count(), { ...openaiFinal(), usage: { input_tokens: 900, output_tokens: 200 } }]);
  const budget = new TokenLedger({ maxTokens: 1_000, maxRequests: 4 });
  await assert.rejects(runAgent(request("openai"), budget, { env, fetchImpl: mock.fetchImpl }), hasCode("ACTUAL_TOKEN_LIMIT"));
  assert.equal(budget.snapshot().actualTokens, 1_100);
  assert.equal(budget.snapshot().reservedTokens, 0);
});

for (const provider of ["openai", "anthropic"] as const) {
  test(`${provider} refuses any tool returned despite the final-turn prohibition`, async () => {
    let executed = 0;
    const response = provider === "openai"
      ? { status: "completed", output: [{ type: "function_call", name: "read_file", call_id: "last", arguments: "{}" }], usage: { input_tokens: 100, output_tokens: 20 } }
      : { stop_reason: "tool_use", content: [{ type: "tool_use", name: "read_file", id: "last", input: {} }], usage: { input_tokens: 100, output_tokens: 20 } };
    const mock = mockFetch([count(), response]);
    await assert.rejects(runAgent(request(provider, { maxTurns: 1, onTool: async () => { executed++; } }), ledger(), { env, fetchImpl: mock.fetchImpl }), hasCode("TURN_LIMIT"));
    assert.equal(executed, 0);
    for (const call of mock.calls) assert.deepEqual(call.body.tool_choice, provider === "openai" ? "none" : { type: "none" });
  });
}

test("duplicate tool call IDs are rejected before any callback is run", async () => {
  let executed = 0;
  const call = { type: "tool_use", id: "same", name: "read_file", input: {} };
  const mock = mockFetch([count(), { stop_reason: "tool_use", content: [call, call], usage: { input_tokens: 100, output_tokens: 20 } }]);
  await assert.rejects(runAgent(request("anthropic", { onTool: async () => { executed++; } }), ledger(), { env, fetchImpl: mock.fetchImpl }), hasCode("PROVIDER_PROTOCOL"));
  assert.equal(executed, 0);
});

test("tool errors are linked to the correct call and redact known credentials", async () => {
  const call = { type: "tool_use", id: "failed-tool", name: "read_file", input: { path: "app/page.tsx" } };
  const mock = mockFetch([count(), { stop_reason: "tool_use", content: [call], usage: { input_tokens: 100, output_tokens: 20 } }, count(), claudeFinal()]);
  await runAgent(request("anthropic", { onTool: async () => { throw new Error(`Access refused: ${env.ANTHROPIC_API_KEY}`); } }), ledger(), { env, fetchImpl: mock.fetchImpl });
  const result = (mock.calls[3].body.messages as Array<{ content: Array<Record<string, unknown>> }>).flatMap(message => message.content).find(block => block.type === "tool_result")!;
  assert.equal(result.tool_use_id, "failed-tool");
  assert.equal(result.is_error, true);
  assert.match(String(result.content), /Access refused/);
  assert.doesNotMatch(String(result.content), /test-anthropic-secret/);
});

test("missing credentials fail before any network request", async () => {
  const mock = mockFetch([]);
  await assert.rejects(runAgent(request("openai"), ledger(), { env: {}, fetchImpl: mock.fetchImpl }), hasCode("MISSING_CREDENTIAL"));
  assert.equal(mock.calls.length, 0);
});

test("invalid token counts prevent generation", async () => {
  for (const value of [-1, 1.5, "100", null]) {
    const mock = mockFetch([{ input_tokens: value }]);
    await assert.rejects(runAgent(request("openai"), ledger(), { env, fetchImpl: mock.fetchImpl }), hasCode("INVALID_COUNT"));
    assert.equal(mock.calls.length, 1);
  }
});
