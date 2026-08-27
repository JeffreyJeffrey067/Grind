import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function coachDevPlugin() {
  return {
    name: 'coach-dev',
    async configureServer(server) {
      server.middlewares.use('/api/coach', async (req, res) => {
        if (req.method === 'OPTIONS') {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          })
          res.end()
          return
        }
        if (req.method !== 'POST') {
          res.writeHead(405, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: 'bad-request' }))
          return
        }
        try {
          const { default: handler } = await server.ssrLoadModule('/api/coach.js')
          await handler(req, res)
        } catch (e) {
          console.error('[coach-dev]', e?.message || e)
          res.writeHead(502, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ ok: false, error: 'upstream' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), coachDevPlugin()],
  server: {
    port: 5173,
    watch: {
      // Keep the local tooling directory (logs, preview profiles) out of the file watcher
      ignored: ['**/.freebuff/**'],
    },
  },
  build: {
    target: 'es2019',
  },
})