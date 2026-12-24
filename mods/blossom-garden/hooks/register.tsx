import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'
import type { KittySprite, Run } from '../types'

// A little garden on the left of the prompt bar, drawn in plain characters the
// way the big ASCII cherry trees are: leaves are dense clusters of & % # @ in
// several greens (pale and loose at the rim, dark inside), and every flower is
// a small drawing of its own: peonies, roses, tulips, daisies, cosmos, lupins.
//
// - It breathes: a slow breeze runs along the bed. Stems lean first, then the
//   tall tips move a cell; low plants only catch the light. Neighbours are a
//   little out of step.
// - It blooms: each flower goes bud, half open, full, then sheds its petals and
//   starts again, each on its own clock.
//
// It shares its rows with the kitty (the kitty-walk mod): the garden keeps to
// the left, she keeps to the right. Her upper rows are drawn in this band row,
// from the sprite she publishes in `$.state`. The bottom row of the garden is
// drawn as the terminal's Underlay in the blank row right above the bar, so
// both stand on the bar.

const frame = atom({ plugin: 'blossom-garden', key: 'frame' } as const, 0)
const isHidden = atom({ plugin: 'blossom-garden', key: 'isHidden' } as const, false)

const TICK_MS = 480
const BED = 76 // columns the garden takes at most
const MIN_BED = 18 // and at least: below this it stays away

// ---------------------------------------------------------------- colours, dark to light
const RAMPS = {
  leaf: ['#1b3a26', '#24543a', '#33744a', '#46955a', '#6cbd78', '#a5e0a6'],
  sage: ['#1f3a32', '#2d5549', '#3f7564', '#58967f', '#83bfa4', '#b8e0cb'],
  lime: ['#2a3f1d', '#3e6129', '#5a863c', '#7dab50', '#a9cf74', '#d3eda4'],
  rose: ['#7a1f4f', '#a82c6c', '#d9468f', '#f56cb4', '#ff9fd0', '#ffd0e8'],
  blush: ['#a34a78', '#cc6a9a', '#ee8fbc', '#ffb0d5', '#ffcfe6', '#fff0f8'],
  plum: ['#4d2763', '#6d3a8a', '#8f52b0', '#b074cf', '#cf9de6', '#ecd2f7'],
  coral: ['#8c2f45', '#b9435a', '#e2607a', '#fa8a9c', '#ffb1b8', '#ffdcdc'],
  gold: ['#b3761f', '#e0a13a', '#ffcf6b', '#ffe6a6', '#ffe6a6', '#ffe6a6'],
} as const
type Ramp = keyof typeof RAMPS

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
  const s = d === 0 ? 0 : Math.min(0.82, d / (1 - Math.abs(2 * l - 1)))
  const at = (n: number, light: number) => { const k = (n + h * 2) % 12; return light - s * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }
  const lin = (v: number) => (v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  // Greens and golds look brighter than pinks of the same lightness, so step down until it reads.
  let depth = 0.3 + 0.48 * l
  while (depth > 0.1 && 0.2126 * lin(at(0, depth)) + 0.7152 * lin(at(8, depth)) + 0.0722 * lin(at(4, depth)) > 0.44) depth -= 0.02
  const out = '#' + [0, 8, 4].map(n => Math.round(at(n, depth) * 255).toString(16).padStart(2, '0')).join('')
  inked.set(color, out)
  return out
}

// ---------------------------------------------------------------- flower heads
// Each head: its rows, and for every character a shade (0 dark .. 5 light, g =
// the golden heart). Light falls from the upper left.
type Head = readonly [rows: readonly string[], shades: readonly string[]]
const HEADS = {
  peonyL: [[' .&@. ', '&%@&@%', '(@&%&%&)', "'%&@%'"], ['4554', '554433', '44331223', '221110']],
  peonyM: [[',@@&,', '@%&@%&@', "`%@&%@'"], ['55443', '5443223', '3322110']],
  peonyS: [['.@&@.', '(@%&@%)', "'&@&'"], ['45543', '4431233', '22110']],
  rose: [['.&@.', '(@&%@)', "`%&'"], ['5543', '443122', '1110']],
  roseS: [[',@&,', '&@%&', "`'"], ['5544', '3321', '11']],
  half: [['.@.', '%&%'], ['454', '321']],
  bud: [['.@,'], ['354']],
  cosmos: [['\\\\|//', '\\@/'], ['45554', '3g2']],
  cosmosShut: [['\\|/', '|'], ['454', '2']],
  daisy: [[',o,', '(o@o)', '"o"'], ['555', '44g43', '332']],
  star: [['(*)'], ['5g4']],
  tulip: [['|\\/|', '\\&%/'], ['5545', '4321']],
  tulipS: [['\\V/', '(@)'], ['454', '321']],
  tulipShut: [['/\\', '\\/'], ['54', '32']],
  cup: [['{@}'], ['4g3']],
  dot: [['.'], ['4']],
} as const satisfies Record<string, Head>
type HeadName = keyof typeof HEADS

// The kinds of flower, from bud to full bloom.
const KINDS = {
  peonyL: ['bud', 'half', 'peonyM', 'peonyL'],
  peonyM: ['bud', 'half', 'rose', 'peonyM'],
  peonyS: ['bud', 'half', 'roseS', 'peonyS'],
  rose: ['bud', 'half', 'roseS', 'rose'],
  cosmos: ['dot', 'cosmosShut', 'cosmosShut', 'cosmos'],
  daisy: ['dot', 'star', 'star', 'daisy'],
  tulip: ['dot', 'tulipShut', 'tulipS', 'tulip'],
  tulipS: ['dot', 'tulipShut', 'tulipS', 'tulipS'],
  cup: ['dot', 'star', 'cup', 'cup'],
} as const satisfies Record<string, readonly HeadName[]>
type Kind = keyof typeof KINDS

// ---------------------------------------------------------------- small helpers
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
// A fixed pseudo-random number per spot, so the bed keeps its shape between frames.
const hash = (x: number, y: number, k = 0) => {
  let h = (x * 374761393 + y * 668265263 + k * 2246822519) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// The breeze at column x: a slow wave that comes and goes, -1 .. 1.
export function breeze(x: number, t: number): number {
  const swell = 0.62 + 0.38 * Math.sin(t * 0.083)
  return swell * Math.sin(t * 0.34 - x * 0.16 + Math.sin(x * 1.7) * 0.5)
}

// Where a flower is in its life: how open (0 bud .. 3 full) and how much it has shed (0 .. 1).
export function life(seed: number, t: number): { open: number; shed: number } {
  const period = 330 + Math.floor(hash(seed, 1, 60) * 220) // ticks: about 2.5 to 4.5 minutes
  const p = (t + Math.floor(hash(seed, 2, 60) * period)) % period
  if (p < 26) return { open: 0, shed: 0 }
  if (p < 44) return { open: 1, shed: 0 }
  if (p < 58) return { open: 2, shed: 0 }
  if (p < period - 34) return { open: 3, shed: 0 }
  return { open: 3, shed: (p - (period - 34)) / 34 }
}

// ---------------------------------------------------------------- the garden, cell by cell
type Cell = { ch: string; fg: string; bold: boolean; leaf?: [Ramp, number] }
type Grid = (Cell | null)[][]
type Loose = { x: number; y: number; color: string }

export function paint(W: number, H: number, t: number, loose?: Loose[]): Grid {
  const g: Grid = Array.from({ length: H }, () => Array<Cell | null>(W).fill(null))
  const up = 5 - H // plants are laid out for 5 rows; shorter bands press them down
  const put = (x: number, y: number, ch: string, ramp: Ramp, k: number, bold = true): Cell | undefined => {
    x = Math.round(x); y = Math.round(y)
    const row = g[y]
    if (!row || x < 0 || x >= W || ch === ' ') return undefined
    const cell: Cell = { ch, fg: RAMPS[ramp][clamp(Math.round(k), 0, 5)] ?? RAMPS[ramp][3], bold }
    row[x] = cell
    return cell
  }
  // A leafy mound: loose pale glyphs along a rounded top, dense and dark inside.
  const RIM = [['.', ',', "'"], [',', ':', ';'], [';', '%', '"'], ['%', '&', '*']] as const
  const mound = (cx: number, w: number, h5: number, ramp: Ramp, tex: string, seed: number) => {
    const h = h5 * H / 5
    for (let x = Math.floor(cx - w / 2); x <= cx + w / 2; x++) {
      const u = (x + 0.5 - cx) / (w / 2)
      if (Math.abs(u) > 1) continue
      const top = h * Math.sqrt(1 - u * u * 0.92) + (hash(x, 1, seed) - 0.5) * 0.7 + Math.sin(x * 1.1 + seed) * 0.22
      const light = breeze(x, t) * 0.55 // leaves catch the light as the breeze passes
      for (let y = 0; y < Math.ceil(top); y++) {
        const fr = top - y, rim = fr < 1
        const ch = rim ? RIM[clamp(Math.floor(fr * 4), 0, 3)]?.[Math.floor(hash(x, y, 7 + seed) * 3)] : tex[Math.floor(hash(x, y, 9 + seed) * tex.length)]
        const k = rim ? 3.7 - u * 0.7 + (hash(x, y, 11) - 0.5) + light
          : 2.8 - Math.min(3, fr - 0.5) * 0.75 - u * 0.6 + Math.sin(x * 0.9 + y * 2.1 + seed) * 0.7 + (hash(x, y, 12) - 0.5) * 1.2 + light * 0.6
        const cell = put(x, H - 1 - y, ch ?? '&', ramp, Math.min(4.2, k), false)
        if (cell) cell.leaf = [ramp, Math.min(4.2, k)]
      }
    }
  }
  const lean = (x: number, rowsUp: number) => { // a cell of sway, only for tall tips
    const b = breeze(x, t)
    return rowsUp >= 3 && Math.abs(b) > 0.55 ? Math.sign(b) : 0
  }
  const stemGlyph = (x: number) => { const b = breeze(x, t); return b > 0.4 ? '/' : b < -0.4 ? '\\' : '|' }

  // A flower: its bottom row on row y (of 5), shaded, on a dark patch of leaves so it stands out.
  const flower = (kind: Kind, cx: number, y5: number, ramp: Ramp, seed: number) => {
    if (cx > W - 3) return
    const { open, shed } = life(seed, t)
    const [art, shades] = HEADS[KINDS[kind][open] ?? 'bud'] as Head
    const y = clamp(y5 - up, art.length - 1, H - 1), y0 = y - (art.length - 1)
    const dx = lean(cx, H - 1 - y0)
    const cells: [number, number, string, string][] = []
    art.forEach((row, j) => {
      const body = row.trim(), left = Math.round(cx + dx - row.length / 2) + (row.length - row.trimStart().length)
      ;[...body].forEach((ch, i) => cells.push([left + i, y0 + j, ch, shades[j]?.[i] ?? '3']))
    })
    for (const [x, yy] of cells) for (const [ax, ay] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) {
      const c = g[yy + ay]?.[x + ax]
      if (c?.leaf) { const [r, k] = c.leaf; put(x + ax, yy + ay, c.ch, r, Math.min(1.9, k - 1.2), false) }
    }
    cells.forEach(([x, yy, ch, s], i) => {
      if (shed > 0 && s !== 'g' && hash(i, seed, 61) < shed * 1.15) { // this petal has let go
        if (loose && hash(i, seed, 61) > shed * 1.15 - 0.045) loose.push({ x, y: yy, color: RAMPS[ramp][clamp(Number(s) || 3, 2, 5)] ?? '#ffa3d4' })
        return
      }
      if (s === 'g') put(x, yy, ch, 'gold', 2)
      else put(x, yy, ch, ramp, Number(s) - shed * 1.2)
    })
  }
  // A lupin: a tapering spike of florets, pale buds at the tip, deep below.
  const spire = (x: number, h5: number, ramp: Ramp) => {
    if (x > W - 3) return
    const h = Math.min(h5, H), n = h - 1
    const rows = n >= 4 ? [' . ', ',8.', '%8;', '&%8'] : n === 3 ? [' , ', ':8.', '&%8'] : n === 2 ? [' : ', '%8;'] : [',8.']
    rows.forEach((r, i) => {
      const dx = i < 2 ? lean(x, n - i + (i === 0 ? 1 : 0)) : 0
      ;[...r].forEach((ch, k) => put(x - 1 + k + dx, H - h + i, ch, ramp, 5 - i * 0.8 - (k - 1) * 0.9))
    })
    if (n > 0) put(x, H - 1, stemGlyph(x), 'leaf', 3, false)
  }
  const blade = (x: number, y5: number, ch: string, k: number, ramp: Ramp = 'lime') => { if (x < W - 1) put(x, y5 - up, ch === '|' ? stemGlyph(x) : ch, ramp, k) }

  // ---- planting plan, from the left end; the bed grows lower and looser to the right
  mound(6, 15, 2.2, 'sage', '&%&*%', 1)
  mound(21, 22, 3.5, 'leaf', '&%&#%@', 2)
  mound(53, 20, 3.2, 'leaf', '&%&#%@', 4)
  mound(35, 14, 2.2, 'sage', '%&*&%', 3)
  mound(65, 13, 1.9, 'lime', '%&*;', 5)
  mound(73, 8, 1.1, 'leaf', ';%,', 6)
  mound(43, 9, 1.4, 'lime', '&%', 7)
  spire(3, 5, 'plum'); spire(8, 4, 'plum'); spire(32, 5, 'plum'); spire(36, 4, 'rose'); spire(60, 4, 'plum')
  // tulips on their stems, among long leaves
  blade(41, 2, '|', 4); blade(41, 3, '|', 3); blade(45, 3, '|', 4)
  blade(40, 3, '\\', 4); blade(39, 2, '\\', 5); blade(41, 4, '/', 3); blade(42, 4, '\\', 4)
  blade(43, 3, '/', 4); blade(45, 4, '\\', 3); blade(44, 4, '/', 5); blade(47, 3, '/', 5); blade(46, 4, '/', 4)
  flower('tulip', 41.5, 1, 'coral', 4)
  flower('tulipS', 45.5, 2, 'coral', 5)
  // blooms, large and small
  flower('peonyL', 21, 3, 'blush', 1)
  flower('peonyS', 13.5, 4, 'rose', 2)
  flower('rose', 28, 4, 'rose', 3)
  flower('daisy', 36.5, 4, 'blush', 6)
  flower('peonyM', 53, 2, 'rose', 7)
  flower('rose', 58, 4, 'blush', 13)
  flower('cup', 49, 4, 'blush', 9)
  if (W > 68) { blade(66, 3, '|', 4, 'leaf'); blade(67, 3, '(', 4, 'leaf') }
  flower('cosmos', 66.5, 2, 'blush', 8)
  flower('daisy', 71, 4, 'blush', 10)
  flower('cup', 5.5, 4, 'blush', 12)
  return g
}

// ---------------------------------------------------------------- moving parts
// Module state: a reload starts the petals afresh.
type Petal = { x: number; y: number; age: number; color: string }
let t = Math.floor(Math.random() * 600)
let petals: Petal[] = []
let fly: { x: number; y: number; age: number } | null = null
let width = 0 // columns of the garden; 0 = away
let rowsShown = 5 // rows of the garden, the one on the bar included
let isStanding = false // the bottom row is drawn as the Underlay, right above the bar
let promptRows = 0
let hasUnderlay = false

function step(): void {
  t += 1
  const loose: Loose[] = []
  if (width >= MIN_BED) paint(width, rowsShown, t, loose)
  for (const l of loose) if (petals.length < 10) petals.push({ ...l, age: 0 })
  if (petals.length < 4 && Math.random() < 0.03) petals.push({ x: width * Math.random() * 0.8, y: 0, age: 0, color: RAMPS.blush[3] })
  petals = petals
    .map(p => ({ ...p, x: p.x + 0.25 + Math.random() * 0.7 + breeze(p.x, t) * 0.3, y: p.y + (p.y < rowsShown - 1 && Math.random() < 0.2 ? 1 : 0), age: p.age + 1 }))
    .filter(p => p.x < width + 5 && p.age < 46)
  if (!fly && Math.random() < 0.012) fly = { x: 0, y: 1, age: 0 }
  if (fly) {
    fly.x += Math.random() < 0.6 ? 1 : 0
    fly.y = clamp(fly.y + (Math.random() < 0.3 ? -1 : Math.random() < 0.4 ? 1 : 0), 0, Math.max(0, rowsShown - 3))
    fly.age += 1
    if (fly.x > width - 1) fly = null
  }
}

// The garden with its petals and butterfly on top.
export function picture(W: number): Grid {
  const bed = paint(W, rowsShown, t)
  const g: Grid = bed.map(r => [...r, ...Array<Cell | null>(6).fill(null)])
  for (const p of petals) {
    const row = g[p.y], x = Math.round(p.x)
    if (!row || x < 0 || x >= row.length || (row[x] && !row[x]?.leaf)) continue
    row[x] = { ch: ['*', ',', "'", '~'][(p.age >> 1) % 4] ?? '*', fg: p.color, bold: p.age < 24 }
  }
  if (fly) { // wings open, wings shut
    const row = g[fly.y], x = Math.round(fly.x)
    const wings = fly.age % 2 === 0 ? '}{' : ')('
    if (row && x + 1 < row.length) { row[x] = { ch: wings[0] ?? '}', fg: '#ffe6a6', bold: true }; row[x + 1] = { ch: wings[1] ?? '{', fg: '#ffcf6b', bold: true } }
  }
  return g
}

type Piece = { t: string; c?: string; bold?: boolean }
function pieces(cells: (Cell | null)[]): Piece[] {
  const out: Piece[] = []
  for (const cell of cells) {
    const last = out[out.length - 1]
    if (!cell && last) last.t += ' '
    else if (cell && last && last.c === ink(cell.fg) && last.bold === cell.bold) last.t += cell.ch
    else out.push(cell ? { t: cell.ch, c: ink(cell.fg), bold: cell.bold } : { t: ' ' })
  }
  return out
}

// Another mod's value: undefined while the kitty-walk mod is away.
const kittyRef = { plugin: 'kitty-walk', key: 'sprite' } as const

// Your home folder. Windows keeps it under another name.
const homeOf = async ($: EngineInterface) => (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))

// Light or dark, from the Claude Code theme you picked, or the skin the pinkskin
// command last set if the theme doesn't say. Neither means dark.
async function readSkin($: EngineInterface): Promise<void> {
  const home = await homeOf($)
  const text = async (file: string) => { try { return await $.fs.read(`${home}/${file}`) } catch { return '' } }
  const theme = /"theme"\s*:\s*"([^"]*)"/.exec(await text('.claude/settings.json'))?.[1] ?? ''
  const isLight = /pastel|light/.test(theme) || (!/lunar|dark/.test(theme) && (await text('.config/ghostty/current-skin')).trim() === 'pastel')
  if (setLight(isLight)) await update($, frame, n => (n + 1) % 1_000_000)
}

async function tick($: EngineInterface): Promise<void> {
  if (await read($, isHidden)) return
  const focus = await $.state.get({ plugin: 'engine', key: 'focus' })
  if (focus.value === 'blurred') return
  step()
  await update($, frame, n => (n + 1) % 1_000_000)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'garden', description: 'Show or hide the little garden beside the kitty' })
    if ((await $.store.get('isHidden')) === true) await update($, isHidden, () => true)
    await readSkin($)
    $.clock.every(TICK_MS, () => tick($))
    $.clock.every(5000, () => readSkin($))
    return next(e)
  })

  on('command.run', { command: 'garden' }, async $ => {
    const wasHidden = await read($, isHidden)
    await update($, isHidden, () => !wasHidden)
    await $.store.set('isHidden', !wasHidden)
    return { text: wasHidden ? 'Garden back ✿' : 'Garden put away. /garden brings it back.' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.plugin !== 'blossom-garden') return next(e)
    const hidden = await read($, isHidden)
    await read($, frame) // redraw on every tick
    const { value: kitty } = (await $.state.get(kittyRef as never)) as { value?: KittySprite }
    const room = Math.min(BED, e.props.bodyColumns - (kitty?.lane || 4))
    const cramped = e.props.maxRows < 3 || room < MIN_BED
    if (e.surface !== 'terminal' || hidden || e.props.hasSurvey || e.props.isCollapsed || cramped) {
      width = 0
      return next(e)
    }
    width = room
    const vrows = e.viewport?.rows ?? 0
    promptRows = vrows > 0 ? Math.floor(vrows / 2) - e.props.maxRows : 0
    isStanding = hasUnderlay && promptRows >= 3
    const most = e.props.maxRows >= 12 ? 4 : e.props.maxRows >= 9 ? 3 : 2 // rows of the band
    rowsShown = isStanding ? most + 1 : most
    const all = picture(width)
    const mine = isStanding ? all.slice(0, -1) : all
    // The kitty's rows, foot-aligned with the garden's. (Her lowest row stands
    // on the bar itself: she floats that one.)
    const cat = kitty?.rows ?? []
    const count = Math.max(mine.length, cat.length)

    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {Array.from({ length: count }, (_, i) => {
          const row = mine[i - (count - mine.length)] ?? [], her: Run[] = cat[i - (count - cat.length)] ?? []
          const hasHer = her.some(r => r.t.trim())
          const cells = hasHer && kitty ? row.slice(0, kitty.x) : row
          const gap = hasHer && kitty ? Math.max(0, kitty.x - cells.length) : 0
          return (
            <Box key={`r${i}`}>
              {cells.length === 0 && !hasHer ? <Text> </Text> : null}
              {pieces(cells).map((p, j) => <Text key={`c${j}`} color={p.c ?? 'text'} bold={p.bold} wrap="clip">{p.t}</Text>)}
              {gap > 0 ? <Text key="gap">{' '.repeat(gap)}</Text> : null}
              {hasHer ? her.map((r, j) => <Text key={`k${j}`} color={r.c ?? '#ffaee3'} wrap="clip">{r.t}</Text>) : null}
            </Box>
          )
        })}
      </Box>
    )
  })

  // The garden's bottom row, in the blank row between the band and the bar.
  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    if (e.plugin !== 'blossom-garden') return next(e)
    hasUnderlay = true
    const hidden = await read($, isHidden)
    await read($, frame)
    if (hidden || !isStanding || width < MIN_BED) return next(e)
    const ground = picture(width)[rowsShown - 1] ?? []
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box position="absolute" left={0} bottom={promptRows - 1}>
        {pieces(ground).map((p, j) => <Text key={`g${j}`} color={p.c} bold={p.bold} wrap="clip">{p.t}</Text>)}
      </Box>
    )
  })
}
