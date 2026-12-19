import { describe, it, expect, vi } from "vitest";
import { extractText, parseModelJSON, callClaude, callClaudeJSON, JSON_ONLY } from "../lib/claude.js";

const okResponse = text => ({ ok: true, status: 200, json: async () => ({ content: [{ type: "text", text }] }) });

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
  it("posts only the prompt to our own endpoint, never a key", async () => {
    const fetchImpl = vi.fn(async () => okResponse("Hi there"));
    await expect(callClaude("s", "u", fetchImpl)).resolves.toBe("Hi there");
    const [url, opts] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/claude");
    expect(JSON.parse(opts.body)).toEqual({ system: "s", user: "u" });
    expect(JSON.stringify(opts.headers)).not.toMatch(/api-key/i);
  });

  it("surfaces the error message from the server", async () => {
    const fetchImpl = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: "invalid x-api-key" } }) });
    await expect(callClaude("s", "u", fetchImpl)).rejects.toThrow("invalid x-api-key");
  });

  it("falls back to the status code when the body is not JSON", async () => {
    const fetchImpl = async () => ({ ok: false, status: 529, json: async () => { throw new Error("not json"); } });
    await expect(callClaude("s", "u", fetchImpl)).rejects.toThrow("API error 529");
  });
});

describe("callClaudeJSON", () => {
  it("asks for JSON and parses fenced replies", async () => {
    const fetchImpl = vi.fn(async () => okResponse('```json\n{"ok": true}\n```'));
    await expect(callClaudeJSON("SYSTEM", "u", fetchImpl)).resolves.toEqual({ ok: true });
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).system).toBe("SYSTEM" + JSON_ONLY);
  });
});
