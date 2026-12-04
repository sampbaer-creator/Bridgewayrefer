import { defineConfig } from "@playwright/test";
const port = process.env.BRIDGEWAY_TEST_PORT || "3000";
export default defineConfig({ testDir: "./tests", use: { baseURL: `http://localhost:${port}`, headless: true, launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } }, workers: 1, timeout: 60000, reporter: "list", webServer: { command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`, url: `http://127.0.0.1:${port}`, reuseExistingServer: true, timeout: 30000 } });

