import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const backendPort = process.env.ACCOUNTABLE_BACKEND_PORT ?? "8000";
const frontendPort = Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Each port keeps its own prepared libraries, so the browser tests can run beside the app
  cacheDir: `../node_modules/.vite/${frontendPort}`,
  server: {
    host: "127.0.0.1",
    port: frontendPort,
    strictPort: true,
    proxy: { "/api": `http://127.0.0.1:${backendPort}` },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    restoreMocks: true,
    // A leftover test.only would quietly skip every other test
    allowOnly: false,
    coverage: {
      // Every source file counts, including ones no test loads
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/test/**", "src/**/*.test.{ts,tsx}"],
      reporter: ["text"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
