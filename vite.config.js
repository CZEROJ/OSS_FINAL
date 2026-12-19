import { defineConfig, loadEnv } from 'vite'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import { createQnetHandler } from './api/qnet.js'
import { serveContributions } from './api/contributions.js'
import { createWeekAgent } from './api/week-agent.js'
import trends from './api/trends.js'
import { assignmentsHandler } from './server/assignments.js'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const qnet = createQnetHandler(env.QNET_SERVICE_KEY)
  const weekAgent = createWeekAgent({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL })
  const middleware = server => {
    const assignments = assignmentsHandler(env)
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] === '/api/assignments') return assignments(req, res)
      if (req.url?.split('?')[0] === '/api/trends') return trends(req, res)
      if (req.url?.split('?')[0] === '/api/week-agent') return weekAgent(req, res)
      if (req.url?.split('?')[0] === '/api/qnet') return qnet(req, res)
      if (req.url?.split('?')[0] === '/api/contributions') return serveContributions(req, res, env.GITHUB_CONTRIBUTIONS_TOKEN)
      next()
    })
  }
  return {
    plugins: [react(), { name: 'qnet-api', configureServer: middleware, configurePreviewServer: middleware }],
  }
})
