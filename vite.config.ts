import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { processCloudflareCoverRequest } from './api/_lib/cloudflareImage.ts'
import { processGenerateRequest } from './api/_lib/gemini.ts'

function museLabApiDevPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'muselab-api-dev',
    configureServer(server) {
      server.middlewares.use('/api/generate', (req, res, next) => {
        if (req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204
            res.end()
            return
          }
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Allow', 'POST')
          res.end(JSON.stringify({ error: 'Method not allowed. Use POST.' }))
          return
        }

        let raw = ''
        req.on('data', (chunk: Buffer | string) => {
          raw += chunk.toString()
          if (raw.length > 256 * 1024) {
            res.statusCode = 413
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Request payload too large.' }))
            req.destroy()
          }
        })

        req.on('end', () => {
          void (async () => {
            let parsedBody: unknown = null
            if (raw.trim()) {
              try {
                parsedBody = JSON.parse(raw)
              } catch {
                res.statusCode = 400
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify({ error: 'Invalid JSON body.' }))
                return
              }
            }

            try {
              const isCoverAction =
                parsedBody &&
                typeof parsedBody === 'object' &&
                (parsedBody as { action?: unknown }).action === 'cover'

              const result = isCoverAction
                ? await processCloudflareCoverRequest(parsedBody, {
                    CLOUDFLARE_ACCOUNT_ID:
                      env.CLOUDFLARE_ACCOUNT_ID ?? process.env.CLOUDFLARE_ACCOUNT_ID,
                    CLOUDFLARE_API_TOKEN:
                      env.CLOUDFLARE_API_TOKEN ?? process.env.CLOUDFLARE_API_TOKEN
                  })
                : await processGenerateRequest(parsedBody, {
                    GEMINI_API_KEY: env.GEMINI_API_KEY ?? process.env.GEMINI_API_KEY,
                    GEMINI_TEXT_MODEL:
                      env.GEMINI_TEXT_MODEL ?? process.env.GEMINI_TEXT_MODEL,
                    GEMINI_IMAGE_MODEL:
                      env.GEMINI_IMAGE_MODEL ?? process.env.GEMINI_IMAGE_MODEL
                  })
              res.statusCode = result.status
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(result.body))
            } catch (err) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(
                JSON.stringify({
                  error:
                    err instanceof Error ? err.message : 'Unexpected server error.'
                })
              )
            }
          })()
        })

        req.on('error', () => next())
      })
    }
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), museLabApiDevPlugin(env)]
  }
})
