/**
 * E2E seed for the isolated admin D1 (T046/T040/T051). Run by the admin webServer
 * command in playwright.config.ts BEFORE `next dev` starts:
 *
 *   pnpm exec cross-env WRANGLER_PERSIST_PATH=.wrangler/e2e-state payload run tests/e2e/admin/seed-e2e.ts
 *
 * Why the webServer command and not a Playwright globalSetup: Playwright starts
 * its webServers BEFORE globalSetup, so a globalSetup seed would race the dev
 * server's own first-getPayload schema push on the same SQLite files. Chaining
 * wipe → seed → `next dev` in one command keeps the two processes strictly
 * sequential — the server only boots once the state dir is seeded.
 *
 * The state dir is wiped by tests/e2e/admin/wipe-e2e-state.ts (the step before
 * this one in the same command) because importing the Payload config here
 * already spins up Miniflare and locks the directory. This script refuses to
 * run with any WRANGLER_PERSIST_PATH other than `.wrangler/e2e-state`, so the
 * owner's real `.wrangler/state` can never be touched, then seeds the fake
 * owner with 2FA ENABLED: fixed TOTP secret + known backup codes (hashes
 * only), plus the SiteSettings seed via runSeed.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getPayload } from 'payload'

import config from '@payload-config'

import { hashBackupCodes } from '../../../src/auth/backup-codes'
import { encryptSecret } from '../../../src/auth/totp'
import { runSeed, type SeedSettingsJson } from '../../../src/seed/run-seed'
import {
  E2E_BACKUP_CODES,
  E2E_OWNER_EMAIL,
  E2E_OWNER_PASSWORD,
  E2E_TOTP_SECRET_BASE32,
} from './fixtures'

// Hard guard: this script DELETES a state directory — only ever the e2e one, and
// never with remote bindings (production D1).
const E2E_STATE = '.wrangler/e2e-state'
if (process.env.WRANGLER_PERSIST_PATH !== E2E_STATE) {
  console.error(
    `refusing to run: set WRANGLER_PERSIST_PATH=${E2E_STATE} (got ${JSON.stringify(process.env.WRANGLER_PERSIST_PATH)})`,
  )
  process.exit(1)
}
if (process.env.PAYLOAD_REMOTE_BINDINGS === 'true') {
  console.error('refusing to run: PAYLOAD_REMOTE_BINDINGS=true would touch the production D1')
  process.exit(1)
}

const seedFile = path.resolve(process.cwd(), 'content/seed/site-settings.json')

try {
  const settings = JSON.parse(await readFile(seedFile, 'utf8')) as SeedSettingsJson
  const payload = await getPayload({ config }) // first getPayload pushes the schema

  // Owner + settings, exactly like a fresh environment (US4).
  const result = await runSeed(payload, {
    ownerEmail: E2E_OWNER_EMAIL,
    ownerPassword: E2E_OWNER_PASSWORD,
    settings,
  })

  // Exactly one owner, then flip 2FA on with the FIXED test material: the TOTP
  // secret is encrypted with TOTP_ENCRYPTION_KEY (from the local .env via
  // `payload run` — the value never appears in this file or in test output),
  // and the ten known backup codes are stored as SHA-256 hashes only (FR-020).
  // overrideAccess bypasses access.create and the closed twoFactor group.
  const { docs, totalDocs } = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 2,
  })
  if (totalDocs !== 1 || !docs[0]) {
    throw new Error(`expected exactly one owner after the seed, found ${totalDocs}`)
  }
  await payload.update({
    collection: 'users',
    id: docs[0].id,
    overrideAccess: true,
    data: {
      preferredAdminLanguage: 'en',
      twoFactor: {
        enabled: true,
        secret: await encryptSecret(E2E_TOTP_SECRET_BASE32),
        backupCodes: await hashBackupCodes([...E2E_BACKUP_CODES]),
        lastUsedStep: null,
        mustReEnrol: false,
      },
    },
  })

  // -----------------------------------------------------------------------
  // T028 (US1): deterministic public-content fixtures for the Work / Case
  // Study e2e suite. Idempotent like runSeed: each entity is created only when
  // its collection/global is still empty, so a re-run never overwrites edits,
  // and skipRevalidate keeps the seed from touching any live site.
  // -----------------------------------------------------------------------

  // about-profile: bilingual positioning + CTAs + story + values + languages +
  // resume summary (no photo, no CV PDFs — those are optional fields).
  const storedProfile = await payload.findGlobal({ slug: 'about-profile', overrideAccess: true })
  if (!storedProfile?.heroHeadline?.en) {
    await payload.updateGlobal({
      slug: 'about-profile',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        heroHeadline: {
          en: 'Web developer crafting fast, bilingual websites',
          ar: 'مطور ويب بيبني مواقع سريعة وبلغتين',
        },
        primaryCtaHiring: { en: 'For hiring teams', ar: 'لفريق التوظيف' },
        primaryCtaClient: { en: 'Start a project', ar: 'ابدأ مشروعك' },
        story: {
          en: 'E2E fixture story, first paragraph.\n\nSecond paragraph of the fixture story.',
          ar: 'قصة بيانات الاختبار، الفقرة الأولى.\n\nالفقرة التانية من القصة.',
        },
        values: [
          {
            title: { en: 'Clarity', ar: 'الوضوح' },
            description: {
              en: 'Say the honest thing simply.',
              ar: 'قول الحقيقة ببساطة.',
            },
          },
          {
            title: { en: 'Craft', ar: 'الصنعة' },
            description: {
              en: 'Small details, done carefully.',
              ar: 'تفاصيل صغيرة، بشغل متقن.',
            },
          },
        ],
        spokenLanguages: [
          {
            language: { en: 'Arabic', ar: 'العربية' },
            level: { en: 'Native', ar: 'اللغة الأم' },
          },
          {
            language: { en: 'English', ar: 'الإنجليزية' },
            level: { en: 'Fluent', ar: 'بطلاقة' },
          },
        ],
        resumeSummary: {
          en: 'E2E fixture resume summary.',
          ar: 'ملخص سيرة ذاتية لبيانات الاختبار.',
        },
      },
    })
  }

  // skill-groups + skills (only when the collections are empty).
  const [{ totalDocs: groupCount }, { totalDocs: skillCount }] = await Promise.all([
    payload.count({ collection: 'skill-groups', overrideAccess: true }),
    payload.count({ collection: 'skills', overrideAccess: true }),
  ])

  if (groupCount === 0) {
    await Promise.all([
      payload.create({
        collection: 'skill-groups',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'frontend',
          name: { en: 'Frontend', ar: 'الواجهة الأمامية' },
          sortOrder: 0,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'skill-groups',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'backend',
          name: { en: 'Backend', ar: 'الواجهة الخلفية' },
          sortOrder: 1,
          status: 'published',
        },
      }),
    ])
  }

  if (skillCount === 0) {
    // The groups above (or a previous run) guarantee the slugs exist.
    const groups = await payload.find({
      collection: 'skill-groups',
      overrideAccess: true,
      limit: 10,
    })
    const groupId = (slug: string): number => {
      const id = groups.docs.find((group) => group.slug === slug)?.id
      if (typeof id !== 'number') throw new Error(`e2e seed: skill group "${slug}" is missing`)
      return id
    }

    await Promise.all([
      payload.create({
        collection: 'skills',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'nextjs',
          name: { en: 'Next.js', ar: 'Next.js' },
          group: groupId('frontend'),
          sortOrder: 0,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'skills',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'typescript',
          name: { en: 'TypeScript', ar: 'TypeScript' },
          group: groupId('frontend'),
          sortOrder: 1,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'skills',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'cloudflare',
          name: { en: 'Cloudflare', ar: 'Cloudflare' },
          group: groupId('backend'),
          sortOrder: 0,
          status: 'published',
        },
      }),
    ])
  }

  // projects: 3 published featured + 1 draft (only when the collection is empty).
  const { totalDocs: projectCount } = await payload.count({
    collection: 'projects',
    overrideAccess: true,
  })
  if (projectCount === 0) {
    const skills = await payload.find({
      collection: 'skills',
      overrideAccess: true,
      limit: 10,
    })
    const skillId = (slug: string): number => {
      const id = skills.docs.find((skill) => skill.slug === slug)?.id
      if (typeof id !== 'number') throw new Error(`e2e seed: skill "${slug}" is missing`)
      return id
    }

    await Promise.all([
      // case-alpha — client work, featured, minimal optional sections.
      payload.create({
        collection: 'projects',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'case-alpha',
          category: 'client',
          featured: true,
          sortOrder: 0,
          status: 'published',
          title: { en: 'Alpha — bakery storefront', ar: 'ألفا — واجهة مخبز' },
          summary: {
            en: 'A fast storefront for a neighbourhood bakery, with online orders.',
            ar: 'واجهة سريعة لمخبز في الحي، مع طلبات أونلاين.',
          },
          outcomeHeadline: {
            en: 'Order page loads in under a second',
            ar: 'صفحة الطلب بتفتح في أقل من ثانية',
          },
          isNda: false,
          clientOrContext: {
            en: 'Alpha Bakery (e2e fixture)',
            ar: 'مخبز ألفا (بيانات اختبار)',
          },
          year: '2026',
          duration: { en: '6 weeks', ar: '٦ أسابيع' },
          role: { en: 'Solo web developer', ar: 'مطور ويب مستقل' },
          teamSize: { en: '1 developer + the owner', ar: 'مطور واحد + صاحب المحل' },
          skills: [skillId('cloudflare')],
          liveUrl: 'https://example.com/alpha-live',
          metrics: [
            {
              value: { en: '0.9s', ar: '0.9s' },
              label: { en: 'Order page LCP', ar: 'زمن تحميل صفحة الطلب' },
              source: { en: 'Lighthouse CI, Oct 2026', ar: 'Lighthouse CI، أكتوبر ٢٠٢٦' },
            },
          ],
          contextProblem: {
            en: 'Alpha fixture context, first paragraph.\n\nSecond paragraph of the context.',
            ar: 'سياق ألفا، الفقرة الأولى.\n\nالفقرة التانية من السياق.',
          },
          roleAndAi: {
            en: 'Solo work; AI tools helped draft test data only.',
            ar: 'شغل فردي؛ أدوات الذكاء الاصطناعي ساعدت في كتابة بيانات الاختبار بس.',
          },
          outcome: {
            en: 'Alpha fixture outcome, first paragraph.\n\nSecond paragraph of the outcome.',
            ar: 'نتيجة ألفا، الفقرة الأولى.\n\nالفقرة التانية من النتيجة.',
          },
        },
      }),
      // case-beta — product, featured, EVERY optional section (the 9-part e2e target).
      payload.create({
        collection: 'projects',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'case-beta',
          category: 'product',
          featured: true,
          sortOrder: 1,
          status: 'published',
          title: { en: 'Beta — bilingual docs platform', ar: 'بيتا — منصة توثيق بلغتين' },
          summary: {
            en: 'A docs platform serving English and Egyptian Arabic with zero client JS.',
            ar: 'منصة توثيق بتخدم الإنجليزي والعربي المصري من غير جافاسكريبت للعميل.',
          },
          outcomeHeadline: {
            en: 'Pages render bilingually with 0 KB of client JS',
            ar: 'الصفحات بتتعرض بلغتين بصفر كيلوبايت جافاسكريبت',
          },
          isNda: false,
          clientOrContext: { en: 'Beta Labs (e2e fixture)', ar: 'بيتا لابز (بيانات اختبار)' },
          year: '2026',
          duration: { en: '10 weeks', ar: '١٠ أسابيع' },
          role: { en: 'Full-stack developer', ar: 'مطور متكامل' },
          teamSize: { en: '2 developers, 1 designer', ar: 'مطوران ومصمم' },
          skills: [skillId('nextjs'), skillId('typescript')],
          liveUrl: 'https://example.com/beta-live',
          repoUrl: 'https://github.com/example/beta-repo',
          metrics: [
            {
              value: { en: '4.1s → 1.3s', ar: '4.1s → 1.3s' },
              label: { en: 'Mobile LCP', ar: 'LCP على الموبايل' },
              source: { en: 'Lighthouse CI, Nov 2026', ar: 'Lighthouse CI، نوفمبر ٢٠٢٦' },
            },
            {
              value: { en: '0 KB', ar: '0 KB' },
              label: { en: 'Client JS shipped', ar: 'جافاسكريبت للعميل' },
            },
          ],
          contextProblem: {
            en: 'Beta fixture context, first paragraph.\n\nSecond paragraph of the context.',
            ar: 'سياق بيتا، الفقرة الأولى.\n\nالفقرة التانية من السياق.',
          },
          roleAndAi: {
            en: 'I built the platform; AI tools assisted with fixture translation drafts.',
            ar: 'أنا بنيت المنصة؛ أدوات الذكاء الاصطناعي ساعدت في مسودات ترجمة بيانات الاختبار.',
          },
          decisions: [
            {
              decision: { en: 'Server components only', ar: 'مكونات سيرفر بس' },
              alternatives: { en: 'A client-side SPA.', ar: 'تطبيق صفحة واحدة على العميل.' },
              rationale: { en: 'The zero-JS budget.', ar: 'ميزانية الصفر جافاسكريبت.' },
            },
            {
              decision: { en: 'Shared slugs across locales', ar: 'slug واحد للغتين' },
              alternatives: { en: 'Per-locale slugs.', ar: 'slug منفصل لكل لغة.' },
              rationale: { en: 'Language switching stays exact.', ar: 'تبديل اللغة يفضل مضبوط.' },
            },
          ],
          diagramSrc: '/images/e2e/beta-diagram.svg',
          diagramAlt: { en: 'Beta architecture diagram', ar: 'مخطط بنية بيتا' },
          hardPart: {
            en: 'Mixed-direction metrics scramble inside Arabic prose.',
            ar: 'الأرقام المختلطة بتتلخبط جوه النص العربي.',
          },
          hardPartSnippet: "const dir = locale === 'ar' ? 'rtl' : 'ltr'",
          hardPartSnippetCaption: { en: 'Direction resolution', ar: 'تحديد الاتجاه' },
          learnings: { en: 'Ship less JavaScript.', ar: 'شحن جافاسكريبت أقل.' },
          visuals: [
            {
              kind: 'image',
              layout: 'standard',
              src: '/images/e2e/beta-home.png',
              alt: { en: 'Beta home page screenshot', ar: 'لقطة للصفحة الرئيسية لبيتا' },
              caption: { en: 'The bilingual home page', ar: 'الصفحة الرئيسية باللغتين' },
            },
            {
              kind: 'video',
              layout: 'mobile',
              src: '/videos/e2e/beta-rtl.mp4',
              caption: { en: 'The Arabic RTL flow', ar: 'تجربة العربي من اليمين لليسار' },
            },
          ],
          outcome: {
            en: 'Beta fixture outcome, first paragraph.\n\nSecond paragraph of the outcome.',
            ar: 'نتيجة بيتا، الفقرة الأولى.\n\nالفقرة التانية من النتيجة.',
          },
        },
      }),
      // case-gamma — open source, featured, NDA-anonymized, no links, minimal optional sections.
      payload.create({
        collection: 'projects',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'case-gamma',
          category: 'open-source',
          featured: true,
          sortOrder: 2,
          status: 'published',
          title: { en: 'Gamma — fintech dashboard (NDA)', ar: 'جاما — لوحة تحكم مالية (NDA)' },
          summary: {
            en: 'An anonymized dashboard for a confidential fintech client.',
            ar: 'لوحة تحكم مبطّلة لعميل سري في التقنية المالية.',
          },
          outcomeHeadline: {
            en: 'A clean NDA case study without dead links',
            ar: 'دراسة حالة NDA نضيفة من غير لينكات ميتة',
          },
          isNda: true,
          clientOrContext: {
            en: 'Confidential fintech client',
            ar: 'عميل سري في التقنية المالية',
          },
          year: '2025',
          duration: { en: '8 weeks', ar: '٨ أسابيع' },
          role: { en: 'Frontend developer', ar: 'مطور واجهات' },
          teamSize: { en: '3 developers', ar: '٣ مطورين' },
          contextProblem: {
            en: 'Gamma fixture context, single paragraph.',
            ar: 'سياق جاما، فقرة واحدة.',
          },
          roleAndAi: {
            en: 'I owned the frontend; no AI-generated code shipped.',
            ar: 'كنت مسؤول عن الواجهة؛ مفيش كود مولد بالذكاء الاصطناعي اتنشر.',
          },
          outcome: {
            en: 'Gamma fixture outcome, single paragraph.',
            ar: 'نتيجة جاما، فقرة واحدة.',
          },
        },
      }),
      // draft-secret-work — an unpublished draft that must stay 404 publicly.
      payload.create({
        collection: 'projects',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: 'draft-secret-work',
          category: 'client',
          sortOrder: 3,
          status: 'draft',
          title: { en: 'Draft secret project', ar: '' },
        },
      }),
    ])
  }

  console.log(`e2e seed: settings ${result.settings}, owner ${result.owner}, 2FA enabled`)
  await payload.destroy()
  process.exit(0)
} catch (error) {
  console.error(`e2e seed failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
