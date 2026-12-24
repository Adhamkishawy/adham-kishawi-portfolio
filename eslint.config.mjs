import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'after-used',
          ignoreRestSiblings: false,
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^(_|ignore)',
        },
      ],
    },
  },
  globalIgnores([
    '.next/',
    // The isolated second dev server of the admin e2e suites (see
    // playwright.config.ts and next.config.ts) — build output, same as .next/.
    '.next-admin-e2e/',
    // `pnpm test:coverage` HTML report (generated, gitignored).
    'coverage/',
    '.open-next/',
    '.wrangler/',
    'src/payload-types.ts',
    'src/payload-generated-schema.ts',
    'src/app/(payload)/admin/importMap.js',
    'src/migrations/',
    'cloudflare-env.d.ts',
    'playground/',
    'sprites/',
    'concepts/',
    'references/',
    'docs/',
    'specs/',
    '.specify/',
    '.claude/',
    'playwright-report/',
    'test-results/',
  ]),
])
