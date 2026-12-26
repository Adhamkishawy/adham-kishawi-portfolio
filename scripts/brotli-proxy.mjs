/**
 * Compresses what the local Worker serves, the way Cloudflare's edge does.
 * Lighthouse counts bytes on the wire, and `wrangler dev` sends text plain.
 * Used by .github/workflows/lighthouse.yml only.
 *
 *   node scripts/brotli-proxy.mjs <listen port> <target port>
 */
import http from 'node:http'
import zlib from 'node:zlib'

const [listen, target] = process.argv.slice(2).map(Number)
const TEXT = /text\/|javascript|json|svg|xml|x-component/

http
  .createServer((req, res) => {
    const upstream = http.request(
      {
        host: '127.0.0.1',
        port: target,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, 'accept-encoding': 'identity' },
      },
      (from) => {
        const headers = { ...from.headers }
        const packs =
          TEXT.test(String(headers['content-type'])) &&
          (headers['content-encoding'] ?? 'identity') === 'identity' &&
          /\bbr\b/.test(String(req.headers['accept-encoding']))
        if (!packs) {
          res.writeHead(from.statusCode ?? 502, headers)
          from.pipe(res)
          return
        }
        delete headers['content-length']
        headers['content-encoding'] = 'br'
        res.writeHead(from.statusCode ?? 502, headers)
        from
          .pipe(zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }))
          .pipe(res)
      },
    )
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502)
      res.end()
    })
    req.pipe(upstream)
  })
  .listen(listen, () => console.log(`compressing :${target} on :${listen}`))
