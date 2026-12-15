import { defineConfig } from "@playwright/test";

const fixedNow = "2026-12-15T06:00:00.000Z";

export default defineConfig({
  testDir: "./browser-tests",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5174",
    browserName: "chromium",
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npm run dev --workspace=backend",
      url: "http://127.0.0.1:3100",
      env: {
        PORT: "3100",
        BOOKING_TEST_NOW: fixedNow,
      },
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: "npm run dev --workspace=frontend -- --host 127.0.0.1 --port 5174 --strictPort",
      url: "http://127.0.0.1:5174",
      env: {
        BACKEND_PORT: "3100",
      },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
