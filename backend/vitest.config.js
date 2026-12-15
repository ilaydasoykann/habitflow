import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false, // tests share one database
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgres://postgres@localhost:5433/habitflow_test?host=/tmp',
      JWT_SECRET: 'test-secret-test-secret-test',
      CORS_ORIGIN: 'http://localhost:5173',
    },
  },
})
