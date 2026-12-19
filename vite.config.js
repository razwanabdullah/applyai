import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { forwardToClaude } from './api/claude.js'

// Serves /api/claude during `npm run dev`, the same way the Vercel function does in
// production. ANTHROPIC_API_KEY has no VITE_ prefix, so Vite never puts it in the page.
function claudeApi(apiKey) {
  return {
    name: 'claude-api',
    configureServer(server) {
      server.middlewares.use('/api/claude', async (req, res) => {
        let raw = ''
        for await (const chunk of req) raw += chunk
        let input = null
        try { input = JSON.parse(raw) } catch { /* answered with 400 below */ }
        const { status, body } = req.method === 'POST'
          ? await forwardToClaude(input, apiKey)
          : { status: 405, body: { error: { message: 'Use POST.' } } }
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(body))
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), claudeApi(loadEnv(mode, process.cwd(), '').ANTHROPIC_API_KEY)],
  test: {
    environment: 'jsdom',
  },
}))
