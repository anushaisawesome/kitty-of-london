import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'
import { grow, paint, setLight, setSoft } from './art'
import type { Branch, Cell, Petal } from './art'

// A cherry branch reaching in from the top-right corner of the window, drawn in
// plain characters (art.ts), with petals running down its hanging strands and a
// few falling free.
//
// It is the terminal's Underlay, so it only shows in empty cells: any text,
// border or fill wins, and it never sits on or right beside a character you are
// reading. Fullscreen layout only. It stops above the garden, the kitty and the
// prompt, and stands still while the window is not in focus.
//
// The wandering wind is adapted from csakura by realstrawhat
// (https://github.com/realstrawhat/csakura), MIT licensed; the notice is in
// LICENSE-csakura beside this mod.

const frame = atom({ plugin: 'blossom-branch', key: 'frame' } as const, 0)
const isHidden = atom({ plugin: 'blossom-branch', key: 'isHidden' } as const, false)

const TICK_MS = 420
const FOOT = 12 // rows left alone at the bottom: garden, kitty, prompt, footer
const PETALS = ['✿', '*', '·', '❀', '∘', '·'] as const

let branch: Branch | null = null
let petals: Petal[] = []
let wind = 0, windTarget = 0, tick = 0
const falling = new Map<Petal, { vy: number; amp: number; freq: number; phase: number }>()

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)] as T
const floorOf = (b: Branch) => Math.max(8, b.rows - FOOT)

function step(b: Branch): void {
  tick++
  // Now and then the wind picks a new strength and eases towards it. It leans
  // left, into the window.
  if (Math.random() < 0.03) windTarget = -rand(-0.05, 0.35)
  wind += (windTarget - wind) * 0.08
  if (petals.length < Math.round(b.width / 5) && b.sources.length && Math.random() < 0.3) {
    const [x, y] = pick(b.sources)
    const p: Petal = { x, y: y + 1, ch: pick(PETALS), l: rand(0.5, 0.95) }
    falling.set(p, { vy: rand(0.25, 0.5), amp: rand(0.1, 0.35), freq: rand(0.12, 0.35), phase: rand(0, 6.28) })
    petals.push(p)
  }
  for (const p of petals) {
    const f = falling.get(p)
    if (!f) continue
    f.phase += f.freq
    p.x += wind + f.amp * Math.sin(f.phase)
    p.y += f.vy
  }
  const last = floorOf(b), left = b.cols - b.width
  petals = petals.filter(p => {
    const isUp = p.y < last && p.x > left && p.x < b.cols
    if (!isUp) falling.delete(p)
    return isUp
  })
}

type Run = { ch: string; fg?: string }
function runs(row: readonly (Cell | null)[], from: number): Run[] {
  const out: Run[] = [{ ch: ' '.repeat(from) }]
  for (let x = from; x < row.length; x++) {
    const cell = row[x], last = out[out.length - 1] as Run
    if (!cell || last.fg === cell.fg) last.ch += cell ? cell.ch : ' '
    else out.push({ ch: cell.ch, fg: cell.fg })
  }
  return out
}

// Light or dark, from the Claude Code theme you picked, or the skin the pinkskin
// command last set if the theme doesn't say (neither means dark). And whether the terminal is showing its own, finer branch: the `weeping` background
// picture, whose shader runs the petals. Two branches would sit on top of each
// other, so this one steps aside. Only Ghostty and cmux can show that picture.
let hasPicture = false
const isLightTheme = (settings: string): boolean | undefined => {
  const theme = /"theme"\s*:\s*"([^"]*)"/.exec(settings)?.[1] ?? ''
  return /pastel|light/.test(theme) ? true : /lunar|dark/.test(theme) ? false : undefined
}
// Your home folder. Windows keeps it under another name.
const homeOf = async ($: EngineInterface) => (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))

async function lookAround($: EngineInterface): Promise<void> {
  const home = await homeOf($), terminal = await $.env.get('TERM_PROGRAM')
  const text = async (file: string) => { try { return await $.fs.read(`${home}/${file}`) } catch { return '' } }
  const had = hasPicture
  hasPicture = terminal === 'ghostty' && /^background-image *= *\S*weeping/m.test(await text('.config/ghostty/config'))
  const isNew = setLight(isLightTheme(await text('.claude/settings.json')) ?? (await text('.config/ghostty/current-skin')).trim() === 'pastel')
  if (isNew) branch = null // its colours are laid down as it grows
  if (isNew || had !== hasPicture) await update($, frame, n => (n + 1) % 1_000_000)
}

async function tickNow($: EngineInterface): Promise<void> {
  if (!branch || hasPicture || (await read($, isHidden))) return
  const focus = await $.state.get({ plugin: 'engine', key: 'focus' })
  if (focus.value === 'blurred') return
  step(branch)
  await update($, frame, n => (n + 1) % 1_000_000)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'blossom', description: 'Show or hide the cherry branch in the top-right corner' })
    if ((await $.store.get('isHidden')) === true) await update($, isHidden, () => true)
    await lookAround($)
    $.clock.every(TICK_MS, () => tickNow($))
    $.clock.every(5000, () => lookAround($))
    return next(e)
  })

  on('turn.start', async ($, e, next) => { setSoft(true); return next(e) })
  on('session.end', async ($, e, next) => { setSoft(false); return next(e) }) // /clear empties the screen

  on('command.run', { command: 'blossom' }, async $ => {
    if (hasPicture) return { text: 'The branch here is the terminal\'s background picture. In a terminal tab: pinkskin bg off, or pinkskin bg weeping.' }
    const wasHidden = await read($, isHidden)
    await update($, isHidden, () => !wasHidden)
    await $.store.set('isHidden', !wasHidden)
    return { text: wasHidden ? 'Branch back ❀' : 'Branch put away. /blossom brings it back.' }
  })

  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    if (e.plugin !== 'blossom-branch') return next(e)
    const hidden = await read($, isHidden)
    await read($, frame) // redraw on every tick
    const { columns, rows } = e.props
    if (hidden || hasPicture || columns < 70 || rows < 24) return next(e)
    if (!branch || branch.cols !== columns || branch.rows !== rows) {
      branch = grow(columns, rows)
      petals = []
      falling.clear()
    }
    const last = floorOf(branch), g = paint(branch, tick, petals, last), from = Math.max(0, columns - branch.width - 2)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {g.slice(0, last).map((row, i) => (
          <Box key={`r${i}`}>
            {runs(row, from).map((run, j) => <Text key={`c${j}`} color={run.fg} wrap="truncate">{run.ch}</Text>)}
          </Box>
        ))}
      </Box>
    )
  })
}
