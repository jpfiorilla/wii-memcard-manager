import { defineConfig } from 'vitest/config'

/** Clicks through the real, built app. Run with `npm run test:app`; on Linux it needs a display (xvfb-run). */
export default defineConfig({
  test: {
    root: __dirname,
    include: ['test/app/**/*.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
})
