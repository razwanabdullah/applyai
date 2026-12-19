// Small, pure helpers for talking to Claude, kept apart from the UI so they can be
// unit tested without a browser or a network.

// The browser never sees the API key: it calls our own /api/claude endpoint
// (api/claude.js), which adds the key on the server. The demo build makes no calls.
import { DEMO, demoReply } from "./demo.js";

export const API_URL = "/api/claude";
export const JSON_ONLY = "\n\nRespond ONLY with valid JSON. No markdown, no backticks, no extra text.";

/** Join the text blocks of a Messages API response. */
export function extractText(data) {
  return (data?.content || []).map(b => b.text || "").join("");
}

/**
 * Parse JSON that a model returned. Tolerates ```json fences and text around the
 * object. Returns null when there is no valid JSON object.
 */
export function parseModelJSON(text) {
  if (typeof text !== "string") return null;
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  try { return JSON.parse(cleaned); } catch { /* fall through */ }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
}

/** Call Claude once and return its text. `fetchImpl` is injectable for tests. */
export async function callClaude(systemPrompt, userMessage, fetchImpl = fetch) {
  if (DEMO) return new Promise(res => setTimeout(() => res(demoReply(systemPrompt)), 700));
  const response = await fetchImpl(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system: systemPrompt, user: userMessage }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error?.message || `API error ${response.status}`);
  return extractText(data);
}

/** Call Claude and parse a JSON object from the reply (null if it isn't JSON). */
export async function callClaudeJSON(systemPrompt, userMessage, fetchImpl = fetch) {
  return parseModelJSON(await callClaude(systemPrompt + JSON_ONLY, userMessage, fetchImpl));
}
