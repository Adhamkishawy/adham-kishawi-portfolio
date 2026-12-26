/** How a site is made, one painting a stage. `tall`: its height on the wall, in body heights (globals.css, `.hung`). */
const WORKS = [
  { src: '/studio/comic/inset-sketch.webp', width: 1024, height: 1024 },
  { src: '/studio/comic/panel-desk.webp', width: 1248, height: 832 },
  { src: '/studio/comic/inset-keyboard.webp', width: 1024, height: 1024 },
  { src: '/studio/comic/panel-night.webp', width: 1248, height: 832 },
] as const

/** The four paintings in wooden frames, each with the museum's card beside it. */
export default function HungWorks({ lines }: { lines: readonly string[] }) {
  return (
    <ol className="hung">
      {WORKS.map((work, i) => (
        <li key={work.src} data-fit="">
          <span className="framed hung-frame">
            <span className="hung-pane" data-depth="">
              {/* eslint-disable-next-line @next/next/no-img-element -- painting, sized by CSS; the card says what it shows */}
              <img src={work.src} width={work.width} height={work.height} alt="" loading="lazy" decoding="async" />
            </span>
          </span>
          <p className="hung-card">{lines[i]}</p>
        </li>
      ))}
    </ol>
  )
}
