import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["./tests/globalSetup.ts"],
    fileParallelism: false, // tests share one database
    testTimeout: 30000,
    hookTimeout: 60000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://raah:raah@localhost:5432/raah_test",
      JWT_ACCESS_SECRET: "test-access-secret-test-access-secret-123456",
      AI_INTERNAL_TOKEN: "test-internal-token-123456",
      AI_SERVICE_URL: "http://127.0.0.1:8765",
      UPLOAD_DIR: "./storage/test-uploads",
      MAX_UPLOAD_MB: "1",
      EXPOSE_DEV_TOKENS: "true",
      ALLOW_BEARER_AUTH: "true", // test-only credential path; the app default is off and production refuses it
      RATE_LIMIT_AUTH_MAX: "10000",
      RATE_LIMIT_GENERAL_MAX: "100000",
      RATE_LIMIT_AI_MAX: "100000",
      CORS_ORIGINS: "http://localhost:5173",
    },
  },
});
