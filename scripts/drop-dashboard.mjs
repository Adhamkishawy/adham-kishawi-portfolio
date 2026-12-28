// Leaves the dashboard out of the program that runs on Cloudflare.
//
// The Worker never serves /admin or Payload's REST API (src/proxy.ts answers 404,
// the dashboard runs on Adham's machine), but their code was still packed into
// it, and a sleeping Worker has to load all of it before its first answer.
//
// It deletes source files, so it only runs on a build machine's own checkout.
import { existsSync, rmSync } from 'node:fs'

const DASHBOARD = 'src/app/(payload)'

if (process.env.GITHUB_ACTIONS !== 'true') {
  console.error('drop-dashboard: only for GitHub Actions; here it would delete your own dashboard files.')
  process.exit(1)
}
if (!existsSync(DASHBOARD)) {
  console.error(`drop-dashboard: ${DASHBOARD} is not there; was it moved?`)
  process.exit(1)
}
rmSync(DASHBOARD, { recursive: true })
// `next build` type-checks the tests too, and some of them open the dashboard's
// routes. The workflows check the whole project before this runs.
rmSync('tests', { recursive: true })
console.log(`drop-dashboard: left ${DASHBOARD} out of this build`)
