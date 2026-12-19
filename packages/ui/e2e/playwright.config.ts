import path from "path";
import { defineConfig, devices } from "@playwright/test";

// Playwright configuration for the Editor E2E tests.
//
// The tests run against a standalone fixture harness (e2e/fixture) that mounts
// the Editor component with a controlled Bible context. The fixture is served by
// webpack-dev-server on port 3100 and is started automatically by webServer.
export default defineConfig({
  testDir: "./specs",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "yarn webpack serve --config e2e/fixture/webpack.config.mjs",
    cwd: path.resolve(__dirname, ".."),
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});