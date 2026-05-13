import { defineConfig, devices } from "@playwright/test";

// E2E config — runs against piki.ar (prod) by default. To target a local
// dev server: PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e
//
// Tests use real demo accounts (demo-customer@piki.local / demo-owner / demo-rider).
// Each test is self-contained: it logs in/out as needed and doesn't share state
// with the others.
const BASE_URL =
  process.env.PLAYWRIGHT_BASE_URL ?? "https://www.piki.ar";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? "github" : "list",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
