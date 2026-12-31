import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      // Mirrors tsconfig.json's "paths" entry — vitest resolves modules through Vite, which
      // doesn't read tsconfig "paths" on its own, so the alias has to be declared here too.
      // The subpath comes first: a string alias also matches as a prefix, so the bare package
      // name listed first would turn '@iyulab/u-board/domain' into 'src/index.ts/domain'.
      '@iyulab/u-board/domain': fileURLToPath(new URL('./src/domain-entry.ts', import.meta.url)),
      '@iyulab/u-board/picture': fileURLToPath(new URL('./src/picture-entry.ts', import.meta.url)),
      '@iyulab/u-board/toolkit': fileURLToPath(new URL('./src/toolkit-entry.ts', import.meta.url)),
      '@iyulab/u-board/viewer': fileURLToPath(new URL('./src/viewer-entry.ts', import.meta.url)),
      '@iyulab/u-board/examples': fileURLToPath(new URL('./src/examples-entry.ts', import.meta.url)),
      '@iyulab/u-board/classes': fileURLToPath(new URL('./src/classes-entry.ts', import.meta.url)),
      '@iyulab/u-board': fileURLToPath(new URL('./src/index.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    // `@testing-library/react` unmounts rendered trees after each test only when it finds a
    // global `afterEach`; without globals, renders would leak from one test into the next.
    globals: true,
    // Without this, vitest's default glob also picks up e2e/*.spec.ts — those use
    // @playwright/test's own `test`/`expect`, which vitest can't run (see playwright.config.ts;
    // upstream/u-widgets' vitest config scopes the same way for the same reason).
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    setupFiles: ['./vitest.setup.ts'],
    // The first widget a file draws loads the widget library within that test: on a computer doing other work, seconds.
    testTimeout: 20_000,
  },
});
