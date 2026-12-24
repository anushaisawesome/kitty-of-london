// The branch as plain characters: where every symbol sits and what colour it is.
// Nothing here knows about Claude Code, so it can be drawn and looked at alone.
//
// The shapes come from trees.ts, which art/textbranch.py reads off the same 3D
// branch as the background picture for Ghostty and cmux. This file picks the
// width that suits the window, sends light down the strands and drops petals.
import { TREES } from './trees'

export type Cell = { ch: string; fg: string }
export type Grid = (Cell | null)[][]
export type Branch = {
  cols: number
  rows: number
  width: number // columns the branch and its petals may use, from the right
  height: number // rows of the branch itself
  art: Grid // the branch at rest
  sources: [number, number][] // where petals let go
}
export type Petal = { x: number; y: number; ch: string; l: number }

type Rgb = readonly [number, number, number]
const hex = (c: Rgb) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const rgb = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

let isLight = false
export function setLight(on: boolean): boolean {
  const didChange = on !== isLight
  isLight = on
  return didChange
}

// Full strength on the opening screen, softer once there is a chat to read over it.
const SOFT = 0.55
let isSoft = false
export function setSoft(on: boolean): void { isSoft = on }

// A fixed pseudo-random number per spot, so the branch keeps its shape.
export const hash = (x: number, y: number, k = 0): number => {
  let h = (x * 374761393 + y * 668265263 + k * 2246822519) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Lay the branch out for a window, hanging from the top-right corner. */
export function grow(cols: number, rows: number): Branch {
  const most = cols * 0.38
  const tree = TREES.reduce((best, t) => (t.cols <= most ? t : best), TREES[0] as (typeof TREES)[number])
  const look = isLight ? tree.light : tree.dark, left = cols - tree.cols
  const art: Grid = Array.from({ length: rows }, () => Array<Cell | null>(cols).fill(null))
  look.art.slice(0, rows).forEach((line, y) => {
    const inks = look.ink[y] ?? ''
    for (let i = 0; i < line.length; i++) {
      const fg = look.colors[LETTERS.indexOf(inks[i] ?? ' ')]
      if (line[i] !== ' ' && fg) (art[y] as (Cell | null)[])[left + i] = { ch: line[i] as string, fg }
    }
  })
  const sources: [number, number][] = []
  for (let y = 4; y < Math.min(rows - 1, look.art.length); y++)
    for (let x = left; x < cols; x++) if (art[y]?.[x] && !art[y + 1]?.[x]) sources.push([x, y])
  return { cols, rows, width: Math.min(cols, tree.cols + 6), height: Math.min(rows, look.art.length), art, sources }
}
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJ'

// Light running down a column: a soft band every GAP rows, each column a little
// out of step with the next. Five strengths, so neighbours can share a colour.
const GAP = 15, SPEED = 0.8 // rows a tick
const shine = new Map<string, string>()
const start = (col: number): number => {
  const wave = Math.sin(col * 0.37) * 0.32 + Math.sin(col * 0.13 + 2) * 0.4
  return wave + (hash(col >> 1, 0, 60) - 0.5) * 0.3
}
function lit(fg: string, x: number, y: number, tick: number, floor: number): string {
  const s = y / GAP - (tick * SPEED) / GAP + start(x), off = s - Math.floor(s) - 0.5
  const band = Math.exp(-((off / 0.12) ** 2)) * clamp((y - 5) / 9, 0, 1)
  const q = Math.round(band * 4), f = Math.round(clamp((floor - y) / 6, 0.15, 1) * 4)
  if (q === 0 && f === 4 && !isSoft) return fg
  const key = `${isLight ? 'l' : 'd'}${isSoft ? 's' : ''}${fg}${q}${f}`, known = shine.get(key)
  if (known) return known
  let c = rgb(fg)
  const pink = clamp(((c[0] - c[1]) / 255 - 0.05) / 0.12, 0, 1) // the wood stays as it is
  c = mix(c, isLight ? [158, 26, 92] : [255, 200, 228], (q / 4) * 0.6 * pink)
  c = mix(isLight ? [250, 226, 235] : [19, 19, 19], c, (0.15 + 0.85 * (f / 4)) * (isSoft ? SOFT : 1))
  const out = hex(c)
  shine.set(key, out)
  return out
}

const PETAL: Rgb = [245, 140, 191], PETAL_DAY: Rgb = [214, 84, 146]

/** The moving parts over the still branch: light on the strands, then petals. */
export function paint(b: Branch, tick: number, petals: readonly Petal[], floor: number): Grid {
  const g: Grid = b.art.map((row, y) => (!isSoft && y < 5 && y < floor - 6) || y >= floor ? row : row.map((c, x) => c && { ch: c.ch, fg: lit(c.fg, x, y, tick, floor) }))
  for (const p of petals) {
    const x = Math.round(p.x), y = Math.floor(p.y), row = g[y]
    if (!row || y >= floor || x < 0 || x >= b.cols || row[x]) continue
    const l = Math.round(p.l * (0.4 + 0.6 * clamp((floor - y) / 6, 0, 1)) * (isSoft ? 0.75 : 1) * 5) / 5
    row[x] = { ch: p.ch, fg: hex(mix(isLight ? [250, 226, 235] : [19, 19, 19], isLight ? PETAL_DAY : PETAL, l)) }
  }
  return g
}
