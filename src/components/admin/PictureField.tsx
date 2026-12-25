'use client'

import { FieldLabel, TextInput, useField, useTranslation } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import { useId, useState, type ChangeEvent } from 'react'

/** The largest side a project picture is ever shown at, on a sharp screen. */
const MAX_WIDTH = 1800

const TEXT = {
  en: {
    choose: 'Upload a picture',
    working: 'Uploading…',
    hint: 'Any photo or screenshot. It is resized for the web by itself. You can also paste an address.',
    failed: 'The picture could not be uploaded. Try again.',
    unreadable: 'This file could not be read as a picture.',
  },
  ar: {
    choose: 'ارفع صورة',
    working: 'بترفع…',
    hint: 'أي صورة أو لقطة شاشة، وهتتظبط للويب لوحدها. وممكن تحط عنوان صورة بدل الرفع.',
    failed: 'الصورة ما اترفعتش. جرّب تاني.',
    unreadable: 'الملف ده ما اتقراش كصورة.',
  },
}

/** Resizes and re-encodes in the browser, so nothing heavy runs on the server. */
export async function toWebp(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, MAX_WIDTH / image.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode'))), 'image/webp', 0.86),
  )
}

/**
 * The `visuals.src` field of a project (specs/011-work-orbit US2): the plain
 * address field, with an upload button and a preview in front of it.
 */
export const PictureField: TextFieldClientComponent = ({ field, path: givenPath, readOnly }) => {
  const { path, value, setValue, showError, errorMessage } = useField<string>({ potentiallyStalePath: givenPath })
  const { i18n } = useTranslation()
  const text = i18n.language === 'ar' ? TEXT.ar : TEXT.en
  const inputId = useId()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setProblem('')
    try {
      const picture = await toWebp(file).catch(() => null)
      if (!picture) {
        setProblem(text.unreadable)
        return
      }
      const response = await fetch('/api/projects/picture', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'image/webp' },
        body: picture,
      })
      const answer = (await response.json().catch(() => null)) as {
        src?: string
        message?: { en: string; ar: string }
      } | null
      if (response.ok && answer?.src) setValue(answer.src)
      else setProblem(answer?.message?.[i18n.language === 'ar' ? 'ar' : 'en'] ?? text.failed)
    } catch {
      setProblem(text.failed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="field-type text">
      <FieldLabel htmlFor={inputId} label={field.label} required={field.required} />
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element -- dashboard preview of any address
        <img src={value} alt="" style={{ display: 'block', maxWidth: '18rem', width: '100%', marginBlock: '0.5rem', borderRadius: 4 }} />
      ) : null}
      {readOnly ? null : (
        <p style={{ marginBlock: '0.5rem' }}>
          <label className="btn btn--style-secondary btn--size-small" style={{ display: 'inline-block', cursor: 'pointer' }}>
            {busy ? text.working : text.choose}
            <input id={inputId} type="file" accept="image/*" disabled={busy} onChange={upload} style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} />
          </label>
        </p>
      )}
      <TextInput path={path} value={value ?? ''} readOnly={readOnly || busy} onChange={(event: ChangeEvent<HTMLInputElement>) => setValue(event.target.value)} />
      <p role="status" style={{ marginBlock: '0.35rem', opacity: 0.85 }}>
        {problem || (showError ? errorMessage : '') || text.hint}
      </p>
    </div>
  )
}
