# ApplyAI

An AI-powered job application assistant built with React and the Claude API. Upload your resume, paste a job posting, and ApplyAI scores the match, highlights your strengths and gaps, writes a tailored cover letter, and tracks every application in one place.

## Features

- **Profile:** upload a resume (text) and get a structured profile: skills, experience, education and a short summary.
- **Find & Match:** paste any job posting (LinkedIn, Bdjobs, Indeed, Greenhouse, Lever) and get a 0–100 match score, top strengths, gaps to address and an honest verdict.
- **Apply:** generate a concise, tailored cover letter for that specific role.
- **Tracker:** save applications and move them through Pending → Applied → Interview → Offer / Rejected.

## Tech stack

React 18 · Vite 5 · Anthropic Claude API (Messages API, called from the browser)

## Run it locally

1. Install [Node.js](https://nodejs.org) (LTS).
2. Clone the repo and install dependencies:
   ```
   git clone https://github.com/razwanabdullah/applyai.git
   cd applyai
   npm install
   ```
3. Add your Anthropic API key. Either:
   - copy `.env.example` to `.env` and set `VITE_ANTHROPIC_API_KEY`, or
   - skip this step and the app will ask for the key the first time and keep it in your browser only.
4. Start the app:
   ```
   npm run dev
   ```
   Then open http://localhost:5173.

> **Security note:** this is a local, single-user tool. The key is used directly from the browser, so don't deploy a build with your key baked into it. `.env` is in `.gitignore` and is never committed.

## Roadmap

- PDF and Word resume parsing
- Saved applications that persist between sessions
- Interview question prep for each saved role

## Author

**Razwan Abdullah**, Project Manager in digital banking at Prime Bank PLC.
[LinkedIn](https://www.linkedin.com/in/razwan-abdullah/) · [GitHub](https://github.com/razwanabdullah)
