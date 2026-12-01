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
  assert.deepEqual((mock.calls[3].body.input as unknown[]).slice(1, 3), [reasoning, call]);
  assert.deepEqual((mock.calls[3].body.input as unknown[])[3], { type: "function_call_output", call_id: "call_1", output: '{"value":"safe [REDACTED]"}' });
  assert.deepEqual(mock.calls[2].body.input, mock.calls[3].body.input);
  assert.equal(mock.calls[1].body.store, false);
  assert.deepEqual(mock.calls[1].body.include, ["reasoning.encrypted_content"]);
  for (const call of mock.calls) assert.deepEqual(call.body.reasoning, { effort: "high" });
  const schema = ((mock.calls[1].body.tools as Record<string, unknown>[])[0].parameters as Record<string, unknown>);
  assert.deepEqual(schema.required, ["path"]);
  assert.equal(schema.additionalProperties, false);
  assert.equal(budget.snapshot().actualTokens, 250);
  assert.equal(budget.snapshot().reservedTokens, 0);
  assert.doesNotMatch(JSON.stringify(budget.snapshot()), /opaque-state|safe|secret/);
});

test("Claude preserves thinking signatures and sends all tool results immediately", async () => {
  const blocks = [
    { type: "thinking", thinking: "private reasoning", signature: "signed-state" },
    { type: "text", text: "Inspecting the two files." },
    { type: "tool_use", id: "tool_1", name: "read_file", input: { path: "app/page.tsx" } },
    { type: "tool_use", id: "tool_2", name: "read_file", input: { path: "app/layout.tsx" } },
  ];
  const mock = mockFetch([count(), { stop_reason: "tool_use", content: blocks, usage: { input_tokens: 100, output_tokens: 50 } }, count(250), claudeFinal()]);
  const result = await runAgent(request("anthropic", { effort: "high" }), ledger(), { env: { ...env, ANTHROPIC_WORKSPACE_ID: "wrkspc_example" }, fetchImpl: mock.fetchImpl });
  assert.deepEqual(result, { text: "Finished.", turns: 2 });
  const messages = mock.calls[3].body.messages as Array<Record<string, unknown>>;
  assert.deepEqual(messages[1], { role: "assistant", content: blocks });
  assert.deepEqual((messages[2].content as Array<Record<string, unknown>>).map((item) => ({ type: item.type, id: item.tool_use_id })), [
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
  }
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

test("turn exhaustion does not execute new mutations that cannot be followed up", async () => {
  let executed = 0;
  const mock = mockFetch([count(), { status: "completed", output: [{ type: "function_call", name: "read_file", call_id: "last", arguments: "{}" }], usage: { input_tokens: 100, output_tokens: 20 } }]);
  await assert.rejects(runAgent(request("openai", { maxTurns: 1, onTool: async () => { executed++; } }), ledger(), { env, fetchImpl: mock.fetchImpl }), hasCode("TURN_LIMIT"));
  assert.equal(executed, 0);
});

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
  const result = ((mock.calls[3].body.messages as Array<Record<string, unknown>>)[2].content as Array<Record<string, unknown>>)[0];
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
