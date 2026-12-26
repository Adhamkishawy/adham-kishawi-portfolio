import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

// Two projects (research.md §7):
// - unit: pure logic, fast. Use `// @vitest-environment jsdom` at the top of a file that needs the DOM.
// - int: Payload local API against a local Miniflare D1 (fresh state per run, see tests/int/setup.ts).
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    // `pnpm test:coverage`: unit coverage of the app code (generated Payload
    // types, migrations and the Payload admin route shell are excluded).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/payload-types.ts',
        'src/migrations/**',
        'src/app/(payload)/**',
        '**/*.d.ts',
      ],
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          // .test.tsx joined in Feature 004: the React Email template render
          // tests need JSX (tests/unit/contact-email-templates.test.tsx).
          include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
          setupFiles: ['./tests/unit/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'int',
          environment: 'node',
          include: ['tests/int/**/*.int.spec.ts'],
          setupFiles: ['./tests/int/setup.ts'],
          fileParallelism: false,
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
})
