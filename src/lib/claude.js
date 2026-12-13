// Small, pure helpers around the Anthropic Messages API, kept apart from the UI so
// they can be unit tested without a browser or a network.

export const MODEL = "claude-sonnet-5-5";
export const API_URL = "https://api.anthropic.com/v1/messages";
export const JSON_ONLY = "\n\nRespond ONLY with valid JSON. No markdown, no backticks, no extra text.";

/** Build the fetch() options for one Messages API call. */
export function buildRequest(apiKey, systemPrompt, userMessage, { model = MODEL, maxTokens = 1000 } = {}) {
  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  };
}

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
export async function callClaude(apiKey, systemPrompt, userMessage, fetchImpl = fetch) {
  if (!apiKey) throw new Error("No Anthropic API key set. See README.");
  const response = await fetchImpl(API_URL, buildRequest(apiKey, systemPrompt, userMessage));
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || `API error ${response.status}`);
  return extractText(data);
}

/** Call Claude and parse a JSON object from the reply (null if it isn't JSON). */
export async function callClaudeJSON(apiKey, systemPrompt, userMessage, fetchImpl = fetch) {
  return parseModelJSON(await callClaude(apiKey, systemPrompt + JSON_ONLY, userMessage, fetchImpl));
}
