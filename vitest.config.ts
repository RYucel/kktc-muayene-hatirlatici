import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    pool: "forks",
    fileParallelism: false,
    env: {
      APP_URL: "http://localhost:3000",
      TOKEN_SECRET: "test-secret-0123456789abcdef0123456789abcdef",
      EMAIL_PROVIDER: "console",
      TELEGRAM_BOT_USERNAME: "MuayeneTestBot",
      TELEGRAM_BOT_TOKEN: "test-token",
      TELEGRAM_WEBHOOK_SECRET: "test-webhook-secret",
    },
  },
});
