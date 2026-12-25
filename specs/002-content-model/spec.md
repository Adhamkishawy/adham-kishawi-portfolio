# Feature Specification: Portfolio Content Model & Public Pages

**Feature Branch**: `002-content-model`

**Created**: 2026-12-10

**Status**: Implemented

**Input**: User description: "Feature 002: bilingual portfolio content model in the private dashboard (Projects and Case Studies, Skill Groups, Experience and Education, Services and Process, Testimonials, About and Resume, Privacy Policy, and FAQ entries) plus clean semantic HTML public pages for Home overview, Work, Case Study detail, About, Services, Resume, FAQ, and Privacy."

## Clarifications

### Session 2026-12-10

- Q: When publishing a case study, which parts of the 9-part template should be strictly required before it can go live? → A: Require the core narrative in both languages (title, category, TL;DR facts, context/problem, Adham's role including AI disclosure, and outcome text); keep quantitative metrics, key decisions, hard-part challenge/snippet, learnings, live/repository links, and visuals optional and hidden cleanly when omitted.
- Q: How should "starting at" prices on the Services page be entered and displayed across English and Arabic? → A: Store an optional bilingual price label per service (allowing region-appropriate currency or a custom-quote label in each language) and hide the price line cleanly when left blank; if populated in one language, both English and Arabic are required on publish.
- Q: Which asset sources should the dashboard accept for project visuals, Adham's photo, and CV PDF files? → A: Accept both site-hosted relative paths (starting with `/`) and verified `https://` links, validating safe path/URL format and requiring bilingual alternative text (alt text) for every image.
- Q: How should Work page category and skill filters combine, and where should clicking a skill on Home or Resume lead? → A: Allow combining one project category and one skill simultaneously via shareable links that work without scripts; clicking any skill on Home, Resume, or a Case Study opens the Work page pre-filtered to that skill.
- Q: How should the Home page and dedicated section pages behave when an entire collection (such as Projects, Services, or FAQs) has zero published entries? → A: On the Home page, omit any empty optional band cleanly with no empty headings; on dedicated section pages (Work, Services, FAQ, Resume), display an honest bilingual message explaining content is being prepared along with direct links to GitHub and Adham's contact channels.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitor browses projects and reads a case study (Priority: P1)

A hiring manager, technical lead, or prospective freelance client opens Adham's portfolio to evaluate his work within 30 to 60 seconds. On the home page, they immediately see Adham's positioning, current availability badge, two clear primary calls to action (for hiring teams and for project clients), plain navigation paths by intent, up to three featured case studies (each highlighting a verified outcome metric or concise outcome line), a services summary, a skills summary, real client or colleague testimonials (when at least two exist), and a closing contact band.

From the home page or the main navigation, the visitor opens the Work page to browse all published projects, see each project's one-line outcome, and filter by project category (client, product, or open-source) or by skill/technology. Opening any project displays a structured, skimmable case study following a consistent narrative: an above-the-fold summary card with key facts and 1–3 outcome metrics, context and problem, Adham's exact role (including transparent disclosure of what AI tools assisted with), key technical or product decisions with alternatives, the hardest challenge solved, measurable or qualitative outcomes, learnings, annotated visuals (including mobile and directional comparisons where relevant), and links to the next and previous case studies plus a call to action. Every page works seamlessly in English (left-to-right) and Egyptian Arabic (right-to-left), and switching language on the Work page or any case study keeps the visitor on the exact same page or project in the other language.

**Why this priority**: Showcasing real work and decision-making is the primary reason recruiters and clients visit a developer portfolio. Without projects, case studies, and a structured home overview, the site cannot convert visitors into interviews or client leads.

**Independent Test**: Publish three bilingual projects (marking three as featured) and several linked skills. Open the home page, verify the overview bands, follow a link to the Work page, filter by category and skill, open a case study, switch between English and Arabic while on that case study, and verify the full content is readable with scripts disabled.

**Acceptance Scenarios**:

1. **Given** published portfolio content exists, **When** a visitor opens the home page in English or Arabic, **Then** they see Adham's positioning, availability status badge, two primary calls to action, plain intent anchor links, up to three featured case studies with verified outcome metrics or concise outcome lines, a services strip, a skills summary, and a closing contact band drawn from dashboard data.
2. **Given** a visitor is on the Work page, **When** they filter projects by up to one category (client, product, or open-source) and/or up to one specific skill simultaneously, **Then** only matching published projects are displayed, and the filtered view has a shareable page address that works even without scripts, and clicking a skill on Home or Resume lands on the Work page pre-filtered to that skill.
3. **Given** a visitor opens a published case study, **When** they read from top to bottom, **Then** they see the above-the-fold TL;DR card (client or project type, year, duration, Adham's role, team size, stack list, plus any provided live/repository links and 1–3 outcome metrics), context and problem, Adham's role including AI-assistance disclosure, outcome summary, any provided optional narrative sections (key decisions, hardest challenge, learnings, annotated visuals), and next/previous case study navigation with a call to action, with any omitted optional section hidden cleanly.
4. **Given** a visitor is viewing the Work page or a specific case study detail page in English, **When** they use the language switch, **Then** they land on the Arabic version of that exact same page or case study, laid out right-to-left without mirroring screenshots or illustrations.

---

### User Story 2 - Visitor evaluates background, services, resume, FAQ, and privacy (Priority: P1)

Before reaching out, recruiters need to verify Adham's career timeline and download a standard resume, while freelance clients need to understand his services, starting prices, working process, and common answers. From the consistent site-wide header and footer navigation, visitors can open dedicated About, Services, Resume, FAQ, and Privacy pages in either language.

The About page presents Adham's story, a real photograph, core working values, spoken languages, a compact work experience timeline, and education. The Services page outlines each service offer with a transparent "starting at" price indicator and scope summary, a clear step-by-step work process, relevant service questions, and a primary call to action routing to Adham's active contact channels. The Resume page renders a clean, print-friendly web curriculum vitae built from the same experience, education, and skills records—never duplicated manually—alongside download links for ATS-friendly English and Arabic PDF resumes when provided. The FAQ page organizes published questions and answers by topic, and the Privacy page explains in plain English and Arabic how strictly necessary visitor preferences, future contact submissions, and privacy-friendly analytics are handled.

**Why this priority**: Hiring teams inspect background, timeline, and resumes immediately after checking projects; freelance clients evaluate services, pricing expectations, and process before starting a conversation.

**Independent Test**: Populate profile details, experience, education, skill groups, services, process steps, FAQ items, and privacy text in the dashboard. Visit About, Services, Resume, FAQ, and Privacy in both English and Arabic, test printing the Resume view, and verify every section renders accurately with working header/footer navigation.

**Acceptance Scenarios**:

1. **Given** a visitor is on any public page, **When** they inspect the header and footer navigation, **Then** they can reach Home, Work, About, Services, Resume, and FAQ from the main navigation, and Privacy alongside contact and social links from the footer.
2. **Given** Adham has entered his profile, timeline, and education in the dashboard, **When** a visitor opens the About page, **Then** they see his story, real photo (if provided), values, spoken languages, experience timeline, and education in the active page language.
3. **Given** services and process steps are published, **When** a visitor opens the Services page, **Then** they see each service offer with its scope and optional bilingual "starting at" price label (when provided), the numbered work process steps, relevant service FAQs, and a call to action to reach Adham.
4. **Given** experience, education, and skill records exist, **When** a visitor opens the Resume page, **Then** they see a print-friendly web CV generated from those same shared records, plus download links for English and Arabic PDF resumes when available.
5. **Given** FAQ entries and a Privacy Policy are published, **When** a visitor opens the FAQ or Privacy page, **Then** FAQ entries appear grouped by topic and the Privacy page clearly states current and planned data handling in both languages.

---

### User Story 3 - Adham creates, edits, orders, and publishes all content from the private dashboard (Priority: P1)

Inside the owner-only, two-factor-authenticated dashboard established in Feature 001, Adham manages every piece of portfolio content without touching code or commissioning new artwork: Projects and Case Studies, Skill Groups (linked to projects, without skill percentage bars), Experience and Education entries, Services and Process steps, Testimonials, FAQ entries (with optional alternative question phrasings for future search), About and Resume profile details, and the Privacy Policy.

Adham can save incomplete work privately as a draft while writing or translating, reorder how items appear on the public site, and publish or unpublish individual entries at any time. Whenever he attempts to publish a visitor-facing item, the dashboard checks that all required English and Arabic translations are complete and that all links are valid before making it public. Once published or updated, changes appear on the public site within one minute without redeploying.

**Why this priority**: A solo developer portfolio goes stale quickly if updates require code edits. Keeping all content structured, bilingual, and dashboard-driven is a core constitutional mandate.

**Independent Test**: Log into the private dashboard, save a new case study as a draft with only English filled in (confirm it saves as draft and stays hidden publicly), attempt to publish it without Arabic (confirm it is blocked with a clear error naming Arabic), add Arabic, publish it, and verify it appears on the public Work page in both languages within one minute.

**Acceptance Scenarios**:

1. **Given** Adham is logged into the dashboard, **When** he adds a new project, skill group, experience entry, service, process step, testimonial, or FAQ item and publishes it, **Then** the new item appears on the public site in both languages within one minute without any code edit, deployment, or new artwork.
2. **Given** Adham is editing a bilingual record, **When** he saves it as a draft with one language still incomplete, **Then** the dashboard saves the draft privately without exposing it on the public site.
3. **Given** Adham attempts to publish a record that is missing required English or Arabic text or contains an invalid web link, **When** he submits, **Then** the dashboard blocks publishing and clearly identifies the missing language or invalid field.
4. **Given** Adham sets display order or marks specific projects as featured, **When** he saves, **Then** public lists and the home page featured slots reflect the chosen ordering and featured selection.
5. **Given** Adham links skills to projects inside the dashboard, **When** a visitor views the home page, Work filters, or Resume, **Then** skills appear grouped by category and linked to relevant projects, with no percentage bars.

---

### User Story 4 - Honest handling of real, sparse, or NDA content (Priority: P2)

At launch and as Adham updates his portfolio over time, some optional details may not yet exist—for instance, fewer than two verified client testimonials, a confidential client project covered by a non-disclosure agreement (NDA), or an Arabic CV PDF still in preparation. The site never invents placeholder praise, fake metrics, or dummy clients, and never displays broken links or awkward empty headings.

If fewer than two real testimonials are published, the testimonials section is hidden cleanly everywhere. If a case study is marked as NDA-protected, Adham can anonymize the client name and omit public live or repository links while still sharing his architecture decisions, hard problems, and verified outcomes. When optional resume PDFs, project links, or visuals are omitted, the public layout hides those optional controls cleanly. And when a visitor filters the Work page by a combination that has no matches, they see a clear bilingual message with a one-action reset link.

**Why this priority**: Credibility with experienced hiring leads and freelance clients depends on honesty and polish; broken placeholders or fabricated proof immediately destroy trust.

**Independent Test**: Publish only one testimonial and verify no testimonials block appears anywhere on the home page; publish a second testimonial and verify the section appears. Publish an NDA case study with an anonymized label and no live URL, and verify it renders cleanly without dead link buttons. Apply an empty Work filter combination and verify the reset prompt works.

**Acceptance Scenarios**:

1. **Given** zero or one published testimonials exist, **When** a visitor views the home page or services overview, **Then** no testimonials section or empty testimonials heading is rendered.
2. **Given** two or more real testimonials are published, **When** a visitor views the home page, **Then** the testimonials section appears cleanly showing each author's name, role, company or context, verified result/quote, and optional link to the related project.
3. **Given** a case study is marked as NDA-protected with no live or repository links, **When** a visitor opens that case study, **Then** it displays the anonymized client label and complete narrative without showing broken or empty link buttons.
4. **Given** a visitor selects a category and skill filter on the Work page that matches zero published projects, **When** the filtered page renders, **Then** they see a clear bilingual empty state explaining no projects matched and a single action to show all projects again.
5. **Given** an English or Arabic CV document link is not yet set in the dashboard, **When** a visitor opens the Resume page, **Then** only the available download link(s) are shown alongside the full web CV, with no broken download buttons.
6. **Given** an entire collection (such as Projects, Services, or FAQs) currently has zero published entries, **When** a visitor opens the Home page or that dedicated section page, **Then** the Home page omits the empty band cleanly without leftover headings, and the dedicated section page displays an honest bilingual empty state with links to GitHub and Adham's contact channels.

---

### User Story 5 - Repeatable initial content setup that never overwrites edits (Priority: P2)

When setting up a fresh environment, an initial setup command populates baseline structural records—such as the initial bilingual Privacy Policy, standard work process steps, starter skill groups, and Adham's known profile facts—so the site structure is immediately coherent. Any sample or template project entries created for structure remain unpublished drafts until Adham enters real project content, ensuring unverified claims never appear on the live site. Re-running the setup command later never overwrites or deletes edits Adham has made in the dashboard.

**Why this priority**: Keeps local development, testing, and fresh deployments predictable without risking accidental loss of Adham's real edits or leaking placeholder content live.

**Independent Test**: Run initial setup on an empty environment and verify structural baseline content exists in both languages while unverified sample projects remain unpublished drafts. Edit a record in the dashboard, re-run initial setup, and confirm the edited value is preserved.

**Acceptance Scenarios**:

1. **Given** a fresh environment with no portfolio content records, **When** initial setup runs, **Then** baseline bilingual structural content (profile basics, process steps, starter skill groups, and baseline privacy policy) is created, and any starter case-study template remains an unpublished draft.
2. **Given** Adham has edited or published portfolio records in the dashboard, **When** initial setup runs again, **Then** none of his existing records or edits are overwritten.

---

### Edge Cases

- **Partial draft vs. publish gate**: Saving a draft with only English or only Arabic text succeeds privately; attempting to change status to published with either language missing fails with a clear message naming the missing language and field.
- **Unpublished drafts stay private**: Visiting the web address of a draft case study or an unknown project slug on the public site returns the localized "not found" page rather than exposing draft content.
- **Language switch with active context**: Switching between English and Arabic while viewing a filtered Work page or a specific case study detail page keeps the visitor on the equivalent filtered Work view or the same case study in the target language.
- **Zero or one testimonial**: Having 0 or 1 published testimonials hides the entire testimonials section cleanly rather than displaying a single lonely card or an empty section heading.
- **Empty collection on launch**: When Projects, Services, Skills, or FAQs have zero published entries, the Home page omits the empty band cleanly, while the corresponding dedicated page (Work, Services, FAQ, or Resume) shows an honest bilingual message that content is being prepared with links to GitHub and contact channels.
- **Empty Work filter result**: Filtering by a category and skill combination with no published matches displays a helpful bilingual empty state with a reset action.
- **Mixed-direction text in Arabic**: Technical stack names, version numbers, performance metrics (such as `4.1s -> 1.3s`), and code snippets inside Arabic right-to-left pages render in the proper reading direction without scrambled punctuation.
- **Missing optional visuals or CV downloads**: Omitting optional screenshots, profile photos, or one locale's CV file hides or cleanly falls back for that optional element without broken image icons or dead download links.
- **Extreme text lengths and narrow viewports**: Very long project titles, Arabic headlines, or large technology tag lists wrap cleanly across widths from 320 px to 1920 px without horizontal scrolling, clipping, or overlap.
- **Temporary data-store outage**: If the content store is temporarily unreachable, public pages continue serving the most recently published cached view and never display raw system errors or empty placeholders.
- **No-script browsing**: With scripts disabled, all public pages, navigation links, case study sections, Resume, FAQ, Privacy, and Work category/skill filtering via shareable links remain completely readable and functional.

## Requirements *(mandatory)*

### Functional Requirements

**Navigation & Home Overview**

- **FR-001**: The system MUST update site-wide header navigation to provide direct links in both English and Arabic to Home, Work, About, Services, Resume, and FAQ, and update the footer to include Privacy alongside the existing contact and social links from Feature 001.
- **FR-002**: The Home page MUST present, in clean readable structure driven entirely by dashboard content: Adham's positioning headline and role, the current availability badge (from Feature 001's site settings), two primary calls to action (supporting hiring teams and freelance clients), plain anchor navigation/intent links, up to three featured published case studies (each highlighting a verified outcome metric or concise outcome line), a services summary strip, a conditional testimonials strip, a grouped skills summary, and a closing contact band, cleanly omitting any optional band (featured case studies, services, testimonials, or skills) that has no eligible published content.
- **FR-003**: Every public page delivered in this feature MUST remain completely usable for reading content and following links without scripts enabled.

**Work Index & Case Studies**

- **FR-004**: The system MUST provide a bilingual Work page listing all published projects with title, category, summary, primary stack tags, one-line outcome, and link to the full case study.
- **FR-005**: Visitors MUST be able to filter published projects on the Work page by combining up to one project category (client, product, or open-source) and up to one skill/technology simultaneously using shareable links that work with or without scripts.
- **FR-006**: When a filter combination matches zero published projects, the Work page MUST show a clear bilingual empty state with a one-action control to clear filters.
- **FR-007**: Each published project MUST have a bilingual Case Study detail page following a fixed, skimmable template designed for a 30–60 second overview, rendering required core sections on every published case study and hiding any omitted optional sections cleanly while preserving section order:
  1. Above-the-fold TL;DR card — core facts required on publish (client name or anonymized label, project category, year, duration, Adham's role, team size, linked skills/stack); live demo link, repository link, and 1–3 verified outcome metrics optional.
  2. Context and problem summary (required on publish).
  3. My role, including an explicit disclosure of what AI tools assisted with (required on publish).
  4. Approach and key decisions (optional; when provided, 2–4 decisions showing decision, alternatives considered, and rationale, plus an optional architecture/flow diagram visual).
  5. The hard part (optional; technical or product challenge, optionally with a short snippet or before/after comparison).
  6. Outcome (required on publish; qualitative proof and/or verified metrics with source/timeframe).
  7. Learnings / what Adham would do differently (optional).
  8. Annotated visuals (optional; supporting multiple screenshots or muted video clips with captions, mobile views, or RTL/LTR side-by-side comparisons).
  9. Next and previous published case study navigation plus a primary call to action (automatic).
- **FR-008**: Case studies MUST support NDA-protected work by allowing an anonymized client label and optional omission of live/repository links without breaking layout or completeness rules.
- **FR-009**: Switching languages on any Case Study detail page MUST navigate to the equivalent Case Study in the other language via a shared language-neutral identifier, and accessing an unpublished draft or unknown identifier MUST return the localized "not found" page.

**About, Services, Resume, FAQ & Privacy Pages**

- **FR-010**: The system MUST provide a bilingual About page showing Adham's story, optional real photograph, working values, spoken languages, compact experience timeline (ordered newest first), and education entries.
- **FR-011**: The system MUST provide a bilingual Services page displaying published service offers (title, target audience/fit, deliverables summary, optional bilingual "starting at" price label (allowing region-appropriate currency or custom-quote wording per locale, hidden cleanly when blank), and timeline estimate), the numbered step-by-step work process, published FAQ entries tagged for services, and a clear call to action linking to Adham's active contact channels.
- **FR-012**: The system MUST provide a bilingual, print-friendly Resume page rendered directly from the shared profile, experience, education, and skill-group records, plus optional download links for English and Arabic ATS-friendly CV documents when configured.
- **FR-013**: The system MUST provide a bilingual FAQ page displaying all published FAQ entries organized by topic, storing optional alternative phrasings/aliases on each entry to support future interactive search (Feature 008).
- **FR-014**: The system MUST provide a bilingual Privacy page presenting dashboard-editable privacy disclosures covering strictly necessary visitor preferences, future contact submissions, and privacy-friendly analytics.

**Dashboard Content Management & Publishing**

- **FR-015**: The private owner-only dashboard MUST let Adham create, edit, reorder, and delete (or unpublish) all portfolio content areas in both English and Arabic: Projects / Case Studies, Skill Groups, Experience & Education entries, Service Offers, Process Steps, Testimonials, FAQ Entries, the About & Resume Profile, and the Privacy Policy.
- **FR-016**: Skills MUST be managed in named groups and linked to relevant projects, with no percentage bars or proficiency meter values; clicking any skill on Home, Resume, or a Case Study MUST open the Work page pre-filtered to that skill.
- **FR-017**: Adding, updating, or reordering any project, skill group, timeline entry, service, testimonial, or FAQ item MUST require zero code edits, zero redeployment, and zero new artwork.
- **FR-018**: Collection items (Projects, Skill Groups, Experience & Education, Services, Process Steps, Testimonials, FAQ Entries) MUST support draft and published states:
  - Drafts MAY be saved with incomplete translations or optional fields left blank and MUST NOT appear on any public page.
  - Publishing any item MUST validate that all required English and Arabic fields are non-empty (for Case Studies: title, category, core TL;DR facts, summary, context/problem, role with AI disclosure, and outcome text; any populated optional section—such as metrics, key decisions, hard part, learnings, or visual captions—must also include both English and Arabic) and that any provided links/URLs are valid, blocking publication and naming any missing locale or invalid field on failure.
- **FR-019**: Publishing, updating, or unpublishing any portfolio record MUST refresh the affected public pages automatically within 1 minute.
- **FR-020**: A repeatable initial setup process MUST populate baseline bilingual structural records on a fresh environment (keeping any unverified sample project templates as unpublished drafts) and MUST NOT overwrite existing records or Adham's edits when run again.

**Honesty, Bilingual Parity, Accessibility, Performance & Cost**

- **FR-021**: The system MUST never display fabricated testimonials, metrics, or clients: the testimonials section MUST stay completely hidden unless at least two real published testimonials exist, and optional unprovided fields (such as missing CV files or optional project links) MUST hide cleanly without empty placeholders. When an entire collection has zero published items, the Home page MUST omit that band cleanly, while its dedicated page (Work, Services, FAQ, or Resume) MUST display an honest bilingual message with direct links to Adham's GitHub and active contact channels.
- **FR-022**: Every visitor-facing label, page title, metadata description, alternate-language link, heading, error/empty state, and published record MUST have full English and Egyptian Arabic parity, with full right-to-left layout on Arabic pages and non-mirrored project screenshots, photos, and illustrations.
- **FR-023**: Mixed-direction text (such as English technical terms, metrics, and code snippets inside Arabic pages) MUST render cleanly in readable order.
- **FR-024**: All new pages and interactive controls (filters, navigation, expandable/grouped sections, print/download links) MUST meet WCAG 2.2 AA accessibility standards in both English and Arabic and in both Daylight and Lamp-on appearances, with keyboard navigability, visible focus, and proper heading hierarchy.
- **FR-025**: Visual assets (project screenshots, diagrams, real photo) and CV PDF documents MUST accept both site-hosted relative paths (starting with `/`) and verified `https://` links at $0 cost (no paid object storage); the dashboard MUST reject malformed or non-HTTPS external links and MUST require bilingual alternative text (alt text) for every image before publishing.
- **FR-026**: All new public pages MUST meet the mobile performance budgets (main content visible in ≤ 2.5 s, input response ≤ 200 ms, minimal layout shift CLS ≤ 0.1 at p75), inherit the Feature 001 non-indexed preview behavior until launch approval, and keep total running cost at $0 per month (excluding the domain).

### Key Entities *(include if feature involves data)*

- **Project / Case Study**: A portfolio work item identified by a shared slug across languages, with category (client, product, open-source), featured flag, display order, publish status, NDA/anonymized flag, linked skills, required bilingual core fields on publish (title, summary, TL;DR facts for client or anonymized label, year, duration, role, team size, context/problem, role including AI-assistance disclosure, and outcome text), and optional bilingual fields hidden cleanly when empty (live and repository links, 1–3 outcome metrics, key decisions, hard challenge/snippet, learnings, and annotated visual references).
- **Skill Group**: A bilingual category of capabilities (e.g., Frontend, Backend, Tooling) with display order, publish status, and a list of individual skills linked to relevant published projects (without percentage scores).
- **Experience & Education Entry**: A bilingual timeline entry marked as work experience or education, with organization name, role or degree, timeframe (start/end or present), location, concise highlights, display order, and publish status.
- **Service Offer**: A bilingual freelance/consulting offering with title, ideal fit summary, deliverables list, optional bilingual "starting at" price label (both locales required when set, hidden when blank), estimated timeline, display order, and publish status.
- **Process Step**: A numbered bilingual step explaining how Adham collaborates from discovery to delivery, with title, concise description, order, and publish status.
- **Testimonial**: A bilingual real endorsement containing author name, role, organization/context, quote, verified outcome highlight, optional link to a related project, display order, and publish status (rendered publicly only when at least two are published).
- **FAQ Entry**: A bilingual question and answer pair assigned to a topic/category (such as hiring, freelance process, pricing, technical, or general), optional flag to feature on Services, optional alternative question phrasings/aliases for future search, display order, and publish status.
- **About & Resume Profile**: The single site-wide bilingual record holding Adham's hero positioning headline, primary hiring/client CTA labels, story/bio, optional real photo reference, working values, spoken languages, resume summary, and optional English and Arabic CV document links.
- **Privacy Policy**: The single site-wide bilingual record holding the last-updated date and structured privacy disclosures for visitor preferences, future contact submissions, and analytics.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of visitor-facing interface text and published portfolio records exist in both English and Arabic (automated parity checks report zero missing translations).
- **SC-002**: A hiring manager or prospective client can locate a featured case study's TL;DR card, Adham's role, and outcome metrics within 60 seconds and reach a contact action in at most 2 clicks from any page.
- **SC-003**: Adham can create, translate, and publish a new case study, skill group, service, or FAQ item from the dashboard and observe it live on both English and Arabic public pages within 1 minute, requiring zero code edits and zero new artwork.
- **SC-004**: 100% of language switches across Home, Work (including filtered views), Case Study detail pages, About, Services, Resume, FAQ, and Privacy keep the visitor on the equivalent page in the other language.
- **SC-005**: 0 unpublished drafts can be accessed on public addresses (100% return a localized not-found response), and testimonials stay hidden when fewer than 2 real published entries exist.
- **SC-006**: Automated accessibility audits report 0 serious or critical issues across all new public pages in both English and Arabic and in both Daylight and Lamp-on appearances.
- **SC-007**: At p75 on a mid-range mobile connection, all new public pages render primary text content within 2.5 s, respond to interactions within 200 ms, and maintain layout stability (CLS ≤ 0.1).
- **SC-008**: All new public pages render cleanly without horizontal overflow, clipping, or overlapping elements across viewport widths from 320 px to 1920 px in both English (LTR) and Arabic (RTL), and remain fully readable with scripts disabled.
- **SC-009**: Monthly running cost for everything delivered by this feature remains $0 (excluding the domain).

## Assumptions

- Feature 002 builds directly on Feature 001's bilingual routing (`/en`, `/ar`), Daylight / Lamp-on appearance system, Site Settings (contact channels, social links, availability status, active season), owner-only two-factor dashboard, and preview non-indexing setup.
- Public pages delivered in Feature 002 use clean, semantic, accessible styling aligned with the Daylight / Lamp-on color palette; the illustrated studio hero, generic room section props, and seasonal visual layers will be layered on in Feature 003 without altering the underlying content model.
- Contact form submission, message storage, and notification emails belong to Feature 004; calls to action in Feature 002 route visitors to the contact band and active channels (WhatsApp, email, and social links configured in Site Settings).
- Interactive mascot animation, scripted tour lines, audio/voice recordings, interactive "Ask me" search, and analytics/launch SEO tuning belong to Features 005 through 009; Feature 002 provides the structured FAQ entries (including optional search aliases) that Feature 008 will index later.
- Blog posts, `/now`, `/uses`, guestbook, and calendar booking integrations are deferred beyond MVP.
- Each Case Study uses a single language-neutral URL slug shared between English and Arabic so language switching always resolves directly to the matching project without drift.
- Media assets (project screenshots, diagrams, real photo) and downloadable English/Arabic CV PDFs may use either site-hosted relative paths (starting with `/`) or verified `https://` links at zero cost rather than a paid object store; every published image requires bilingual alt text.
- Real personal media, verified case studies, testimonials, and CV PDFs will be populated by Adham in the dashboard as he prepares them; the site enforces draft isolation and honest conditional rendering so no unverified placeholder ever appears publicly.

## Amendments

- **2026-12-25, FR-003:** below the `lg` breakpoint the menu needed JavaScript. The header now carries the same five links in a plain menu for visitors without it.
- **2026-12-25, FR-007:** publishing a case study with a single key decision is refused (none, or two to four). Linked skills stay optional: a study without them hides the row.
- **2026-12-25, FR-024:** the featured-work carousel is gone, and its keyboard and RTL arrow rules with it. Featured projects are large prints in the page flow.
