# ApplyAI

[![ci](https://github.com/razwanabdullah/applyai/actions/workflows/ci.yml/badge.svg)](https://github.com/razwanabdullah/applyai/actions/workflows/ci.yml)
![React 18](https://img.shields.io/badge/React-18-61dafb)
![Vitest](https://img.shields.io/badge/tested%20with-Vitest-6e9f18)

**[Live demo ↗](https://razwanabdullah.github.io/applyai/)**: runs with a sample CV and job and sample results, so it needs no API key and makes no AI calls.

An AI-powered job application assistant built with React and the Claude API. Upload your resume, paste a job posting, and ApplyAI scores the match, highlights your strengths and gaps, writes a tailored cover letter, and tracks every application in one place.

![Job match result](docs/match.png)
<sub>Match result for a sample posting.</sub>

## Features

- **Profile:** upload a resume (.txt or .md) and get a structured profile: skills, experience, education and a short summary.
- **Find & Match:** paste any job posting (LinkedIn, Bdjobs, Indeed, Greenhouse, Lever) and get a 0–100 match score, top strengths, gaps to address and an honest verdict.
- **Apply:** generate a concise, tailored cover letter for that specific role.
- **Tracker:** save applications and move them through Pending → Applied → Interview → Offer / Rejected. Saved in your browser, so they survive a reload.

## Tech stack

React 18 · Vite 5 · Anthropic Claude API (Messages API, called through a small server function) · Vitest + Testing Library

## How it works

```
api/
  claude.js        Server function: checks the request, adds the API key, calls Claude
src/
  App.jsx          UI: four tabs (Profile, Find & Match, Apply, Tracker)
  lib/claude.js    Calls /api/claude, error handling, tolerant JSON parsing
  lib/match.js     Normalises model output (score 0-100, max 3 strengths/gaps, defaults)
  lib/tracker.js   Pure tracker logic + localStorage persistence
```

Model output is never trusted as-is. Replies can arrive wrapped in code fences, with text around
the JSON, with the score as a string or out of range, or with fields missing. `parseModelJSON` and
`normalizeMatch` turn all of these into one stable shape, so the UI never breaks on a bad reply.
Saved applications are validated when they load, so a corrupt or edited browser store is ignored
instead of crashing the app.

## Quality and responsible AI

AI output in ApplyAI is checked by a person, not trusted blindly:

- **Cover letters reviewed manually.** I read the AI-written cover letters to catch mistakes and made-up facts before they were used.
- **Match scores checked against human judgment.** I compared the AI's match scores with my own assessment of each role.
- **No invented experience.** The AI is instructed to use only experience and skills that appear in the resume, and never to invent any.
- **Fixes from real users.** ApplyAI was used by 153 people, Prime Bank interns and junior friends, and I fixed the problems they reported.

## Tests

```
npm test
```

43 tests run on every push with GitHub Actions, followed by a production build:
- **Unit:** the server function (input checks, missing key, network failure), the API request, error messages, JSON parsing edge cases, score clamping and
  normalisation, tracker state and storage (including corrupt and unavailable storage).
- **UI flow (jsdom):** paste a job, get a match, save it, reload and find it still in the tracker,
  then remove it. Also checks the error message when the API call fails. Claude is mocked, so no
  API key is needed.

## Run it locally

1. Install [Node.js](https://nodejs.org) (LTS).
2. Clone the repo and install dependencies:
   ```
   git clone https://github.com/razwanabdullah/applyai.git
   cd applyai
   npm install
   ```
3. Add your Anthropic API key: copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`.
4. Start the app:
   ```
   npm run dev
   ```
   Then open http://localhost:5173.

> **Security note:** the API key never reaches the browser. The page sends only the prompt to
> `/api/claude`, and the server function in `api/claude.js` adds the key. Locally the Vite dev server
> runs that function; on Vercel it runs as a serverless function. `.env` is in `.gitignore`.

## Deploy

On [Vercel](https://vercel.com), import the repo, then add `ANTHROPIC_API_KEY` under
Settings → Environment Variables and redeploy. The endpoint has no login or rate limit yet, so anyone
with the link can use your credits: set a spending limit in the Anthropic Console before sharing it.

## Roadmap

- PDF and Word resume parsing
- Interview question prep for each saved role

## Licence

MIT. See [LICENSE](LICENSE).

## Author

**Razwan Abdullah**, Project Manager in digital banking at Prime Bank PLC.
[LinkedIn](https://www.linkedin.com/in/razwan-abdullah/) · [GitHub](https://github.com/razwanabdullah)
