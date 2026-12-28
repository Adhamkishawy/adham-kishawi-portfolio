import fs from 'fs'
import path from 'path'
import { sql, sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'
import { index, integer, primaryKey, sqliteTable, text } from '@payloadcms/db-d1-sqlite/drizzle/sqlite-core'
import { resendAdapter } from '@payloadcms/email-resend'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { ar } from '@payloadcms/translations/languages/ar'
import { en } from '@payloadcms/translations/languages/en'
import { buildConfig, type PayloadLogger } from 'payload'
import { fileURLToPath } from 'url'
import { CloudflareContext, getCloudflareContext } from '@opennextjs/cloudflare'
import { GetPlatformProxyOptions } from 'wrangler'

import { AuthEvents } from './collections/AuthEvents'
import { Books } from './collections/Books'
import { ContactMessages } from './collections/ContactMessages'
import { CompanionQuestions } from './collections/CompanionQuestions'
import { FaqEntries } from './collections/FaqEntries'
import { ProcessSteps } from './collections/ProcessSteps'
import { Projects } from './collections/Projects'
import { Services } from './collections/Services'
import { SkillGroups } from './collections/SkillGroups'
import { Skills } from './collections/Skills'
import { Testimonials } from './collections/Testimonials'
import { TimelineEntries } from './collections/TimelineEntries'
import { Users } from './collections/Users'
import { AboutProfile } from './globals/AboutProfile'
import { CompanionTour } from './globals/CompanionTour'
import { PrivacyPolicy } from './globals/PrivacyPolicy'
import { SiteSettings } from './globals/SiteSettings'
import { withBilingualSendFailure } from './email/reset-password'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const realpath = (value: string) => {
  try {
    return fs.existsSync(value) ? fs.realpathSync(value) : undefined
  } catch {
    return undefined
  }
}

const isCLI = process.argv.some((value) => {
  const resolved = realpath(value)
  if (!resolved) return false
  return (
    resolved.endsWith(path.join('payload', 'bin.js')) ||
    resolved.endsWith(path.join('next', 'dist', 'bin', 'next'))
  )
})
const isProduction = process.env.NODE_ENV === 'production'

const createLog =
  (level: string, fn: typeof console.log) => (objOrMsg: object | string, msg?: string) => {
    if (typeof objOrMsg === 'string') {
      fn(JSON.stringify({ level, msg: objOrMsg }))
    } else {
      fn(JSON.stringify({ level, ...objOrMsg, msg: msg ?? (objOrMsg as { msg?: string }).msg }))
    }
  }

const cloudflareLogger = {
  level: process.env.PAYLOAD_LOG_LEVEL || 'info',
  trace: createLog('trace', console.debug),
  debug: createLog('debug', console.debug),
  info: createLog('info', console.log),
  warn: createLog('warn', console.warn),
  error: createLog('error', console.error),
  fatal: createLog('fatal', console.error),
  silent: () => {},
} as unknown as PayloadLogger

const resendApiKey = process.env.RESEND_API_KEY?.trim()

const cloudflare =
  isCLI || !isProduction
    ? await getCloudflareContextFromWrangler()
    : await getCloudflareContext({ async: true })

export default buildConfig({
  admin: {
    user: Users.slug,
    components: {
      // US3 batch C: the 2FA admin screen (enrolment / second step / backup codes).
      // Registered as a custom view at /admin/two-factor — client component resolved
      // through the import map (paths are relative to importMap.baseDir = src/).
      views: {
        twoFactor: {
          Component: '/components/admin/TwoFactorView#TwoFactorView',
          path: '/two-factor',
          exact: true,
          // MetaConfig takes one plain title (EN default — the screen itself is bilingual).
          meta: { title: 'Two-step sign-in' },
        },
      },
      // The FR-016a gate: on every admin route (except the auth screens and the 2FA
      // view itself) an unverified-but-logged-in session is redirected there.
      providers: [
        {
          path: '/components/admin/TwoFactorGate',
          exportName: 'TwoFactorGate',
        },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  // Workers caps PBKDF2 at 100k iterations (research.md §1). Payload-wide setting, not per collection.
  auth: { passwordHashIterations: 100000 },
  i18n: {
    supportedLanguages: { en, ar },
    fallbackLanguage: 'en',
  },
  localization: {
    locales: [
      { code: 'en', label: { en: 'English', ar: 'الإنجليزية' } },
      { code: 'ar', label: { en: 'Arabic', ar: 'العربية' }, rtl: true },
    ],
    defaultLocale: 'en',
    fallback: false,
  },
  // Resend only when its key is set; without one Payload falls back to console logging
  // of emails (free local dev). The wrapper turns provider failures into a clear
  // bilingual dashboard error (T058 edge case) instead of a raw provider message.
  email: resendApiKey
    ? withBilingualSendFailure(
        resendAdapter({
          defaultFromAddress: process.env.EMAIL_FROM || '',
          defaultFromName: process.env.EMAIL_FROM_NAME || '',
          apiKey: resendApiKey,
        }),
      )
    : undefined,
  // AuthEvents (T054): registered as a plain collection, before any plugin (none yet;
  // 2FA is custom per the T047 spike and arrives in batch B).
  // Feature 002 content model (T010–T019): 8 owner-only collections + 2 globals,
  // all behind the verified-2FA gate and revalidation hooks (data-model.md §2–§3).
  // No Media collection: project pictures are uploaded into KV by their own field
  // (specs/011-work-orbit; R2 is off, docs/rnd/00-decisions.md). Other static images live in public/.
  collections: [
    Users,
    AuthEvents,
    SkillGroups,
    Skills,
    Projects,
    TimelineEntries,
    Services,
    ProcessSteps,
    Testimonials,
    FaqEntries,
    // About-page bookshelf: the real books Adham reads (typographic spines, no covers).
    Books,
    // Feature 004: the contact-form inbox (data-model.md §1) — admin-only,
    // created exclusively by the server action via the local API.
    ContactMessages,
    // Feature 014: what the companion could not answer (no names, 90 days).
    CompanionQuestions,
  ],
  globals: [SiteSettings, AboutProfile, PrivacyPolicy, CompanionTour],
  // GraphQL is off: smaller Worker bundle and avoids workerd#5175 (research.md §1).
  graphQL: { disable: true },
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteD1Adapter({
    binding: cloudflare.env.D1,
    // Never dev-push the schema into the remote (production) D1: it changes only through migrations.
    push: process.env.PAYLOAD_REMOTE_BINDINGS !== 'true',
    // Keep the raw rate-limit table in Drizzle's schema so dev push never drops it or stalls on a data-loss prompt.
    afterSchemaInit: [
      ({ schema }) => ({
        ...schema,
        tables: {
          ...schema.tables,
          contact_rate_limits: sqliteTable(
            'contact_rate_limits',
            {
              visitor_hash: text('visitor_hash').notNull(),
              window_start: text('window_start').notNull(),
              count: integer('count').notNull().default(0),
              updated_at: text('updated_at')
                .notNull()
                .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
            },
            (table) => [
              primaryKey({ columns: [table.visitor_hash, table.window_start] }),
              index('contact_rate_limits_window_start_idx').on(table.window_start),
            ],
          ),
        },
      }),
    ],
  }),
  // Where project pictures are stored (src/lib/project-pictures.ts). Server only.
  custom: { pictures: cloudflare.env.NEXT_INC_CACHE_KV },
  logger: isProduction ? cloudflareLogger : undefined,
  plugins: [
    // payload-totp goes here (task T051) and MUST stay the LAST plugin: it needs the x-pathname header set in src/proxy.ts.
  ],
})

// Adapted from https://github.com/opennextjs/opennextjs-cloudflare/blob/d00b3a13e42e65aad76fba41774815726422cc39/packages/cloudflare/src/api/cloudflare-context.ts#L328C36-L328C46
function getCloudflareContextFromWrangler(): Promise<CloudflareContext> {
  return import(/* webpackIgnore: true */ `${'__wrangler'.replaceAll('_', '')}`).then(
    ({ getPlatformProxy }) =>
      getPlatformProxy({
        environment: process.env.CLOUDFLARE_ENV,
        // PAYLOAD_REMOTE_BINDINGS=true also points CLI scripts (pnpm seed:remote) at the production D1.
        remoteBindings: isProduction || process.env.PAYLOAD_REMOTE_BINDINGS === 'true',
        // Integration tests point this at a fresh temp dir (tests/int/setup.ts).
        persist: process.env.WRANGLER_PERSIST_PATH
          ? { path: process.env.WRANGLER_PERSIST_PATH }
          : undefined,
      } satisfies GetPlatformProxyOptions),
  )
}
