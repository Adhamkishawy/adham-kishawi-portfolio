/**
 * `withPayload` puts its colour-scheme client hint on every path. The dashboard
 * uses it; the public site does not, and there `Critical-CH` costs a new visitor
 * the whole first request: the browser drops the answer and asks again with the
 * hint. This keeps those headers on /admin and takes them off everything else.
 */

type Header = { key: string; value: string }
type HeaderRule = { source: string; headers: Header[] }

const HINT = 'sec-ch-prefers-color-scheme'
const isHint = ({ value }: Header): boolean => value.toLowerCase() === HINT

export function keepColorHintOnDashboard<Rule extends HeaderRule>(rules: Rule[]): Rule[] {
  return rules.flatMap((rule) => {
    if (rule.source !== '/:path*' || !rule.headers.some(isHint)) return [rule]
    return [
      { ...rule, headers: rule.headers.filter((header) => !isHint(header)) },
      { ...rule, source: '/admin/:path*', headers: rule.headers.filter(isHint) },
    ].filter(({ headers }) => headers.length > 0)
  })
}
