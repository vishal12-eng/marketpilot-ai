import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3098",
    channel: "msedge",
    headless: true,
    trace: "off",
  },
  webServer: {
    command: "npx next start -p 3098 -H 127.0.0.1",
    url: "http://127.0.0.1:3098/api/health",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
