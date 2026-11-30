import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: "agent-checklist.spec.ts",
  use: { ...base.use, baseURL: "http://localhost:3112", timezoneId: "Asia/Shanghai" },
  webServer: {
    command: "pnpm exec tsx scripts/ai/local-agent.ts",
    url: "http://localhost:3112/login",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
