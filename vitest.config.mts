import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    // Logic runs in Node; component tests opt into jsdom with `// @vitest-environment jsdom`.
    environment: 'node',
    include: ['{apps,packages}/**/*.test.{ts,tsx}', '.github/scripts/*.test.mjs'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      // The mobile app has no tests yet: CI checks its types and its bundle.
      include: ['packages/core/src/**/*.ts', 'apps/web/{api,src}/**/*.{ts,tsx}'],
      exclude: ['**/*.test.*', '**/*.d.ts'],
      reporter: ['text', 'json-summary'],
      // The PR report needs the numbers most when a test fails.
      reportOnFailure: true,
      // The PR report shows green from 90 %.
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
