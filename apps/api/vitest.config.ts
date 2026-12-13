import { defineConfig } from "vitest/config";

// the api tests share one test database, so they run one file at a time
export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
