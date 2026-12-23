// The branch as plain characters: where every glyph sits and what colour it is.
// Nothing here knows about Claude Code, so it can be drawn and looked at alone.
//
// The look is the moody tree's (csakura's moody mode): form is carried by how
// dense a glyph is and by many close shades of one pink, with a bright rim along
// the top of each bunch of blossom and deep shade beneath it.

export type Cell = { ch: string; fg: string }
export type Grid = (Cell | null)[][]
export type Strand = { x: number; y: number; len: number; phase: number; speed: number }
export type Branch = {
  cols: number
  rows: number
  width: number // columns the branch and its petals may use, from the right
  height: number // rows of the branch itself
  art: Grid
  strands: Strand[]
  sources: [number, number][] // where petals let go
  stars: [number, number][]
}

type Rgb = readonly [number, number, number]
type Pt = readonly [number, number]

// Deep shade to rim light, the same eight steps as the moody tree.
const ROSE: readonly Rgb[] = [
  [74, 26, 56], [108, 36, 76], [148, 48, 100], [192, 70, 128],
  [226, 104, 158], [245, 146, 188], [253, 194, 219], [255, 238, 246],
]
const BARK: readonly Rgb[] = [[104, 62, 64], [150, 96, 82], [206, 146, 112]]

const hex = (c: Rgb) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const mix = (a: Rgb, b: Rgb, t: number): Rgb =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

// On the light skin the palest pinks would melt into the paper, so every colour
// is pulled down to a middle depth: same hue, same order from dark to light.
let isLight = false
const inked = new Map<string, string>()
export function setLight(on: boolean): boolean {
  const didChange = on !== isLight
  isLight = on
  return didChange
}
export function ink(color: string): string {
  if (!isLight) return color
  const known = inked.get(color)
  if (known) return known
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number]
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2
  const h = d === 0 ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4
  const s = d === 0 ? 0 : Math.min(0.78, d / (1 - Math.abs(2 * l - 1)))
  const at = (n: number, light: number) => { const k = (n + h * 2) % 12; return light - s * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }
  const lin = (v: number) => (v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  // Greens and golds look brighter than pinks of the same lightness, so step down until it reads.
  let depth = 0.22 + 0.42 * l
  while (depth > 0.1 && 0.2126 * lin(at(0, depth)) + 0.7152 * lin(at(8, depth)) + 0.0722 * lin(at(4, depth)) > 0.42) depth -= 0.02
  const out = '#' + [0, 8, 4].map(n => Math.round(at(n, depth) * 255).toString(16).padStart(2, '0')).join('')
  inked.set(color, out)
  return out
}

/** A pink between deep shade (0) and rim light (1), in 24 steps so that
 * neighbouring glyphs can share one run of text. */
export const pink = (l: number): string => {
  const v = (Math.round(clamp(l, 0, 1) * 23) / 23) * 7, i = Math.min(6, Math.floor(v))
  return ink(hex(mix(ROSE[i] as Rgb, ROSE[i + 1] as Rgb, v - i)))
}

/** The pink of the hanging and falling parts, which fade away as `l` drops: into
 * the dark on the dark skin, into the paper on the light one. */
const PAPER: Rgb = [250, 226, 235], DEEP: Rgb = [196, 48, 118]
const drift = (l: number): string => (isLight ? hex(mix(PAPER, DEEP, Math.round((0.12 + clamp(l, 0, 1) * 0.88) * 23) / 23)) : pink(l))

// A fixed pseudo-random number per spot, so the branch keeps its shape.
export const hash = (x: number, y: number, k = 0): number => {
  let h = (x * 374761393 + y * 668265263 + k * 2246822519) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const DENSITY = [':;+=;', '+=oc+*', 'oa&%ae', '&%8a&$', '8&$@%#'] as const
const glyph = (l: number, n: number): string => {
  const set = DENSITY[l < 0.2 ? 0 : l < 0.38 ? 1 : l < 0.56 ? 2 : l < 0.76 ? 3 : 4] as string
  return set[Math.floor(n * set.length)] as string
}

const bezier = (p: readonly Pt[], t: number): Pt => {
  const [a, b, c, d] = p as [Pt, Pt, Pt, Pt], u = 1 - t
  const at = (i: 0 | 1) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]
  return [at(0), at(1)]
}

/** Lay the branch out for a window. Heights inside are in half rows, so that a
 * step across and a step down are about the same length on screen. */
export function grow(cols: number, rows: number): Branch {
  const W = clamp(Math.round(cols * 0.36), 24, 58)
  const H = clamp(Math.round(rows * 0.3), 8, 15)
  const art: Grid = Array.from({ length: rows }, () => Array<Cell | null>(cols).fill(null))
  const X = (u: number) => cols - 1 - u * W
  const Y = (v: number) => v * H * 2
  const pt = (u: number, v: number): Pt => [X(u), Y(v)]
  const big = W / 58 // bunches shrink with the window

  // One limb coming in from the corner, arching over and dipping at its end.
  const main = [pt(-0.08, 0.34), pt(0.25, 0.1), pt(0.62, 0.2), pt(0.93, 0.58)]
  const twig = (from: number, bend: Pt, to: Pt) => [bezier(main, from), bend, bend, to]
  const twigs = [
    twig(0.22, pt(0.2, 0.46), pt(0.26, 0.66)),
    twig(0.46, pt(0.46, 0.44), pt(0.54, 0.62)),
    twig(0.36, pt(0.5, 0.06), pt(0.62, 0.08)),
    twig(0.74, pt(0.86, 0.26), pt(0.97, 0.26)),
    twig(0.08, pt(0.03, 0.55), pt(0.05, 0.78)),
  ]

  // Bunches of blossom: [x, y, half width, half height], back ones first. They
  // crowd together along the top of the limb and hang in smaller ones below it.
  const bunches: [number, number, number, number][] = []
  const bunch = (p: Pt, rx: number, ry: number) =>
    bunches.push([p[0], p[1], Math.max(3.4, rx * big), Math.max(2.6, ry * (0.45 + 0.55 * big))])
  bunch(pt(0.0, 0.05), 11, 6)
  bunch(pt(0.2, 0.04), 10, 5)
  bunch(pt(0.4, 0.05), 10, 4.6)
  bunch(bezier(twigs[2] as Pt[], 1), 9, 4.2)
  bunch(bezier(main, 0.6), 8, 3.8)
  bunch(bezier(twigs[3] as Pt[], 1), 6.5, 3.4)
  bunch(bezier(main, 0.78), 6.5, 3.4)
  bunch(pt(0.1, 0.26), 9, 4.4)
  bunch(pt(0.3, 0.27), 7.5, 3.4)
  bunch(bezier(twigs[4] as Pt[], 1), 8, 4.6)
  bunch(bezier(twigs[1] as Pt[], 1), 8, 4)
  bunch(bezier(twigs[0] as Pt[], 1), 7.5, 4.2)
  bunch(bezier(main, 1), 7, 4)
  // Small ones breaking up the outline.
  for (let i = 0, n = bunches.length; i < 20; i++) {
    const [x, y, rx, ry] = bunches[Math.floor(hash(i, 30) * n)] as (typeof bunches)[number]
    const a = hash(i, 31) * Math.PI * 2
    bunches.push([x + Math.cos(a) * rx * 1.02, y + Math.sin(a) * ry * 0.95, (2.2 + hash(i, 33) * 2.4) * Math.max(big, 0.7), 1.5 + hash(i, 34) * 1.3])
  }

  /** The bunch in front at a half-row spot, and how high up in it that is. */
  const at = (x: number, y: number): { i: number; up: number; depth: number } | null => {
    for (let i = bunches.length - 1; i >= 0; i--) {
      const [cx, cy, rx, ry] = bunches[i] as (typeof bunches)[number]
      const dx = (x - cx) / rx, dy = (y - cy) / ry, th = Math.atan2(dy, dx)
      const edge = 1 + 0.12 * Math.sin(th * 3 + i) + 0.09 * Math.sin(th * 5 + i * 2.3)
      const d = Math.hypot(dx, dy) / edge
      if (d < 1) return { i, up: -dy, depth: 1 - d }
    }
    return null
  }

  const put = (x: number, y: number, cell: Cell) => {
    const row = art[y]
    if (row && x >= 0 && x < cols) row[x] = cell
  }

  // Wood first; the blossom covers most of it and leaves the joints bare.
  const wood = (path: readonly Pt[], w0: number, w1: number) => {
    for (let i = 0; i <= 500; i++) {
      const t = i / 500, [x, y] = bezier(path, t), [x2, y2] = bezier(path, Math.min(1, t + 0.02))
      const w = w0 + (w1 - w0) * t, slope = (y2 - y) / Math.min(-0.01, x2 - x)
      for (let k = -w / 2; k <= w / 2; k += 0.5) {
        const cx = Math.round(x), cy = Math.floor((y + k) / 2)
        const n = hash(cx, cy, 40)
        const set = Math.abs(slope) < 0.28 ? '=~-=' : Math.abs(slope) > 1.6 ? '|lIt' : slope < 0 ? '/f/t' : '\\t\\l'
        const light = k < -w / 6 ? 2 : k < w / 5 ? 1 : 0
        put(cx, cy, { ch: set[Math.floor(n * 4)] as string, fg: ink(hex(BARK[w < 1.4 ? 1 : light] as Rgb)) })
      }
    }
  }
  for (const t of twigs) wood(t, 2.6 * big, 1)
  wood(main, 4.6 * (0.5 + 0.5 * big), 1.2)

  const sources: [number, number][] = []
  const x0 = Math.max(0, Math.floor(cols - W * 1.25))
  for (let y = 0; y < Math.min(rows, H + 5); y++)
    for (let x = x0; x < cols; x++) {
      const a = at(x, y * 2 + 0.5), b = at(x, y * 2 + 1.5), hit = a ?? b
      if (!hit) continue
      const n = hash(x, y, 6), m = hash(x, y, 7)
      const isWood = art[y]?.[x]
      if (isWood && hit.depth < 0.42 && hash(x >> 3, y >> 1, 9) < 0.62) continue // a joint shows through
      if (!isWood && hit.depth < 0.1 && n < 0.35) continue // ragged edge
      const above = at(x, y * 2 - 1), below = at(x, y * 2 + 3)
      let l = 0.55 + hit.up * 0.3 + (n - 0.5) * 0.26
      if (!above) l += 0.26
      else if (above.i < hit.i) l += 0.13 // the rim of a bunch in front
      if (!below) l -= 0.16
      if (m < 0.04) l += 0.28
      l = clamp(l, 0.12, 1)
      const ch = !a && b ? (n < 0.35 ? '.' : n < 0.7 ? 'o' : 'a')
        : a && !b ? (n < 0.5 ? "'" : '"')
        : glyph(l, m)
      put(x, y, { ch, fg: pink(l) })
      if (!below) sources.push([x, y])
    }

  // Strands hang from the undersides, a few columns apart.
  const strands: Strand[] = []
  for (let x = x0, next = x0; x < cols - 1; x++) {
    if (x < next) continue
    let y = Math.min(rows - 1, H + 5)
    while (y >= 0 && !art[y]?.[x]) y--
    if (y < 1) continue
    const r = hash(x, 1, 50)
    const len = Math.round(rows * 0.42 * (r < 0.4 ? 0.15 + r : 0.5 + hash(x, 2, 50) * 0.5))
    strands.push({ x, y, len, phase: hash(x, 3, 50) * 6.28, speed: 0.35 + hash(x, 4, 50) * 0.35 })
    next = x + 1 + Math.floor(hash(x, 5, 50) * 4)
  }

  const stars: [number, number][] = []
  for (let i = 0; i < 9; i++) {
    const x = Math.round(cols - 2 - W * 1.2 * hash(i, 3, 17)), y = Math.floor(hash(i, 4, 18) * (H + 3))
    if (!art[y]?.[x]) stars.push([x, y])
  }
  return { cols, rows, width: Math.ceil(W * 1.25), height: H, art, strands, sources, stars }
}

const TRAIL = ['&', '8', 'o', '+', ';', ':', "'"] as const

/** A row's brightness drops towards the floor, so nothing ends in a hard line. */
const fade = (y: number, floor: number) => clamp((floor - y) / 6, 0, 1)

export type Petal = { x: number; y: number; ch: string; l: number }

/** The moving parts over the still branch: strands, stars, then petals. */
export function paint(b: Branch, tick: number, petals: readonly Petal[], floor: number): Grid {
  const g: Grid = b.art.map(r => r.slice())
  const put = (x: number, y: number, cell: Cell) => {
    const row = g[y]
    if (row && y < floor && x >= 0 && x < b.cols && !row[x]) row[x] = cell
  }
  const beat = Math.floor(tick / 3) // the slow parts move every third tick
  for (const s of b.strands)
    for (let k = 1; k <= s.len; k++) {
      const t = k / s.len
      if (hash(s.x, k, 51) < 0.05 + t * t * 0.55) continue
      const sway = Math.round(Math.sin(beat * 0.16 + s.phase + k * 0.13) * t * 1.3)
      const run = (((k / 9 - tick * 0.09 * s.speed + s.phase) % 1) + 1) % 1
      const l = 0.6 - t * 0.44 + (run > 0.84 ? 0.26 : 0) + (hash(k, s.x, 52) - 0.5) * 0.14
      put(s.x + sway, s.y + k, {
        ch: TRAIL[Math.floor(clamp(t * 5.2 + hash(s.x, k, 53) * 1.8, 0, 6))] as string,
        fg: drift(l * (0.35 + 0.65 * fade(s.y + k, floor))),
      })
    }
  b.stars.forEach(([x, y], i) => {
    const on = Math.sin(beat * 0.12 + i * 2.1) > 0
    put(x, y, { ch: i % 4 === 0 ? '+' : '.', fg: isLight ? (on ? '#b79ac0' : '#d9c0d8') : on ? '#6f7396' : '#4a4d68' })
  })
  for (const p of petals)
    put(Math.round(p.x), Math.floor(p.y), { ch: p.ch, fg: drift(p.l * (0.4 + 0.6 * fade(p.y, floor))) })
  return g
}
