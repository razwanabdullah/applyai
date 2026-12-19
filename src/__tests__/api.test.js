import { describe, it, expect, vi } from "vitest";
import handler, { buildRequest, forwardToClaude, MODEL, API_URL } from "../../api/claude.js";

const ok = body => ({ status: 200, json: async () => body });

describe("buildRequest (server)", () => {
  it("sends the key, API version and a single user message", () => {
    const req = buildRequest("sk-test", "SYSTEM", "hello");
    expect(req.headers["x-api-key"]).toBe("sk-test");
    expect(req.headers["anthropic-version"]).toBe("2023-06-01");
    expect(JSON.parse(req.body)).toEqual({ model: MODEL, max_tokens: 1000, system: "SYSTEM", messages: [{ role: "user", content: "hello" }] });
  });
});

describe("forwardToClaude", () => {
  it("adds the server key and passes the reply through", async () => {
    const fetchImpl = vi.fn(async () => ok({ content: [{ type: "text", text: "hi" }] }));
    const out = await forwardToClaude({ system: "s", user: "u" }, "sk-server", fetchImpl);
    expect(out).toEqual({ status: 200, body: { content: [{ type: "text", text: "hi" }] } });
    expect(fetchImpl.mock.calls[0][0]).toBe(API_URL);
    expect(fetchImpl.mock.calls[0][1].headers["x-api-key"]).toBe("sk-server");
  });

  it("rejects bad input without calling Claude", async () => {
    const fetchImpl = vi.fn();
    expect((await forwardToClaude(null, "k", fetchImpl)).status).toBe(400);
    expect((await forwardToClaude({ system: "s", user: "  " }, "k", fetchImpl)).status).toBe(400);
    expect((await forwardToClaude({ system: "s", user: "x".repeat(20001) }, "k", fetchImpl)).status).toBe(413);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("explains a missing server key", async () => {
    const out = await forwardToClaude({ system: "s", user: "u" }, "", vi.fn());
    expect(out.status).toBe(500);
    expect(out.body.error.message).toMatch(/ANTHROPIC_API_KEY/);
  });

  it("returns 502 when Claude cannot be reached", async () => {
    const out = await forwardToClaude({ system: "s", user: "u" }, "k", async () => { throw new Error("offline"); });
    expect(out.status).toBe(502);
  });
});

describe("handler", () => {
  it("only accepts POST", async () => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; } };
    await handler({ method: "GET" }, res);
    expect(res.code).toBe(405);
    expect(res.headers.Allow).toBe("POST");
  });
});
