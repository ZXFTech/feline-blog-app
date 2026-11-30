import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "assistant-ui.spec.ts",
  workers: 1,
  use: { baseURL: "http://localhost:3000", timezoneId: "Asia/Shanghai", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["iPhone 13"] } },
  ],
  webServer: process.env.ASSISTANT_UI_EXTERNAL_SERVER === "true" ? undefined : {
    command: "node node_modules/next/dist/bin/next dev",
    url: "http://localhost:3000/album?component=assistant",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
