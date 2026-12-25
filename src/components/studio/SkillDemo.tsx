'use client'

import { useId, useState, type ReactNode } from 'react'

import type { DemoId, ShelfProject } from '@/lib/bookcase'

import type { BookcaseTexts } from './bookcase-texts'

type DemoProps = { texts: BookcaseTexts; projects: ShelfProject[] }

/** A row of choices: real buttons with a pressed state. */
function Choices<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<{ value: T; label: string }>
  value: T | undefined
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="demo-choices">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** Next.js: the same page in both languages; turning the paper mirrors it. */
function PagesDemo({ texts: { demos } }: DemoProps) {
  const [lang, setLang] = useState<'en' | 'ar'>('en')
  const t = demos.pages
  return (
    <>
      <div className="demo-flip" data-side={lang}>
        {(['en', 'ar'] as const).map((side) => (
          <div key={side} className="demo-sheet" lang={side} dir={side === 'ar' ? 'rtl' : 'ltr'} aria-hidden={side !== lang}>
            <span className="demo-bar" />
            <strong>{side === 'ar' ? 'أهلًا، نورت' : 'Hello, welcome'}</strong>
            <span className="demo-line" />
            <span className="demo-line demo-line-short" />
            <span className="demo-pill">{side === 'ar' ? 'ابدأ' : 'Start'}</span>
          </div>
        ))}
      </div>
      <Choices
        label={t.title}
        value={lang}
        onChange={setLang}
        options={[
          { value: 'en', label: 'English' },
          { value: 'ar', label: 'العربية' },
        ]}
      />
    </>
  )
}

/** React: three cups; pouring one redraws that one only. */
function StateDemo({ texts: { demos } }: DemoProps) {
  const [cups, setCups] = useState([0, 0, 0])
  const t = demos.state
  return (
    <div className="demo-cups">
      {cups.map((count, i) => (
        <button
          key={i}
          type="button"
          onClick={() => setCups((all) => all.map((n, j) => (j === i ? n + 1 : n)))}
        >
          <span className="sr-only">{t.cup}</span>
          {/* The key replays the redraw mark on this cup alone. */}
          <span key={count} className="demo-count" data-drawn={count > 0 ? '' : undefined}>
            {count}
          </span>
        </button>
      ))}
    </div>
  )
}

/** TypeScript: what fits a number, and the red pencil for what doesn't. */
function TypesDemo({ texts: { demos } }: DemoProps) {
  const t = demos.types
  const values = [
    { value: '250', ok: true },
    { value: `"${t.free}"`, ok: false },
    { value: 'true', ok: false },
  ]
  const [picked, setPicked] = useState(0)
  const { value, ok } = values[picked]
  return (
    <>
      <div className="demo-code" dir="ltr">
        <span>price: number =</span> <span data-wrong={ok ? undefined : ''}>{value}</span>
      </div>
      <p className="demo-note" data-wrong={ok ? undefined : ''} role="status">
        {ok ? t.right : t.wrong}
      </p>
      <Choices
        label={t.title}
        value={picked}
        onChange={setPicked}
        options={values.map((entry, i) => ({ value: i, label: entry.value }))}
      />
    </>
  )
}

/** Tailwind: one layout, from a phone to a desk screen. */
function LayoutDemo({ texts: { demos } }: DemoProps) {
  const [width, setWidth] = useState(40)
  const id = useId()
  const t = demos.layout
  return (
    <>
      <div className="demo-screen" style={{ inlineSize: `${width}%` }}>
        <div className="demo-grid">
          <span />
          <span />
          <span />
        </div>
      </div>
      <label htmlFor={id} className="demo-range">
        {t.width}
        <input id={id} type="range" min={34} max={100} value={width} onChange={(event) => setWidth(Number(event.target.value))} />
      </label>
    </>
  )
}

/** Payload: write in the dashboard, read it on the site. */
function DashboardDemo({ texts: { demos } }: DemoProps) {
  const t = demos.dashboard
  const [title, setTitle] = useState(t.start)
  const id = useId()
  return (
    <>
      <label htmlFor={id} className="demo-field">
        {t.field}
        <input id={id} type="text" maxLength={28} value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <div className="demo-sheet demo-live">
        <span className="demo-bar" />
        <strong>{title || '…'}</strong>
        <span className="demo-line" />
        <span className="demo-line demo-line-short" />
      </div>
    </>
  )
}

/** Node.js: a letter goes in, a stamped answer comes back. */
function ServerDemo({ texts: { demos } }: DemoProps) {
  const [sent, setSent] = useState(0)
  const t = demos.server
  return (
    <>
      <div className="demo-post">
        <span className="demo-letter">{t.request}</span>
        {sent > 0 ? (
          <span key={sent} className="demo-letter demo-answer" role="status">
            <bdi dir="ltr">200 OK</bdi> {t.answer.replace('{n}', String(sent))}
          </span>
        ) : null}
      </div>
      <div className="demo-choices">
        <button type="button" onClick={() => setSent((n) => n + 1)}>
          {t.send}
        </button>
      </div>
    </>
  )
}

/** SQL: a question asked of his own projects. */
function QueryDemo({ texts: { demos }, projects }: DemoProps) {
  const t = demos.query
  const years = [...new Set(projects.map((project) => project.year).filter(Boolean))]
  const [year, setYear] = useState('')
  const rows = year ? projects.filter((project) => project.year === year) : projects
  return (
    <>
      <div className="demo-code" dir="ltr">
        SELECT title FROM projects{year ? ` WHERE year = ${year}` : ''}
      </div>
      <ul className="demo-rows" aria-live="polite">
        {rows.map((row) => (
          <li key={row.slug}>{row.title}</li>
        ))}
        {rows.length === 0 ? <li>{t.none}</li> : null}
      </ul>
      <Choices
        label={t.title}
        value={year}
        onChange={setYear}
        options={[{ value: '', label: t.all }, ...years.map((value) => ({ value, label: value }))]}
      />
    </>
  )
}

/** Cloudflare Workers: the visitor is answered from the nearest city. */
function EdgeDemo({ texts: { demos } }: DemoProps) {
  const t = demos.edge
  const cities = [
    { x: 50, y: 40 },
    { x: 58, y: 56 },
    { x: 84, y: 48 },
    { x: 24, y: 46 },
  ]
  const [at, setAt] = useState(1)
  return (
    <>
      <div className="demo-map" dir="ltr">
        {cities.map((city, i) => (
          <span key={i} data-near={i === at ? '' : undefined} style={{ insetInlineStart: `${city.x}%`, insetBlockStart: `${city.y}%` }} />
        ))}
      </div>
      <p className="demo-note" role="status">
        {t.answer.replace('{city}', t.cities[at])}
      </p>
      <Choices label={t.title} value={at} onChange={setAt} options={t.cities.map((label, value) => ({ value, label }))} />
    </>
  )
}

/** Git: every step of the page is kept, and any of them can come back. */
function HistoryDemo({ texts: { demos } }: DemoProps) {
  const t = demos.history
  const [step, setStep] = useState(2)
  return (
    <>
      <div className="demo-sheet demo-version" data-step={step}>
        <span className="demo-bar" />
        <strong>{t.page}</strong>
        <span className="demo-line" />
        <span className="demo-line demo-line-short" />
        <span className="demo-pill">{t.button}</span>
      </div>
      <Choices label={t.title} value={step} onChange={setStep} options={t.steps.map((label, value) => ({ value, label }))} />
    </>
  )
}

const DEMO_VIEWS: Record<DemoId, (props: DemoProps) => ReactNode> = {
  pages: PagesDemo,
  state: StateDemo,
  types: TypesDemo,
  layout: LayoutDemo,
  dashboard: DashboardDemo,
  server: ServerDemo,
  query: QueryDemo,
  edge: EdgeDemo,
  history: HistoryDemo,
}

/** The paper pop-up of a skill book: one small thing to try, and what it shows. */
export default function SkillDemo({ id, ...props }: { id: DemoId } & DemoProps) {
  const View = DEMO_VIEWS[id]
  const { title, body } = props.texts.demos[id]
  return (
    <div className="demo" data-demo={id}>
      <h3 className="demo-title">{title}</h3>
      <div className="demo-pop">
        <View {...props} />
      </div>
      <p className="demo-body">{body}</p>
    </div>
  )
}
