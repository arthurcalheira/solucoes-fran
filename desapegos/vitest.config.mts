import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // PGlite (WASM) estoura memória no compilador do V8 em workers do Vitest no Windows:
    // compilação básica (liftoff) e um arquivo por vez evitam o crash.
    execArgv: ['--liftoff-only'],
    fileParallelism: false,
  },
});
