import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    exclude: ["**/node_modules/**", "**/dist/**"],
    globalSetup: ["./src/tests/global-setup.ts"],
    setupFiles: ["./src/tests/setup.ts"],
    // Satu database SQLite dipakai bersama, jadi file test dijalankan berurutan.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
