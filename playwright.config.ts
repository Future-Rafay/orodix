import { defineConfig } from "@playwright/test";

/** E2E and UI screenshot runs against a local `npm run dev` (http://localhost:3000). */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 10 * 60_000,
  reporter: "list",
  use: {
    baseURL: process.env.ORODIX_BASE_URL ?? "http://localhost:3000",
    // Installed Google Chrome, so no Playwright browser download is needed.
    channel: "chrome",
  },
});
