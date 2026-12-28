import { withPayload } from '@payloadcms/next/withPayload'
import { describe, expect, it } from 'vitest'

import { keepColorHintOnDashboard } from '@/lib/dashboard-headers'

const names = (headers: { key: string }[]) => headers.map(({ key }) => key)

describe('keepColorHintOnDashboard', () => {
  it("moves the hint off the public pages in Payload's real rules", async () => {
    const rules = keepColorHintOnDashboard(await withPayload({}).headers!())
    const everywhere = rules.filter(({ source }) => source === '/:path*').flatMap(({ headers }) => names(headers))
    expect(everywhere).toEqual(['X-Powered-By'])
    const admin = rules.find(({ source }) => source === '/admin/:path*')!
    expect(names(admin.headers)).toEqual(['Accept-CH', 'Vary', 'Critical-CH'])
  })

  it('leaves other rules as they are and drops an emptied one', () => {
    const hint = { key: 'Critical-CH', value: 'Sec-CH-Prefers-Color-Scheme' }
    const other = { source: '/media/:path*', headers: [{ key: 'Vary', value: 'Accept' }] }
    expect(keepColorHintOnDashboard([other, { source: '/:path*', headers: [hint] }])).toEqual([
      other,
      { source: '/admin/:path*', headers: [hint] },
    ])
  })
})
