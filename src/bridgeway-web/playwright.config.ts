import { defineConfig } from "@playwright/test";
const port = process.env.BRIDGEWAY_TEST_PORT ?? "3000";
export default defineConfig({ testDir: "./tests", use: { baseURL: `http://127.0.0.1:${port}`,
  // Tests mock a signed-in API by default, so carry a session cookie like a signed-in browser.
  // Tests of the signed-out fast path clear it.
  storageState: { cookies: [{ name: "BridgeWay.Staff", value: "test", domain: "127.0.0.1", path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" }], origins: [] }, headless: true, launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } }, workers: 1, timeout: 60000, reporter: "list", webServer: { command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`, url: `http://127.0.0.1:${port}`, reuseExistingServer: true, timeout: 30000 } });

