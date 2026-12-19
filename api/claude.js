// Server-side proxy for the Anthropic Messages API. The browser sends only the
// prompt; the API key stays on the server (ANTHROPIC_API_KEY), so it never reaches
// the page. Runs as a Vercel function and inside `npm run dev` (see vite.config.js).

export const MODEL = "claude-sonnet-5-5";
export const API_URL = "https://api.anthropic.com/v1/messages";
const MAX_CHARS = 20000; // the app trims inputs to a few thousand characters

/** Build the fetch() options for one Messages API call. */
export function buildRequest(apiKey, systemPrompt, userMessage, { model = MODEL, maxTokens = 1000 } = {}) {
  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  };
}

/** Check the browser's request and forward it. Returns { status, body }. */
export async function forwardToClaude(input, apiKey, fetchImpl = fetch) {
  const { system, user } = input || {};
  if (typeof system !== "string" || typeof user !== "string" || !user.trim()) {
    return { status: 400, body: { error: { message: "Send { system, user } as text." } } };
  }
  if (system.length + user.length > MAX_CHARS) {
    return { status: 413, body: { error: { message: "Request is too long." } } };
  }
  if (!apiKey) {
    return { status: 500, body: { error: { message: "The server has no ANTHROPIC_API_KEY set. See README." } } };
  }
  try {
    const response = await fetchImpl(API_URL, buildRequest(apiKey, system, user));
    return { status: response.status, body: await response.json() };
  } catch {
    return { status: 502, body: { error: { message: "Could not reach the Claude API." } } };
  }
}

// shortcut: no login or rate limit, so anyone with the deployed URL can spend your
// credits; add an access check or a spending limit before sharing the link widely.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: { message: "Use POST." } });
  }
  const { status, body } = await forwardToClaude(req.body, process.env.ANTHROPIC_API_KEY);
  res.status(status).json(body);
}
