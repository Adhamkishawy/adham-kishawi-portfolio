import type { Payload } from 'payload'

/**
 * Idempotent baseline content seed for US5 (tasks T065–T068, data-model.md §6).
 *
 * `seedContent` fills a FRESH environment with the honest bilingual baseline
 * from `content/seed/portfolio-content.json` (about-profile, privacy-policy,
 * starter skill-groups + skills, process-steps, and ONE clearly-marked draft
 * template project) and NEVER overwrites anything that already exists
 * (FR-021): every entity is created only while its collection/global is still
 * empty, so re-runs are always safe for owner edits.
 *
 * Honesty invariants baked into the data (Principle VIII): zero testimonials
 * are seeded (the collection is not touched at all), the only project stays
 * `status: 'draft'` — hard-coded here so a typo in the JSON can never publish
 * it — and it carries no metrics, no client name and no links, only clearly
 * labelled template guidance.
 *
 * Every write runs with `overrideAccess: true` and
 * `context: { skipRevalidate: true }`: the seed must not touch any live site's
 * cache (FR-019), only the data store.
 */

/** The `{ en, ar }` pair stored by `bilingualText` fields. */
export type SeedBilingual = { en: string; ar: string }

export type SeedContentJson = {
  aboutProfile: {
    heroHeadline: SeedBilingual
    primaryCtaHiring: SeedBilingual
    primaryCtaClient: SeedBilingual
    story: SeedBilingual
    resumeSummary: SeedBilingual
    values?: Array<{ title: SeedBilingual; description: SeedBilingual }>
    spokenLanguages?: Array<{ language: SeedBilingual; level: SeedBilingual }>
  }
  privacyPolicy: {
    lastUpdated: string
    intro: SeedBilingual
    sections: Array<{ heading: SeedBilingual; body: SeedBilingual }>
  }
  skillGroups: Array<{ slug: string; name: SeedBilingual; sortOrder: number }>
  /** `group` references a `skillGroups[].slug` from the same file. */
  skills: Array<{ slug: string; name: SeedBilingual; group: string; sortOrder: number }>
  processSteps: Array<{
    stepNumber: number
    title: SeedBilingual
    description: SeedBilingual
    sortOrder: number
  }>
  projects: Array<{
    slug: string
    category: 'client' | 'product' | 'open-source'
    featured: boolean
    sortOrder: number
    /** Template projects stay drafts — the literal type documents the intent. */
    status: 'draft'
    title: SeedBilingual
    summary: SeedBilingual
    outcomeHeadline: SeedBilingual
    isNda: boolean
    clientOrContext: SeedBilingual
    year: string
    duration: SeedBilingual
    role: SeedBilingual
    teamSize: SeedBilingual
    /** Skill slugs from the same file; unresolvable slugs are omitted. */
    skills?: string[]
    contextProblem: SeedBilingual
    roleAndAi: SeedBilingual
    outcome: SeedBilingual
  }>
}

export type SeedContentResult = {
  aboutProfile: 'created' | 'kept'
  privacyPolicy: 'created' | 'kept'
  skillGroups: 'created' | 'kept'
  skills: 'created' | 'kept'
  processSteps: 'created' | 'kept'
  projects: 'created' | 'kept'
}

/** What the guards need to know about the stored globals (data-model.md §3). */
type StoredAboutProfile = { heroHeadline?: { en?: string | null } | null } | null | undefined
type StoredPrivacyPolicy = { sections?: unknown[] | null } | null | undefined

export async function seedContent(payload: Payload, content: SeedContentJson): Promise<SeedContentResult> {
  // --- Globals: judged by CONTENT, because a Payload global always "exists"
  //     (findGlobal returns field defaults). No heroHeadline.en yet means the
  //     seed has never run; after that, never overwrite (FR-021). ---
  const [storedProfile, storedPrivacy] = await Promise.all([
    payload.findGlobal({ slug: 'about-profile', overrideAccess: true }),
    payload.findGlobal({ slug: 'privacy-policy', overrideAccess: true }),
  ])

  const createProfile = !((storedProfile as StoredAboutProfile)?.heroHeadline?.en ?? null)
  if (createProfile) {
    await payload.updateGlobal({
      slug: 'about-profile',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        heroHeadline: content.aboutProfile.heroHeadline,
        primaryCtaHiring: content.aboutProfile.primaryCtaHiring,
        primaryCtaClient: content.aboutProfile.primaryCtaClient,
        story: content.aboutProfile.story,
        values: content.aboutProfile.values ?? [],
        spokenLanguages: content.aboutProfile.spokenLanguages ?? [],
        resumeSummary: content.aboutProfile.resumeSummary,
      },
    })
  }

  const createPrivacy = ((storedPrivacy as StoredPrivacyPolicy)?.sections ?? []).length === 0
  if (createPrivacy) {
    await payload.updateGlobal({
      slug: 'privacy-policy',
      overrideAccess: true,
      context: { skipRevalidate: true },
      data: {
        lastUpdated: content.privacyPolicy.lastUpdated,
        intro: content.privacyPolicy.intro,
        sections: content.privacyPolicy.sections,
      },
    })
  }

  // --- Collections: seeded only while still empty (data-model.md §6). ---
  const [{ totalDocs: groupCount }, { totalDocs: stepCount }, { totalDocs: projectCount }] =
    await Promise.all([
      payload.count({ collection: 'skill-groups', overrideAccess: true }),
      payload.count({ collection: 'process-steps', overrideAccess: true }),
      payload.count({ collection: 'projects', overrideAccess: true }),
    ])

  // Skill groups and their skills seed TOGETHER, only when no group exists yet
  // (§6) — skills reference group ids, and a half-seeded state must never
  // overwrite an owner's own groups.
  // Validate every skill -> group reference BEFORE writing anything: a bad
  // reference used to fail after the groups were created, and every re-run
  // then skipped the skills for good (groups no longer empty).
  const seedGroupSlugs = new Set(content.skillGroups.map((group) => group.slug))
  for (const skill of content.skills) {
    if (!seedGroupSlugs.has(skill.group)) {
      throw new Error(
        `seed content: skill "${skill.slug}" references missing skill group "${skill.group}"`,
      )
    }
  }

  // Recovery: a run that died after creating exactly the seed groups but
  // before any skill finishes the skills (an owner's own groups never match).
  let resumeSkills = false
  if (groupCount > 0) {
    const { totalDocs: skillCount } = await payload.count({ collection: 'skills', overrideAccess: true })
    if (skillCount === 0) {
      const existing = await payload.find({ collection: 'skill-groups', overrideAccess: true, limit: 200 })
      const slugs = existing.docs.map((doc) => doc.slug)
      resumeSkills =
        slugs.length === seedGroupSlugs.size && slugs.every((slug) => seedGroupSlugs.has(slug))
    }
  }

  let createdSkills = false
  if (groupCount === 0 || resumeSkills) {
    for (const group of [...content.skillGroups].sort((a, b) => a.sortOrder - b.sortOrder)) {
      if (resumeSkills) break
      await payload.create({
        collection: 'skill-groups',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: group.slug,
          name: group.name,
          sortOrder: group.sortOrder,
          status: 'published',
        },
      })
    }

    const groups = await payload.find({
      collection: 'skill-groups',
      overrideAccess: true,
      limit: 200,
    })
    const groupIdBySlug = new Map(groups.docs.map((doc) => [doc.slug, doc.id]))

    for (const skill of [...content.skills].sort((a, b) => a.sortOrder - b.sortOrder)) {
      const group = groupIdBySlug.get(skill.group)
      if (group === undefined) {
        throw new Error(
          `seed content: skill "${skill.slug}" references missing skill group "${skill.group}"`,
        )
      }
      await payload.create({
        collection: 'skills',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: skill.slug,
          name: skill.name,
          group,
          sortOrder: skill.sortOrder,
          status: 'published',
        },
      })
    }
    createdSkills = true
  }

  if (stepCount === 0) {
    for (const step of [...content.processSteps].sort((a, b) => a.stepNumber - b.stepNumber)) {
      await payload.create({
        collection: 'process-steps',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          stepNumber: step.stepNumber,
          title: step.title,
          description: step.description,
          sortOrder: step.sortOrder,
          status: 'published',
        },
      })
    }
  }

  if (projectCount === 0) {
    // Resolve optional skill slugs against whatever skills exist (the JSON's
    // own starter set or the owner's) and omit the rest — a draft template
    // never needs a hard dependency on seeded skills.
    const skills = await payload.find({
      collection: 'skills',
      overrideAccess: true,
      limit: 200,
    })
    const skillIdBySlug = new Map(skills.docs.map((doc) => [doc.slug, doc.id]))

    for (const project of content.projects) {
      const skillIds = (project.skills ?? []).flatMap((slug) => {
        const id = skillIdBySlug.get(slug)
        return id === undefined ? [] : [id]
      })
      await payload.create({
        collection: 'projects',
        overrideAccess: true,
        context: { skipRevalidate: true },
        data: {
          slug: project.slug,
          category: project.category,
          featured: project.featured,
          sortOrder: project.sortOrder,
          // Hard-coded draft: the template must never ship publicly, whatever
          // the JSON says (Principle VIII / FR-020).
          status: 'draft',
          title: project.title,
          summary: project.summary,
          outcomeHeadline: project.outcomeHeadline,
          isNda: project.isNda,
          clientOrContext: project.clientOrContext,
          year: project.year,
          duration: project.duration,
          role: project.role,
          teamSize: project.teamSize,
          ...(skillIds.length > 0 ? { skills: skillIds } : {}),
          contextProblem: project.contextProblem,
          roleAndAi: project.roleAndAi,
          outcome: project.outcome,
        },
      })
    }
  }

  return {
    aboutProfile: createProfile ? 'created' : 'kept',
    privacyPolicy: createPrivacy ? 'created' : 'kept',
    skillGroups: groupCount === 0 ? 'created' : 'kept',
    skills: createdSkills ? 'created' : 'kept',
    processSteps: stepCount === 0 ? 'created' : 'kept',
    projects: projectCount === 0 ? 'created' : 'kept',
  }
}
