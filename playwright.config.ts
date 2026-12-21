import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 8000 },
  use: {
    baseURL: 'http://localhost:3000',
    channel: process.env.CHROME ? 'chrome' : undefined,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
})
