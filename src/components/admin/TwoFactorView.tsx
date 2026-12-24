'use client'
/**
 * The 2FA admin view (US3 batch C), registered as a custom Payload admin view at
 * /admin/two-factor (payload.config.ts admin.components.views.twoFactor). One screen,
 * three states driven by GET /api/users/2fa/status:
 *
 * 1. not enabled  → enrolment: QR (uqr renders the otpauth:// URI locally, nothing
 *                   leaves the machine) + manual key + confirm → backup codes ONCE.
 * 2. not verified → the login second step: TOTP code, or a backup code (T056).
 * 3. verified     → straight back to /admin (or the re-enrolment prompt when the
 *                   session was opened with a backup code).
 *
 * Everything is bilingual EN/AR through the dictionary in two-factor-i18n.ts. The
 * form is accessible: real labels, inputmode=numeric + autocomplete=one-time-code,
 * errors in an aria-live region, ≥44px targets.
 */
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { renderSVG } from 'uqr'
import { useTranslation } from '@payloadcms/ui'

import { twoFactorLang, twoFactorStrings, type TwoFactorLang } from './two-factor-i18n'

type StatusResponse = {
  loggedIn: boolean
  enabled: boolean
  verified: boolean
  mustReEnrol: boolean
}

type Phase =
  | { kind: 'loading' }
  | { kind: 'loggedOut' }
  | { kind: 'verify'; mode: 'totp' | 'backup' }
  | { kind: 'reEnrol' }
  | { kind: 'setup'; secret: string; otpauthUrl: string }
  | { kind: 'codes'; codes: string[] }
  | { kind: 'done' }

/**
 * One fetch against the 2FA endpoints; the server errors carry a bilingual
 * `{ message: { en, ar } }`, and the language in use picks its half.
 */
async function callEndpoint(
  url: string,
  lang: TwoFactorLang,
  body?: unknown,
): Promise<{
  ok: boolean
  status: number
  data: Record<string, unknown>
  message: string | null
}> {
  try {
    const response = await fetch(url, {
      method: body === undefined ? 'GET' : 'POST',
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' } }),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      credentials: 'same-origin',
    })
    let data: Record<string, unknown> = {}
    try {
      data = (await response.json()) as Record<string, unknown>
    } catch {
      // Non-JSON body — data stays empty, the status still decides.
    }
    const bilingual = data.message as { en?: string; ar?: string } | undefined
    const message =
      bilingual && typeof bilingual[lang] === 'string' ? bilingual[lang]! : null
    return { ok: response.ok, status: response.status, data, message }
  } catch {
    return {
      ok: false,
      status: 0,
      data: {},
      message: twoFactorStrings[lang].errorGeneric,
    }
  }
}

/* Self-contained styles (the admin panel ships its own CSS, not the site's Tailwind). */
const styles = {
  page: {
    display: 'flex',
    justifyContent: 'center',
    padding: '32px 16px',
  } as const,
  card: {
    width: '100%',
    maxWidth: 480,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  } as const,
  title: { margin: 0, fontSize: 24, fontWeight: 700 } as const,
  body: { margin: 0, fontSize: 15, lineHeight: 1.6 } as const,
  input: {
    minHeight: 44,
    padding: '8px 12px',
    fontSize: 18,
    letterSpacing: '0.12em',
    fontFamily: 'ui-monospace, monospace',
    borderRadius: 8,
    border: '1px solid #cfcbc2',
    background: '#fff',
    color: '#1f1a15',
    width: '100%',
    boxSizing: 'border-box',
  } as const,
  button: {
    minHeight: 44,
    padding: '8px 20px',
    fontSize: 16,
    fontWeight: 600,
    borderRadius: 8,
    border: '1px solid #8a5a2b',
    background: '#8a5a2b',
    color: '#fffdfa',
    cursor: 'pointer',
    width: '100%',
  } as const,
  linkButton: {
    minHeight: 44,
    padding: '8px 12px',
    fontSize: 15,
    background: 'none',
    border: 'none',
    color: '#8a5a2b',
    cursor: 'pointer',
    textDecoration: 'underline',
    textAlign: 'start',
    width: '100%',
  } as const,
  error: { margin: 0, color: '#a3352b', fontSize: 15, minHeight: 20 } as const,
  secret: {
    padding: 12,
    background: '#f4f1ea',
    borderRadius: 8,
    fontFamily: 'ui-monospace, monospace',
    fontSize: 16,
    wordBreak: 'break-all' as const,
    margin: 0,
  },
  codes: {
    margin: 0,
    paddingInlineStart: 20,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    fontFamily: 'ui-monospace, monospace',
    fontSize: 18,
    letterSpacing: '0.15em',
  } as const,
  qr: { background: '#fff', borderRadius: 8, padding: 8, width: 'fit-content' } as const,
}

export const TwoFactorView = () => {
  const router = useRouter()
  const { i18n } = useTranslation()
  const lang = twoFactorLang(i18n?.language)
  const t = twoFactorStrings[lang]

  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const codeInputRef = useRef<HTMLInputElement>(null)
  /** The status check must run once, not per re-render (React dev double-invocation). */
  const startedRef = useRef(false)

  useEffect(() => {
    if (startedRef.current) {
      return
    }
    startedRef.current = true
    void (async () => {
      const { ok, data } = await callEndpoint('/api/users/2fa/status', lang)
      if (!ok) {
        // Without a status there is nothing to drive the UI — treat as logged out.
        setPhase({ kind: 'loggedOut' })
        return
      }
      const status = data as StatusResponse
      if (!status.loggedIn) {
        setPhase({ kind: 'loggedOut' })
        return
      }
      if (status.verified) {
        setPhase({ kind: 'done' })
        router.replace('/admin')
        return
      }
      if (status.enabled) {
        setPhase({ kind: 'verify', mode: 'totp' })
        return
      }
      // Not enabled yet: start the enrolment right away (its secret is pending and
      // only ever enabled by a confirm, so an abandoned enrolment is harmless).
      const enrolment = await callEndpoint('/api/users/2fa/enrol', lang, {})
      if (enrolment.ok) {
        setPhase({
          kind: 'setup',
          secret: String(enrolment.data.secret ?? ''),
          otpauthUrl: String(enrolment.data.otpauthUrl ?? ''),
        })
      } else {
        setError(enrolment.message ?? t.errorGeneric)
      }
    })()
    // The check is intentionally once-per-mount; `t`/`lang` only shape error text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Bumped after a wrong code: refocus once the input is enabled again.
  const [refocusCode, setRefocusCode] = useState(0)
  useEffect(() => {
    if (busy) return
    if (phase.kind === 'verify' || phase.kind === 'setup') {
      codeInputRef.current?.focus()
    }
  }, [phase, refocusCode, busy])

  const startEnrolment = async () => {
    setBusy(true)
    setError(null)
    const { ok, data, message } = await callEndpoint('/api/users/2fa/enrol', lang, {})
    setBusy(false)
    if (!ok) {
      setError(message ?? t.errorGeneric)
      return
    }
    setCode('')
    setPhase({
      kind: 'setup',
      secret: String(data.secret ?? ''),
      otpauthUrl: String(data.otpauthUrl ?? ''),
    })
  }

  const submitCode = async (endpoint: string) => {
    if (!code.trim() || busy) {
      return
    }
    setBusy(true)
    setError(null)
    const { ok, data, message } = await callEndpoint(endpoint, lang, { code })
    setBusy(false)
    if (!ok) {
      setError(message ?? t.errorWrongCode)
      setCode('')
      // The input is still disabled until this render commits; focus it after.
      setRefocusCode((n) => n + 1)
      return
    }
    if (endpoint === '/api/users/2fa/confirm') {
      const codes = Array.isArray(data.backupCodes) ? (data.backupCodes as string[]) : []
      setPhase({ kind: 'codes', codes })
      return
    }
    if (endpoint === '/api/users/2fa/backup') {
      // The backup login verifies the session but flags it for re-enrolment (T056).
      setPhase({ kind: 'reEnrol' })
      return
    }
    setPhase({ kind: 'done' })
    router.replace('/admin')
  }

  const errorRegion = (
    <p style={styles.error} aria-live="polite">
      {error ?? ''}
    </p>
  )

  return (
    <div style={styles.page} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div style={styles.card}>
        {phase.kind === 'loading' &&
          (error ? (
            // The first enrolment request failed: show why, and a way to retry,
            // instead of "checking…" forever.
            <>
              {errorRegion}
              <button
                type="button"
                style={styles.button}
                disabled={busy}
                onClick={() => void startEnrolment()}
              >
                {t.reEnrolButton}
              </button>
            </>
          ) : (
            <p style={styles.body} aria-busy="true">
              {t.loading}
            </p>
          ))}

        {phase.kind === 'loggedOut' && (
          <>
            <h1 style={styles.title}>{t.loggedOutTitle}</h1>
            <p style={styles.body}>{t.loggedOutBody}</p>
            <Link href="/admin/login" style={{ ...styles.linkButton, display: 'block' }}>
              {t.goToLogin}
            </Link>
          </>
        )}

        {phase.kind === 'reEnrol' && (
          <>
            <h1 style={styles.title}>{t.mustReEnrolTitle}</h1>
            <p style={styles.body}>{t.mustReEnrolBody}</p>
            <button
              type="button"
              style={styles.button}
              disabled={busy}
              onClick={() => void startEnrolment()}
            >
              {t.reEnrolButton}
            </button>
            <Link href="/admin" style={{ ...styles.linkButton, display: 'block' }}>
              {t.reEnrolSkip}
            </Link>
            {errorRegion}
          </>
        )}

        {phase.kind === 'setup' && (
          <>
            <h1 style={styles.title}>{t.setUpTitle}</h1>
            <p style={styles.body}>{t.setUpIntro}</p>
            <div style={styles.qr}>
              {/* uqr renders this SVG locally from the otpauth:// URI — nothing is sent anywhere. */}
              <div
                style={{ width: 200, height: 200 }}
                dangerouslySetInnerHTML={{ __html: renderSVG(phase.otpauthUrl, { pixelSize: 6 }) }}
              />
            </div>
            <p style={styles.body}>{t.setUpManualKey}</p>
            <p style={styles.secret}>{phase.secret}</p>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void submitCode('/api/users/2fa/confirm')
              }}
            >
              <label htmlFor="two-factor-code" style={{ ...styles.body, display: 'block', marginBottom: 8 }}>
                {t.setUpCodeLabel}
              </label>
              <input
                id="two-factor-code"
                ref={codeInputRef}
                style={styles.input}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder={t.codePlaceholder}
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                disabled={busy}
              />
              <div style={{ height: 16 }} />
              <button type="submit" style={styles.button} disabled={busy}>
                {t.setUpConfirmButton}
              </button>
            </form>
            {errorRegion}
          </>
        )}

        {phase.kind === 'codes' && (
          <>
            <h1 style={styles.title}>{t.backupCodesTitle}</h1>
            <p style={styles.body}>{t.backupCodesIntro}</p>
            <ol style={styles.codes}>
              {phase.codes.map((backupCode) => (
                <li key={backupCode}>{backupCode}</li>
              ))}
            </ol>
            <button
              type="button"
              style={styles.button}
              onClick={() => {
                setPhase({ kind: 'done' })
                router.replace('/admin')
              }}
            >
              {t.backupCodesSavedButton}
            </button>
          </>
        )}

        {phase.kind === 'verify' && (
          <>
            <h1 style={styles.title}>{t.verifyTitle}</h1>
            <p style={styles.body}>{t.verifyIntro}</p>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void submitCode(
                  phase.mode === 'totp' ? '/api/users/2fa/verify' : '/api/users/2fa/backup',
                )
              }}
            >
              <label htmlFor="two-factor-verify" style={{ ...styles.body, display: 'block', marginBottom: 8 }}>
                {phase.mode === 'totp' ? t.codeLabel : t.backupCodeLabel}
              </label>
              <input
                id="two-factor-verify"
                ref={codeInputRef}
                style={styles.input}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode={phase.mode === 'totp' ? 'numeric' : 'text'}
                autoComplete={phase.mode === 'totp' ? 'one-time-code' : 'off'}
                placeholder={
                  phase.mode === 'totp' ? t.codePlaceholder : t.backupCodePlaceholder
                }
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                disabled={busy}
              />
              <div style={{ height: 16 }} />
              <button type="submit" style={styles.button} disabled={busy}>
                {phase.mode === 'totp' ? t.verifyButton : t.backupVerifyButton}
              </button>
            </form>
            <button
              type="button"
              style={styles.linkButton}
              onClick={() => {
                setCode('')
                setError(null)
                setPhase({ kind: 'verify', mode: phase.mode === 'totp' ? 'backup' : 'totp' })
              }}
            >
              {phase.mode === 'totp' ? t.useBackupInstead : t.useAppCodeInstead}
            </button>
            {errorRegion}
          </>
        )}

        {phase.kind === 'done' && (
          <p style={styles.body} aria-busy="true">
            {t.loading}
          </p>
        )}
      </div>
    </div>
  )
}
