# Feature Specification: Site Foundation

**Feature Branch**: `001-site-foundation`

**Created**: 2026-12-09

**Status**: Implemented; T080 (deploy steps on Adham's phone) and T082 (billing check a week after the deploy) wait for the deploy

**Input**: User description: "Feature 001, the foundation: a bilingual English/Arabic site shell, a content dashboard only Adham can log into, and editable site settings pre-filled with his contact and social links. Everything visitor-facing must come from the dashboard. The stack must stay zero-cost."

## Clarifications

### Session 2026-12-09

- Q: Which language should a first-time visitor whose browser prefers Arabic see? → A: Arabic. Visitors whose browser prefers Arabic get Arabic, everyone else gets English, and a visitor's own choice always wins.
- Q: Which language should the dashboard's own interface (menus, buttons, labels) use? → A: English and Arabic, switchable by the owner. The Arabic interface is right-to-left, and the choice is saved on his account.
- Q: Should dashboard login require two-step verification on top of the password? → A: Yes. Password plus a 6-digit code from a free authenticator app, with one-time backup codes for a lost phone.
- Q: Until the official launch, who can open the preview version? → A: Anyone who has the link, but search engines are told not to index it. Only the live site on the real domain is indexable.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visitor reads the site in their language (Priority: P1)

A visitor (a recruiter, a tech lead or a potential client) opens Adham's site. They see a basic home page in English by default (or in Arabic if their browser prefers Arabic): Adham's name, role, a short line about him, and his contact and social links. A clearly visible language switch moves them to the Arabic version of the **same page**. The Arabic version shows correct right-to-left layout and Egyptian-Arabic wording. If they come back later, they land in the language they chose last.

**Why this priority**: Every later feature (projects, mascot, tour, contact) is built on this shell. Without it, nothing can be shown to anyone.

**Independent Test**: Open the home page, switch language, reload, and share the link with someone else. The full flow works in both languages with no missing text.

**Acceptance Scenarios**:

1. **Given** a first-time visitor with no saved preference, **When** they open the site's root address, **Then** they see the Arabic home page if their browser prefers Arabic, otherwise the English home page.
2. **Given** a visitor on the English home page, **When** they use the language switch, **Then** they see the Arabic home page laid out right-to-left with every text element translated.
3. **Given** a visitor who chose Arabic earlier, **When** they return to the root address, **Then** they land on the Arabic version.
4. **Given** someone opens a link to a specific language version, **When** the page loads, **Then** it shows that language regardless of any saved preference.
5. **Given** any page in either language, **When** a visitor looks at the footer, **Then** they see working links for email, WhatsApp (with a pre-written message in the page's language), LinkedIn, GitHub, Facebook and Instagram.
6. **Given** a visitor opens an address that does not exist, **When** the page loads, **Then** they see a friendly "not found" page in the current language, with a way back home.

---

### User Story 2 - Adham edits site settings from the dashboard (Priority: P1)

Adham logs into a private dashboard and edits the site-wide settings: his name and role (both languages), contact details, social links, availability status, and the active season. After he saves, the public site reflects the changes without anyone touching code or redeploying.

**Why this priority**: The constitution requires nothing visitor-facing to be hardcoded. This story proves the content pipeline that every later feature depends on.

**Independent Test**: Log in, change the role text and the GitHub link, save, then open the public site. Both changes appear in both languages.

**Acceptance Scenarios**:

1. **Given** Adham is logged in, **When** he changes his role text in both languages and saves, **Then** the public home page shows the new role in each language within 1 minute.
2. **Given** Adham edits a bilingual field, **When** he tries to save with one language left empty, **Then** the dashboard blocks the save and points to the missing translation.
3. **Given** Adham clears an optional social link (for example Facebook), **When** he saves, **Then** that link disappears from the public site and no empty or broken link is left behind.
4. **Given** Adham sets the availability status (available / limited / not available) with a short note, **When** he saves, **Then** the status is stored and available to the public site. The visual badge is delivered in a later feature.
5. **Given** Adham sets the active season (default, winter, spring, summer, autumn), **When** he saves, **Then** the public site's pages carry the active season so later features can style themselves by it.

---

### User Story 3 - Only Adham can reach the dashboard (Priority: P1)

The dashboard sits at a private address and accepts exactly one owner account. Nobody can register. Login needs the password **and** a 6-digit code from an authenticator app on Adham's phone. Repeated wrong attempts are slowed down and then blocked. Adham can reset a forgotten password through his email, and can use a one-time backup code if he loses his phone.

**Why this priority**: The dashboard controls everything visitors see, so a break-in would let someone deface the site or impersonate Adham.

**Independent Test**: Try to register, try wrong passwords repeatedly, and request a password reset. Only the owner flow succeeds.

**Acceptance Scenarios**:

1. **Given** a visitor who is not logged in, **When** they open any dashboard address, **Then** they are sent to the login screen and see no content.
2. **Given** someone enters a wrong password 5 times in a row for the owner account, **When** they try again, **Then** login is locked for at least 15 minutes and the attempt is recorded.
3. **Given** the login screen, **When** anyone looks for a way to create an account, **Then** none exists.
4. **Given** Adham forgot his password, **When** he requests a reset, **Then** a single-use, time-limited reset link is sent to the owner email only. Resetting the password does not switch off two-step verification.
5. **Given** the correct password, **When** the 6-digit code is missing or wrong, **Then** access is refused, and wrong codes count toward the lockout.
6. **Given** Adham lost his phone, **When** he enters one unused backup code, **Then** he gets in, that code stops working, and he is prompted to set up a new authenticator.

---

### User Story 4 - The site starts already filled in (Priority: P2)

On the very first setup, the settings are pre-filled with the contact and social data Adham already provided: WhatsApp/phone +20 103 144 5949, email adhamkishawi@gmail.com, LinkedIn, GitHub (Adhamkishawy), Facebook and Instagram (adham_kishawi), with the active season set to winter. Adham doesn't have to type them in again.

**Why this priority**: It saves setup time and avoids a blank public site, but the system works without it.

**Independent Test**: Set up a fresh environment and open the public site and the dashboard without editing anything. All provided links are present and correct.

**Acceptance Scenarios**:

1. **Given** a brand-new environment with no settings, **When** the first setup runs, **Then** the settings contain exactly the provided values and the active season is winter.
2. **Given** settings already exist, **When** setup runs again, **Then** none of Adham's edits are overwritten.

---

### User Story 5 - Daylight and lamp-on appearances (Priority: P2)

The site has two appearances that feel like the same studio at two times of day:
- **Daylight**: a light room in cool window light.
- **Lamp-on**: a dark room lit by one warm lamp. It is a different lighting mood, not the daylight colours inverted.

On first visit the site follows the device's light or dark preference. A clearly visible switch in the header styled as a lamp pull-string lets visitors switch at any time. The choice is remembered.

When the appearance changes, the light changes gently, about half a second, as if a lamp was switched. Visitors who prefer reduced motion get an instant change. Every part of the site can notice the change at the moment it happens. This is what lets the character react later: in daylight he wears his sunglasses; when the lamp goes on he takes them off, clips them to his collar, holds a mug and is lit warmly from the lamp's side. Those reactions are delivered with the character in a later feature.

**Why this priority**: It is part of the site's identity and a hook the character reacts to. The site is still usable without it, so P2.

**Independent Test**:
1. Set the device to dark and open the site: it opens lamp-on with no flash.
2. Use the pull-string: the light shifts smoothly, the switch's label and pressed state update, and the choice survives a reload.
3. Repeat with reduced motion on: the change is instant.
4. Repeat in Arabic.

**Acceptance Scenarios**:

1. **Given** a device set to dark mode and no saved choice, **When** the site loads, **Then** it appears in lamp-on mode without first flashing daylight.
2. **Given** a visitor uses the switch, **When** they reload or navigate, **Then** the chosen appearance is kept.
3. **Given** a keyboard or screen-reader user, **When** they reach the switch, **Then** it is focusable, announces its current state and action in the page language (e.g. "Turn the lamp on" / "ولّع اللمبة"), and toggles with Enter/Space.
4. **Given** a visitor who prefers reduced motion, **When** they switch, **Then** the appearance changes instantly with no animated transition.
5. **Given** any page in either appearance and either language, **When** contrast is measured, **Then** all text and controls meet the required contrast.
6. **Given** the appearance changes, **When** other parts of the site (such as the future character) listen for it, **Then** they are notified at the moment of the change with the new appearance.

---

### Edge Cases

- A visitor's browser asks for a language other than English or Arabic: show English. If the browser lists Arabic anywhere above English in its preferences, show Arabic.
- A visitor turns off storage or cookies: the site still works and uses defaults, without errors.
- The dashboard or its data store is temporarily unavailable: public pages still render from the last published settings and never show raw errors or empty placeholders.
- A social or contact field holds an invalid value (a malformed URL, a phone without a country code): the dashboard rejects it with a clear message before saving.
- Very long names or role texts in Arabic or English: the layout wraps gracefully with no overlap or clipping at 320 px width.
- Mixed-direction text, such as an English brand name inside an Arabic sentence or a phone number in Arabic: it renders in the correct order.
- A free-tier limit of a hosting or email service is reached: public pages keep working. Password-reset email failure is reported to Adham on screen.

## Requirements *(mandatory)*

### Functional Requirements

**Public site & languages**

- **FR-001**: The system MUST serve every public page in English and Arabic, each at its own shareable address.
- **FR-002**: For first-time visitors at the root address, the system MUST choose Arabic when the browser's preferred language is Arabic, and English otherwise. It MUST remember a visitor's chosen language for later visits; a saved choice always overrides browser detection.
- **FR-003**: The language switch MUST keep the visitor on the equivalent page in the other language.
- **FR-004**: Arabic pages MUST be fully right-to-left (reading order, alignment, navigation order, icons that imply direction). Illustrations are never mirrored.
- **FR-005**: Every public page MUST declare its language and its alternate-language version so search engines can index both.
- **FR-006**: The system MUST provide a home page showing the owner's name, role and short intro, and a site-wide header (name, language switch, appearance toggle) and footer (contact + social links) drawn entirely from the settings.
- **FR-007**: The WhatsApp link MUST open a chat with a pre-written message in the current page language.
- **FR-008**: The system MUST provide a localized "not found" page.
- **FR-009**: Pages MUST stay fully usable without scripts for reading content and following links. Scripts add enhancements only.

**Dashboard & settings**

- **FR-010**: The system MUST provide a private dashboard where the owner can view and edit site settings: owner name, role and short intro (bilingual), email, phone/WhatsApp number, WhatsApp pre-written message (bilingual), LinkedIn, GitHub, Facebook and Instagram links, availability status with an optional bilingual note, and active season.
- **FR-010a**: The dashboard interface MUST be available in English and Arabic (right-to-left). The owner switches between them, the choice is saved on his account, and all custom labels, help texts and validation messages added for this project exist in both languages.
- **FR-011**: The dashboard MUST refuse to save a bilingual field unless both languages are filled.
- **FR-012**: The dashboard MUST validate links, email and phone formats before saving.
- **FR-013**: Saved settings MUST appear on the public site within 1 minute, with no code change or redeploy.
- **FR-014**: Optional links left empty MUST be omitted from the public site entirely.
- **FR-015**: The active season value MUST be exposed on every public page so later features can react to it. This feature applies no seasonal visuals.

**Access & security**

- **FR-016**: The dashboard MUST support exactly one owner account with no self-registration.
- **FR-016a**: Dashboard login MUST require two-step verification: password plus a time-based 6-digit code from a standard authenticator app. Setup MUST provide at least 8 single-use backup codes, shown once. Two-step verification cannot be turned off without being logged in with both steps.
- **FR-017**: The system MUST lock login for at least 15 minutes after 5 consecutive failed attempts (wrong password or wrong code), and record failed attempts.
- **FR-018**: The system MUST support password reset via a single-use link, valid for a limited time, sent only to the owner email.
- **FR-019**: Every dashboard page and data endpoint MUST reject unauthenticated access.
- **FR-020**: Secrets (passwords, keys) MUST never appear in the repository or in public pages.

**Setup & operations**

- **FR-021**: First-time setup MUST pre-fill settings from the provided seed data and never overwrite existing settings on later runs.
- **FR-022**: Public pages MUST keep rendering the last published settings if the dashboard or data store is unavailable.
- **FR-023**: Visitors MUST be able to choose between the daylight and lamp-on appearances through a visible, labelled header switch (pull-string style). The default follows the device preference, the choice persists, and the page shows no flash of the wrong appearance.
- **FR-023a**: The appearance change MUST animate as a gentle light shift of no more than 0.5 s, and MUST be instant for visitors who prefer reduced motion.
- **FR-023b**: Lamp-on MUST be a distinct lighting mood (dark room, warm lamp light), not inverted daylight colours. Both appearances MUST meet contrast requirements.
- **FR-023c**: The system MUST notify other parts of the site at the moment the appearance changes, with the new value, so the character and later visual features can react without reloading.
- **FR-024**: The running cost of everything delivered by this feature MUST be $0 per month (excluding the domain).
- **FR-025**: The work MUST be deployable to a preview address that anyone with the link can open but that search engines are instructed not to index. Going live on the public domain needs Adham's explicit approval, and only the live site is indexable (FR-005 applies to the live site).

### Key Entities *(include if feature involves data)*

- **Site Settings**: the single, site-wide record of owner identity (name, role, intro; bilingual), contact (email, phone/WhatsApp number, bilingual pre-written WhatsApp message), social links (LinkedIn, GitHub, Facebook, Instagram), availability (status + bilingual note), and active season (default / winter / spring / summer / autumn).
- **Owner Account**: the one dashboard user (email, credentials, two-step verification secret and remaining backup codes, preferred dashboard language, failed-attempt counter, lock state, reset token state).
- **Language Version**: English or Arabic. Determines text, reading direction and page address; every bilingual field has a value per language version.
- **Visitor Preferences**: language and appearance (daylight / lamp-on) choices remembered on the visitor's device. Nothing personal is stored server-side.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of visitor-facing text on foundation pages exists in both languages (automated parity check passes with zero missing entries).
- **SC-002**: A visitor can switch language in one action and stays on the equivalent page in 100% of tested pages.
- **SC-003**: Adham can change any setting (for example, update a social link) and see it live in under 2 minutes end to end, without help.
- **SC-004**: For 75% of visits on a mid-range phone over a typical 4G connection, main content is visible within 2.5 s, the page responds to input within 200 ms, and the layout does not visibly shift.
- **SC-005**: Automated accessibility checks report zero serious or critical issues on all foundation pages in both languages and both appearances.
- **SC-006**: 0 successful unauthorized dashboard accesses in security tests (unauthenticated access, self-registration attempt, brute-force lockout, password without code, reused backup code, reset-link reuse).
- **SC-007**: Monthly running cost for this feature is $0 (domain excluded).
- **SC-007a**: Searching the web for Adham's name returns 0 results from the preview address.
- **SC-008**: Layouts render without overlap or clipping from 320 px to 1920 px wide in both languages.

## Assumptions

- English is the default language for non-Arabic browsers; Arabic is Egyptian dialect for conversational text (mascot, tour), and plain, clear Arabic for labels.
- Language preference and appearance choice are stored on the visitor's device only, as strictly necessary preferences. No consent banner is needed for this feature (no analytics yet).
- The domain is bought separately. This feature deploys to a free, link-only, non-indexed preview address. Connecting the domain is a separate, approved step.
- Password-reset emails use the zero-cost email service chosen in `docs/rnd/00-decisions.md`. Contact-form emailing is out of scope (feature 004).
- Out of scope for this feature: projects/case studies, the studio hero and section props, seasonal visuals, contact form, mascot, tour, FAQ search, analytics, CV download. These come in later features. This feature only provides the settings fields and page structure they build on.
- Technology choices are already decided in `docs/rnd/00-decisions.md` and are applied in the plan, not in this spec. The highest-risk choice (the dashboard running on the chosen zero-cost host) is proven by a spike at the start of implementation (Constitution VIII).
- The seed values are the ones Adham provided on 2026-12-09 (`content/seed/site-settings.json`).
- The visual direction for both appearances is the approved "Daylight / Lamp-on" palette (`docs/design/theme-preview.html`, recorded in `docs/rnd/00-decisions.md`). The illustrated lamp artwork arrives with the studio hero (feature 003); this feature delivers the working switch with simple styling.
- The character's reactions to the appearance are specified with the character features (005–006); this feature only guarantees the change notification (FR-023c).

## Amendments

- **2026-12-25, FR-013:** the public cache keeps a page for one day instead of 60 seconds, to stay inside the free KV write quota. A save in the dashboard still reaches the site within a minute, because it revalidates the pages it touches. If that call fails, the failure is only logged and the page catches up at the next revalidation, within a day.
- **2026-12-25, FR-017:** the fifth wrong code now locks the account even when a correct password was typed in between. Before that, a correct password reset the counter (commit `83e4dd1`).
- **Known limit, SC-004:** the last lab run on the deployed preview missed the 200 ms blocking-time proxy on `/en`. The next measurement needs the deployed site (`lighthouse.yml`).
