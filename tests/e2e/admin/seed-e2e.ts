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

  // The fixture site shows starting prices (svc-alpha has one, svc-beta does
  // not), so the Services suite proves both the price and its clean omission.
  // Production keeps the toggle's default: off.
  await payload.updateGlobal({
    slug: 'site-settings',
    overrideAccess: true,
    context: { skipRevalidate: true },
    data: { showServicePrices: true },
  })

  // -----------------------------------------------------------------------
  // T028 (US1): deterministic public-content fixtures for the Work / Case
  // Study e2e suite. Idempotent like runSeed: each entity is created only when
  // its collection/global is still empty, so a re-run never overwrites edits,
  // and skipRevalidate keeps the seed from touching any live site.
  // -----------------------------------------------------------------------

  // about-profile: bilingual positioning + CTAs + story + values + languages +
  // resume summary + the optional CV PDF links (no photo — also optional).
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
        // T042 (US2): the optional ATS PDF downloads (tests only assert the
        // links render — the files themselves are never fetched).
        cvPdfEn: '/docs/e2e/adham-cv-en.pdf',
        cvPdfAr: '/docs/e2e/adham-cv-ar.pdf',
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

  // -----------------------------------------------------------------------
  // T042 (US2): deterministic fixtures for the About / Services / Resume /
  // FAQ / Privacy e2e suite (tests/e2e/us2-pages.spec.ts). Same idempotent
  // contract: every block is created only when its collection/global is still
  // empty, so a re-run never overwrites edits.
  // -----------------------------------------------------------------------

  // timeline-entries: 1 published experience + 1 published education + 1 draft
  // (the draft must never appear on /about or /resume).
  const { totalDocs: timelineCount } = await payload.count({
    collection: 'timeline-entries',
    overrideAccess: true,
  })
  if (timelineCount === 0) {
    await Promise.all([
      payload.create({
        collection: 'timeline-entries',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          entryType: 'experience',
          organization: {
            en: 'Nile Digital Studio (e2e fixture)',
            ar: 'استوديو النيل الرقمي (بيانات اختبار)',
          },
          title: { en: 'Frontend Developer', ar: 'مطور واجهات أمامية' },
          timeframe: { en: '2024 – Present', ar: '٢٠٢٤ – الآن' },
          location: { en: 'Cairo, Egypt (remote-friendly)', ar: 'القاهرة، مصر (عن بُعد)' },
          highlights: [
            {
              text: { en: 'Shipped 6 bilingual production sites.', ar: 'سلمت ٦ مواقع إنتاج بلغتين.' },
            },
            {
              text: {
                en: 'Owned the zero-JS and RTL budgets.',
                ar: 'كنت مسؤولًا عن ميزانيات صفر جافاسكريبت والاتجاه العربي.',
              },
            },
          ],
          sortOrder: 0,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'timeline-entries',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          entryType: 'education',
          organization: {
            en: 'Cairo University (e2e fixture)',
            ar: 'جامعة القاهرة (بيانات اختبار)',
          },
          title: { en: 'BSc Computer Science', ar: 'بكالوريوس علوم الحاسب' },
          timeframe: { en: '2019 – 2023', ar: '٢٠١٩ – ٢٠٢٣' },
          highlights: [
            {
              text: { en: 'Graduated with honours.', ar: 'تخرجت بمرتبة الشرف.' },
            },
          ],
          sortOrder: 1,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'timeline-entries',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          entryType: 'experience',
          organization: { en: 'Draft secret company', ar: '' },
          title: { en: 'Draft secret role', ar: '' },
          timeframe: { en: '2023 – 2024', ar: '' },
          sortOrder: 2,
          status: 'draft',
        },
      }),
    ])
  }

  // services: svc-alpha (featured on Home, WITH starting price + timeline) +
  // svc-beta (no starting price — proves blank pricing hides cleanly, Q2) +
  // one draft.
  const { totalDocs: serviceCount } = await payload.count({
    collection: 'services',
    overrideAccess: true,
  })
  if (serviceCount === 0) {
    await Promise.all([
      payload.create({
        collection: 'services',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          title: { en: 'Landing page in two weeks', ar: 'صفحة هبوط في أسبوعين' },
          idealFor: {
            en: 'Founders validating a first idea.',
            ar: 'أصحاب المشاريع بيجربوا فكرة أولى.',
          },
          summary: {
            en: 'A fast bilingual landing page with everything wired to convert.',
            ar: 'صفحة هبوط سريعة بلغتين، كل حظها فيها شغالة عشان تحوّل.',
          },
          deliverables: [
            { item: { en: 'Design + build', ar: 'تصميم وتنفيذ' } },
            { item: { en: 'Analytics + contact form', ar: 'تحليلات وفورم تواصل' } },
          ],
          startingPrice: { en: 'Starting at $500', ar: 'يبدأ من ١٥٬٠٠٠ جنيه' },
          timelineEstimate: { en: '2–4 weeks', ar: '٢–٤ أسابيع' },
          featuredOnHome: true,
          sortOrder: 0,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'services',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          title: { en: 'Ongoing site care', ar: 'متابعة موقع مستمرة' },
          idealFor: {
            en: 'Small teams without a developer.',
            ar: 'فرق صغيرة من غير مطور.',
          },
          summary: {
            en: 'Monthly updates, fixes and small improvements to an existing site.',
            ar: 'تحديثات وإصلاحات وتحسينات صغيرة شهريًا لموقع قائم.',
          },
          deliverables: [
            { item: { en: 'Dependency + content updates', ar: 'تحديث المكتبات والمحتوى' } },
          ],
          // No startingPrice on purpose (Q2): the pricing block must hide cleanly.
          timelineEstimate: { en: 'Ongoing, monthly', ar: 'مستمرة، شهرية' },
          featuredOnHome: false,
          sortOrder: 1,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'services',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          title: { en: 'Draft secret service', ar: '' },
          idealFor: { en: 'Nobody yet', ar: '' },
          summary: { en: 'Draft summary', ar: '' },
          featuredOnHome: false,
          sortOrder: 2,
          status: 'draft',
        },
      }),
    ])
  }

  // process-steps: 2 published steps, seeded OUT of stepNumber order (and with
  // reversed sortOrder) so the tests prove ordering follows stepNumber.
  const { totalDocs: stepCount } = await payload.count({
    collection: 'process-steps',
    overrideAccess: true,
  })
  if (stepCount === 0) {
    await Promise.all([
      payload.create({
        collection: 'process-steps',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          stepNumber: 2,
          title: { en: 'Build in the open', ar: 'بناء بشكل معلن' },
          description: {
            en: 'Weekly demos on a preview link; you see progress, not reports.',
            ar: 'عرض أسبوعي على لينك معاينة؛ بتشوف التقدم بنفسك مش تقارير.',
          },
          sortOrder: 5,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'process-steps',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          stepNumber: 1,
          title: { en: 'Scope call', ar: 'مكالمة تحديد النطاق' },
          description: {
            en: 'One call to agree on scope, timeline and price — in writing.',
            ar: 'مكالمة واحدة نتفق فيها على النطاق والمدة والسعر — وكله مكتوب.',
          },
          sortOrder: 10,
          status: 'published',
        },
      }),
    ])
  }

  // faq-entries: 1 published pricing (featured on Services) + 1 published
  // technical (NOT featured) + 1 draft (must never appear publicly).
  const { totalDocs: faqCount } = await payload.count({
    collection: 'faq-entries',
    overrideAccess: true,
  })
  if (faqCount === 0) {
    await Promise.all([
      payload.create({
        collection: 'faq-entries',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          topic: 'pricing',
          question: { en: 'How do you price a project?', ar: 'بتسعّر المشروع إزاي؟' },
          answer: {
            en: 'Per project, never per hour.\n\nEvery quote lists scope, deliverables and timeline before any work starts.',
            ar: 'بالمشروع، مش بالساعة.\n\nكل عرض بيفصل النطاق والمخرجات والمدة قبل ما أي شغل يبدأ.',
          },
          featuredOnServices: true,
          sortOrder: 0,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'faq-entries',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          topic: 'technical',
          question: { en: 'Which stack do you ship?', ar: 'بتشتغل بأي تقنيات؟' },
          answer: {
            en: 'Next.js on Cloudflare, Payload for content, zero client JS where possible.',
            ar: 'Next.js على Cloudflare، وPayload للمحتوى، وأقل جافاسكريبت ممكن.',
          },
          featuredOnServices: false,
          sortOrder: 1,
          status: 'published',
        },
      }),
      payload.create({
        collection: 'faq-entries',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          topic: 'general',
          question: { en: 'Draft secret question?', ar: '' },
          answer: { en: 'Draft secret answer.', ar: '' },
          sortOrder: 2,
          status: 'draft',
        },
      }),
    ])
  }

  // privacy-policy: bilingual lastUpdated + intro + 2 sections (only when the
  // global is still empty).
  const storedPrivacy = await payload.findGlobal({ slug: 'privacy-policy', overrideAccess: true })
  if (!storedPrivacy?.lastUpdated) {
    await payload.updateGlobal({
      slug: 'privacy-policy',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        lastUpdated: '2026-12-10',
        intro: {
          en: 'This fixture policy explains what this e2e site stores and why.',
          ar: 'سياسة بيانات الاختبار دي بتوضح إيه اللي الموقع بيخزنه وليه.',
        },
        sections: [
          {
            heading: { en: 'What I store', ar: 'إيه اللي بخزنه' },
            body: {
              en: 'Nothing beyond server logs.\n\nSecond paragraph of the fixture body.',
              ar: 'ولا حاجة غير سجلات السيرفر.\n\nالفقرة التانية من نص الاختبار.',
            },
          },
          {
            heading: { en: 'Contact', ar: 'التواصل' },
            body: {
              en: 'Email me about anything in this policy.',
              ar: 'راسلني عن أي حاجة في السياسة دي.',
            },
          },
        ],
      },
    })
  }

  // 004 T022: inbox fixtures — three messages (one read, one not delivered,
  // both locales) for the us2 admin spec. Count-guarded like every other seed.
  const messageCount = await payload.count({ collection: 'contact-messages', overrideAccess: true })
  if (messageCount.totalDocs === 0) {
    await Promise.all([
      payload.create({
        collection: 'contact-messages',
        overrideAccess: true,
        data: {
          name: 'Sara Fixture',
          email: 'sara-fixture@example.test',
          company: 'Nile Digital',
          intent: 'hiring',
          message: 'Fixture: we have a frontend role — are you open to a chat?',
          locale: 'en',
          readAt: null,
          deliveryStatus: 'sent',
          verifiedVia: 'turnstile',
        },
      }),
      payload.create({
        collection: 'contact-messages',
        overrideAccess: true,
        data: {
          name: 'Omar Fixture',
          email: 'omar-fixture@example.test',
          company: '',
          intent: 'freelance_project',
          message: 'Fixture: محتاج موقع لبيزنس صغير — ممكن نتكلم؟',
          locale: 'ar',
          readAt: '2026-12-12T09:15:00.000Z',
          deliveryStatus: 'not_delivered',
          verifiedVia: 'turnstile',
        },
      }),
      payload.create({
        collection: 'contact-messages',
        overrideAccess: true,
        data: {
          name: 'Laila Fixture',
          email: 'laila-fixture@example.test',
          company: 'Studio Laila',
          intent: 'other',
          message: 'Fixture: quick question about your availability note.',
          locale: 'en',
          readAt: null,
          deliveryStatus: 'not_attempted',
          verifiedVia: 'turnstile',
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
