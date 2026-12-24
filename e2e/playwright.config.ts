import { availableParallelism } from "node:os";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  outputDir: "../test-results",
  // Each worker runs its own copy of the app, on its own ports and database (see servers.ts)
  workers: Math.max(1, Math.min(6, Math.floor(availableParallelism() / 3))),
  fullyParallel: true,
  // A leftover test.only would quietly skip every other test
  forbidOnly: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // On GitHub, also writes the report that a failed run uploads
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "../playwright-report" }]] : "list",
  projects: [
    { name: "app", testIgnore: "speed.spec.ts" },
    // Waits for the others to finish, so they don't slow down what it measures
    { name: "speed", testMatch: "speed.spec.ts", dependencies: ["app"] },
  ],
  use: {
    channel: "chrome",
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
});
