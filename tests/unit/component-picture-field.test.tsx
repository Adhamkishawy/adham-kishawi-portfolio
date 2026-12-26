// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PictureField } from '@/components/admin/PictureField'

const form = vi.hoisted(() => ({ value: '', setValue: vi.fn(), language: 'ar' }))
vi.mock('@payloadcms/ui', () => ({
  FieldLabel: ({ htmlFor }: { htmlFor: string }) => <label htmlFor={htmlFor}>Picture</label>,
  TextInput: ({ value, onChange }: { value: string; onChange: (e: unknown) => void }) => (
    <input aria-label="address" value={value} onChange={onChange} />
  ),
  useField: () => ({ path: 'src', value: form.value, setValue: form.setValue, showError: false }),
  useTranslation: () => ({ i18n: { language: form.language } }),
}))

const Field = PictureField as unknown as (props: Record<string, unknown>) => React.JSX.Element
const show = (props = {}) => render(<Field field={{ label: 'Picture' }} path="src" {...props} />)
const choose = () =>
  fireEvent.change(document.querySelector('input[type="file"]')!, {
    target: { files: [new File(['x'], 'shot.png', { type: 'image/png' })] },
  })

beforeEach(() => {
  form.value = ''
  form.language = 'ar'
  form.setValue.mockReset()
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 3600, height: 1800, close: vi.fn() })))
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: vi.fn() })) as never
  HTMLCanvasElement.prototype.toBlob = function (done) {
    // The canvas is already at the web size when it is encoded.
    done(new Blob([`${this.width}x${this.height}`], { type: 'image/webp' }))
  }
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('PictureField', () => {
  it('resizes the picture in the browser, uploads it and keeps its address', async () => {
    const send = vi.fn(async (_url: string, init: { body: Blob }) => {
      expect(init.body.type).toBe('image/webp')
      return Response.json({ src: '/media/abc.webp' })
    })
    vi.stubGlobal('fetch', send)
    show()
    choose()
    await waitFor(() => expect(form.setValue).toHaveBeenCalledWith('/media/abc.webp'))
    expect(send).toHaveBeenCalledWith('/api/projects/picture', expect.anything())
  })

  it('says what went wrong in the dashboard language', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ message: { en: 'Too big', ar: 'كبيرة' } }, { status: 413 }))
    show()
    choose()
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('كبيرة'))
    cleanup()

    form.language = 'en'
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('offline')))
    show()
    choose()
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('could not be uploaded'))
    cleanup()

    vi.stubGlobal('createImageBitmap', async () => Promise.reject(new Error('not a picture')))
    show()
    choose()
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('could not be read'))
    expect(form.setValue).not.toHaveBeenCalled()
  })

  it('previews the picture, still takes a pasted address, and hides the button when read-only', () => {
    form.value = '/work/a.webp'
    const { container } = show()
    expect(container.querySelector('img')!.getAttribute('src')).toBe('/work/a.webp')
    fireEvent.change(screen.getByLabelText('address'), { target: { value: 'https://x.y/z.webp' } })
    expect(form.setValue).toHaveBeenCalledWith('https://x.y/z.webp')
    cleanup()
    show({ readOnly: true })
    expect(document.querySelector('input[type="file"]')).toBeNull()
  })
})
