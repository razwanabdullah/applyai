import { describe, it, expect, vi } from "vitest";
import { buildRequest, extractText, parseModelJSON, callClaude, callClaudeJSON, JSON_ONLY, MODEL } from "../lib/claude.js";

const okResponse = text => ({ ok: true, status: 200, json: async () => ({ content: [{ type: "text", text }] }) });

describe("buildRequest", () => {
  it("sends the key, API version and a single user message", () => {
    const req = buildRequest("sk-test", "SYSTEM", "hello");
    expect(req.method).toBe("POST");
    expect(req.headers["x-api-key"]).toBe("sk-test");
    expect(req.headers["anthropic-version"]).toBe("2023-06-01");
    const body = JSON.parse(req.body);
    expect(body).toEqual({ model: MODEL, max_tokens: 1000, system: "SYSTEM", messages: [{ role: "user", content: "hello" }] });
  });
});

describe("extractText", () => {
  it("joins text blocks and ignores others", () => {
    expect(extractText({ content: [{ type: "text", text: "a" }, { type: "tool_use" }, { type: "text", text: "b" }] })).toBe("ab");
  });
  it("handles an empty reply", () => {
    expect(extractText(undefined)).toBe("");
  });
});

describe("parseModelJSON", () => {
  it("parses plain JSON", () => {
    expect(parseModelJSON('{"score": 80}')).toEqual({ score: 80 });
  });
  it("strips markdown fences", () => {
    expect(parseModelJSON('```json\n{"score": 80}\n```')).toEqual({ score: 80 });
  });
  it("finds the object inside surrounding text", () => {
    expect(parseModelJSON('Here you go: {"a": {"b": 1}} Hope that helps!')).toEqual({ a: { b: 1 } });
  });
  it("returns null for non-JSON", () => {
    expect(parseModelJSON("Sorry, I can't do that.")).toBeNull();
    expect(parseModelJSON("{broken")).toBeNull();
    expect(parseModelJSON(null)).toBeNull();
  });
});

describe("callClaude", () => {
  it("refuses to call without a key", async () => {
    const fetchImpl = vi.fn();
    await expect(callClaude("", "s", "u", fetchImpl)).rejects.toThrow(/API key/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns the reply text", async () => {
    const fetchImpl = vi.fn(async () => okResponse("Hi there"));
    await expect(callClaude("k", "s", "u", fetchImpl)).resolves.toBe("Hi there");
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.anthropic.com/v1/messages");
  });

  it("surfaces the API's error message", async () => {
    const fetchImpl = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: "invalid x-api-key" } }) });
    await expect(callClaude("bad", "s", "u", fetchImpl)).rejects.toThrow("invalid x-api-key");
  });

  it("falls back to the status code when there is no message", async () => {
    const fetchImpl = async () => ({ ok: false, status: 529, json: async () => ({}) });
    await expect(callClaude("k", "s", "u", fetchImpl)).rejects.toThrow("API error 529");
  });
});

describe("callClaudeJSON", () => {
  it("asks for JSON only and parses the reply", async () => {
    const fetchImpl = vi.fn(async () => okResponse('```json\n{"ok": true}\n```'));
    await expect(callClaudeJSON("k", "SYSTEM", "u", fetchImpl)).resolves.toEqual({ ok: true });
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).system).toBe("SYSTEM" + JSON_ONLY);
  });
});
