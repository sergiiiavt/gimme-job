import { defineConfig } from "@playwright/test";

export default defineConfig({
  testMatch: "runner.spec.ts",
  outputDir: ".results",
  use: { trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
