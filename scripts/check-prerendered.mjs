// After a build, before a deploy: every public page must be ready-made HTML, so
// the Worker hands it over instead of rendering it on each visit, and the contact
// form must carry its Turnstile key (it is baked in now, not read per visit).
import { existsSync, readFileSync } from 'node:fs'

const LOCALES = ['en', 'ar']
const PAGES = ['', '/work', '/about', '/services', '/resume', '/faq', '/contact', '/privacy']
const problems = []

for (const locale of LOCALES) {
  for (const page of PAGES) {
    if (!existsSync(`.next/server/app/${locale}${page}.html`)) {
      problems.push(`/${locale}${page} is not prerendered`)
    }
  }
  const contact = `.next/server/app/${locale}/contact.html`
  const key = process.env.TURNSTILE_SITE_KEY || readEnvFile('TURNSTILE_SITE_KEY')
  if (!key) problems.push('TURNSTILE_SITE_KEY is not set for this build')
  else if (existsSync(contact) && !readFileSync(contact, 'utf8').includes(key)) {
    problems.push(`/${locale}/contact was built without the Turnstile key`)
  }
}

function readEnvFile(name) {
  if (!existsSync('.env')) return ''
  return readFileSync('.env', 'utf8').match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1].trim() ?? ''
}

if (problems.length > 0) {
  console.error(`check-prerendered:\n- ${[...new Set(problems)].join('\n- ')}`)
  process.exit(1)
}
console.log(`check-prerendered: ${LOCALES.length * PAGES.length} pages are ready-made`)
