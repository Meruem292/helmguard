import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 30000,
    include: [
      "packages/**/*.test.ts",
      "tests/integration/**/*.test.ts",
      "tests/rules/**/*.test.ts",
    ],
  },
});
