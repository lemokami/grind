// Generates the Open Graph image and app icons into public/.
// Run with: npm run og   (re-run after changing copy, colours or the logo)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'

const root = fileURLToPath(new URL('..', import.meta.url))
const pub = (f) => `${root}public/${f}`
const font = (w) => readFileSync(`${root}node_modules/@fontsource/geist/files/geist-latin-${w}-normal.woff`)

const C = { canvas: '#eceef6', ink: '#0b0b0f', lime: '#e3f88a', brand: '#3a10d6', soft: '#ece8fd', zinc500: '#71717a', zinc300: '#d4d4d8', row: '#f5f6fb' }

// lucide "zap", the in-app logo mark
const ZAP = 'M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z'

/** The app icon as SVG. `pad` shrinks the mark for maskable icons. */
function iconSvg(size, { pad = 0.2, rounded = true } = {}) {
  const r = rounded ? size * 0.22 : 0
  const inner = size * (1 - pad * 2)
  const scale = inner / 24
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${r}" fill="${C.ink}"/><g transform="translate(${size * pad} ${size * pad}) scale(${scale})"><path d="${ZAP}" fill="${C.lime}" stroke="${C.lime}" stroke-width="1.5" stroke-linejoin="round"/></g></svg>`
}

const png = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng()

// ---------- icons ----------
writeFileSync(pub('favicon.svg'), iconSvg(32, { pad: 0.2 }))
writeFileSync(pub('favicon-32.png'), png(iconSvg(32), 32))
writeFileSync(pub('apple-touch-icon.png'), png(iconSvg(180, { pad: 0.2, rounded: false }), 180))
writeFileSync(pub('icon-192.png'), png(iconSvg(192), 192))
writeFileSync(pub('icon-512.png'), png(iconSvg(512), 512))
writeFileSync(pub('icon-maskable-512.png'), png(iconSvg(512, { pad: 0.3, rounded: false }), 512))

// ---------- Open Graph image (1200x630) ----------
const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((c) => c != null) } })
const text = (s, style) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: s } })
const pill = (s, bg, fg) => text(s, { background: bg, color: fg, borderRadius: 12, padding: '7px 14px', fontSize: 20, fontWeight: 500, whiteSpace: 'nowrap' })
const dots = (n, filled, on, off) => h('div', { gap: 7 }, Array.from({ length: n }, (_, i) => h('div', { width: 13, height: 13, borderRadius: 99, background: i < filled ? on : off })))
const logo = { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(iconSvg(64, { pad: 0.2 })).toString('base64')}`, width: 56, height: 56 } }
const row = (code, title, sub, tag, tagBg, tagFg) =>
  h(
    'div',
    { alignItems: 'center', gap: 18, background: C.row, borderRadius: 18, padding: '16px 20px' },
    text(code, { width: 52, fontSize: 21, fontWeight: 600 }),
    h('div', { flexDirection: 'column', flex: 1, minWidth: 0 }, text(title, { fontSize: 22, fontWeight: 500 }), text(sub, { fontSize: 16, color: C.zinc500 })),
    pill(tag, tagBg, tagFg),
  )

const og = h(
  'div',
  { width: 1200, height: 630, background: C.canvas, padding: 48, gap: 40, fontFamily: 'Geist', color: C.ink },
  // left: pitch
  h(
    'div',
    { flexDirection: 'column', width: 520, flexShrink: 0, justifyContent: 'space-between' },
    h('div', { alignItems: 'center', gap: 16 }, logo, text('Grind', { fontSize: 38, fontWeight: 600, letterSpacing: -1 })),
    h(
      'div',
      { flexDirection: 'column', gap: 22 },
      text('Interview prep that actually sticks.', { fontSize: 62, fontWeight: 600, lineHeight: 1.02, letterSpacing: -2.5 }),
      text('Spaced repetition for DSA, frontend, backend, AI coding, SQL and system design.', { fontSize: 26, color: '#52525b', lineHeight: 1.35 }),
      h('div', { gap: 10, flexWrap: 'wrap' }, pill('1,200+ questions', C.lime, C.ink), pill('Junior to Staff', C.soft, C.brand), pill('Free & open source', '#ffffff', C.ink)),
    ),
    text('grind.jess.win', { fontSize: 24, fontWeight: 500, color: C.zinc500 }),
  ),
  // right: mini dashboard
  h(
    'div',
    { width: 544, minWidth: 0, flexDirection: 'column', background: '#ffffff', borderRadius: 36, padding: 28, gap: 16, overflow: 'hidden' },
    h(
      'div',
      { gap: 14 },
      h(
        'div',
        { flexDirection: 'column', flex: 1, minWidth: 0, background: C.lime, border: `2px dashed ${C.ink}`, borderRadius: 20, padding: 20, gap: 14 },
        text('Time logged', { fontSize: 20, fontWeight: 500 }),
        text('3h 42m', { fontSize: 44, fontWeight: 600, letterSpacing: -1.5 }),
        dots(7, 5, C.ink, 'rgba(11,11,15,0.15)'),
      ),
      h(
        'div',
        { flexDirection: 'column', flex: 1, minWidth: 0, border: `2px dashed ${C.zinc300}`, borderRadius: 20, padding: 20, gap: 14 },
        text('Due today', { fontSize: 20, color: '#3f3f46' }),
        h('div', { alignItems: 'flex-end', gap: 10 }, text('5', { fontSize: 48, fontWeight: 600 }), text('2 done', { fontSize: 18, color: C.zinc500, paddingBottom: 8 })),
        dots(5, 2, C.brand, C.soft),
      ),
    ),
    row('DSA', 'Two Sum', 'LeetCode · Blind 75', 'Review', '#ecfdf5', '#047857'),
    row('FE', 'Todo List', 'GreatFrontEnd · GFE 75', 'New', C.soft, C.brand),
    row('HLD', 'Ticketmaster', 'Hello Interview', 'Next 5d', '#fffbeb', '#b45309'),
    row('BE', 'Redis', 'Hello Interview · Key technologies', 'New', C.soft, C.brand),
  ),
)

const svg = await satori(og, {
  width: 1200,
  height: 630,
  fonts: [400, 500, 600].map((w) => ({ name: 'Geist', data: font(w), weight: w, style: 'normal' })),
})
writeFileSync(pub('og.png'), png(svg, 1200))
console.log('wrote public/og.png and icons')
