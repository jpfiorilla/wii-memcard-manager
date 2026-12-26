import { defineConfig } from 'vitest/config'

/** Questions for the real Claude. Run with `ANTHROPIC_API_KEY=... npm run test:chat`. */
export default defineConfig({ test: { root: __dirname, include: ['test/questions/**/*.questions.ts'], testTimeout: 120_000 } })
