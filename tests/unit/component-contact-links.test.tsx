// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ContactLinks from '@/components/ContactLinks'

import { cleanup, messages, renderServer } from './helpers/render-intl'

vi.mock('next-intl/server', async () => (await import('./helpers/render-intl')).nextIntlServerMock())

afterEach(cleanup)

const contact = {
  email: 'a@b.co',
  phone: '+201000000000',
  whatsappUrl: 'https://wa.me/201000000000',
  responseTimePromise: '',
}
const social = {
  linkedin: 'https://linkedin.com/in/x',
  github: 'https://github.com/x',
  facebook: 'https://facebook.com/x',
  instagram: 'https://instagram.com/x',
}

describe('ContactLinks', () => {
  it('renders every channel in order with safe external links', async () => {
    await renderServer(<ContactLinks contact={contact} social={social} />)
    const list = screen.getByRole('list', { name: messages.en.contact.listLabel })
    const links = within(list).getAllByRole('link')
    expect(links.map((a) => a.getAttribute('data-channel'))).toEqual([
      'email', 'phone', 'whatsapp', 'linkedin', 'github', 'facebook', 'instagram',
    ])
    expect(links[0]!.getAttribute('href')).toBe('mailto:a@b.co')
    expect(links[0]!.getAttribute('target')).toBeNull()
    expect(links[1]!.getAttribute('href')).toBe('tel:+201000000000')
    expect(links[1]!.querySelector('bdi[dir="ltr"]')?.textContent).toBe('+201000000000')
    for (const link of links.slice(2)) {
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })

  it('names icon-only tiles in Arabic', async () => {
    await renderServer(<ContactLinks contact={contact} social={social} iconOnly />, { locale: 'ar' })
    const t = messages.ar.contact
    expect(screen.getByRole('link', { name: `${t.phone} ${contact.phone}` })).toBeTruthy()
    expect(screen.getByRole('link', { name: t.linkedin }).getAttribute('title')).toBe(t.linkedin)
  })

  it('omits unconfigured channels', async () => {
    await renderServer(
      <ContactLinks contact={{ email: '', phone: '', whatsappUrl: '', responseTimePromise: '' }} social={{}} />,
    )
    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })
  it('skips excluded channels and renders no empty list', async () => {
    const { container } = await renderServer(
      <ContactLinks contact={contact} social={social} exclude={['email', 'whatsapp']} />,
    )
    const channels = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('data-channel'))
    expect(channels).toEqual(['phone', 'linkedin', 'github', 'facebook', 'instagram'])
    cleanup()
    const empty = await renderServer(
      <ContactLinks contact={{ ...contact, phone: '' }} social={{}} exclude={['email', 'whatsapp']} />,
    )
    expect(empty.container.querySelector('ul')).toBeNull()
  })
})
