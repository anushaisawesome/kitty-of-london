import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'
import type { Finished, Run, Sprite } from '../types'
import { ABOVE, COLS, draw, ink, setLight } from './cat'
import { Life, TICK_MS } from './life'

// A plump little munchkin cat on the prompt bar. She naps at the right end,
// wakes, yawns, stretches, strolls or scampers along the bar, sits on it with her paws and
// tail hanging over, sometimes holds a paw up to the screen, and goes home for
// another nap. While Claude works she keeps strolling. Crossing something off your
// deadlines (the deadline-band mod) gets her a fish. How she looks is in
// cat.ts, what she does in life.ts.
//
// Where she can be drawn (measured on Claude Code 2.1.352, fullscreen layout):
// - A floating Box from the BesidePrompt cell, placed from the bottom of the
//   footer, may paint the blank row just above the prompt's top line, the line
//   itself, the right side of the input row and the bottom line. Her feet stand
//   in that blank row; her paws and tail hang below it. The float only reaches
//   `floatColumns` in from the right edge, so she keeps to the right.
// - The rows above that belong to the band (deadlines, garden) when one is
//   showing, and the band cuts floating Boxes. With the garden there, she shares
//   its rows: the garden draws her upper rows from `sprite`. With other rows only,
//   she adds a band row of her own, last, right on the bar. With no band she is
//   one floating drawing.

const sprite = atom({ plugin: 'kitty-walk', key: 'sprite' } as const, { x: 0, rows: [], foot: [], lane: 0 } as Sprite)
const isHidden = atom({ plugin: 'kitty-walk', key: 'isHidden' } as const, false)

const ME = 'kitty-walk', GARDEN = 'blossom-garden'
const GARDEN_MOST = 78 // columns the garden may take, a gap included
const LANE_LEAST = 44 // columns she keeps when the window is narrow

// What got crossed off, from the deadline-band mod; undefined while it's away.
const finishedRef = { plugin: 'deadline-band', key: 'finished' } as const
const ZOOMIES = 3 // every third thing in a day earns a scamper

const life = new Life()
let owed = 0, seenDone = -1, isBigDay = false

async function noticeDone($: EngineInterface): Promise<void> {
  const { value } = (await $.state.get(finishedRef as never)) as { value?: Finished }
  const count = value?.count ?? 0
  if (seenDone >= 0 && count > seenDone) {
    owed += count - seenDone
    isBigDay = Math.floor((value?.today ?? 0) / ZOOMIES) > Math.floor(((value?.today ?? 0) - (count - seenDone)) / ZOOMIES)
  }
  seenDone = count
  if (owed === 0 || life.isEating) return
  life.treat(owed, isBigDay)
  owed = 0
}

// Geometry, learned from the engine's hooks.
let cols = 0, floatCols = 0, laneCols = 0
let shortest = 99 // the prompt's height with one line typed
let promptRows = 0 // the blank row, both lines, the input and the footer
let footerCols = 0
let hasOthers = false, hasGarden = false, isBandHidden = false

// A pane docked beside the transcript (like /timeline) narrows the band but not
// the prompt, and covers the blank row above the bar: she then lives wholly in
// the band, a row above the bar, with nothing hanging over it.
const isDocked = () => laneCols > 0 && footerCols > 0 && laneCols + 5 < footerCols - 6

function measure(): void {
  const hi = Math.max(0, Math.min(laneCols || cols - 5, cols - 1) - COLS)
  const reach = isDocked() ? 0 : Math.max(0, cols - floatCols)
  const beside = hasGarden ? Math.min(GARDEN_MOST, (laneCols || cols) - LANE_LEAST) : 0
  life.range = { lo: Math.max(0, Math.min(hi, Math.max(reach, beside))), hi }
}

const blank = (): Run[] => [{ t: ' '.repeat(COLS) }]

// This frame, cut into the part for the band and the part that floats.
export function frameNow(): Sprite {
  // A raised paw lies over the bar: with no room there she only sits, or looks at you.
  const rig = life.rig(), isCramped = isDocked() || promptRows < 3 || promptRows > shortest
  const rows = draw(rig.pose !== 'paw' || !isCramped ? rig : rig.move === 'reach' || rig.move === 'wave' ? { ...rig, pose: 'sit' } : { ...rig, pose: 'stand', turn: 1 })
  if (life.isAsleep) { // sleepy z's over her head
    const z = Math.floor(Date.now() / 1100) % 2 === 0 ? 'z ' : ' Z'
    rows[0] = [{ t: life.dir > 0 ? ' '.repeat(COLS - 4) + z : '  ' + z + ' '.repeat(COLS - 4), c: ink.fur }]
  }
  const x = Math.max(0, life.x2 >> 1), lane = Math.max(0, (laneCols || cols) - life.range.lo + 2)
  const isHanging = life.pose === 'sit' || life.pose === 'paw'
  if (isDocked()) return { x, rows: rows.slice(0, ABOVE), foot: [], lane }
  // With several lines typed, only her paws stay over the edge: a tail among the words is a mess.
  const down = !isHanging ? ABOVE : promptRows > shortest ? ABOVE + 1 : rows.length
  return { x, rows: rows.slice(0, ABOVE - 1), foot: rows.slice(ABOVE - 1, down), lane }
}

let last = ''
async function show($: EngineInterface): Promise<void> {
  const next = frameNow(), key = JSON.stringify(next)
  if (key === last) return // nothing moved: no redraw
  last = key
  await update($, sprite, () => next)
}

// Your home folder. Windows keeps it under another name.
const homeOf = async ($: EngineInterface) => (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))

// Light or dark, from the Claude Code theme you picked, or the skin the pinkskin
// command last set if the theme doesn't say. Neither means dark.
async function readTheme($: EngineInterface): Promise<void> {
  const home = await homeOf($)
  const text = async (file: string) => { try { return await $.fs.read(`${home}/${file}`) } catch { return '' } }
  const theme = /"theme"\s*:\s*"([^"]*)"/.exec(await text('.claude/settings.json'))?.[1] ?? ''
  setLight(/pastel|light/.test(theme) || (!/lunar|dark/.test(theme) && (await text('.config/ghostty/current-skin')).trim() === 'pastel'))
}

async function tick($: EngineInterface): Promise<void> {
  if (await read($, isHidden)) return
  const focus = await $.state.get({ plugin: 'engine', key: 'focus' })
  if (focus.value === 'blurred') return
  measure()
  await noticeDone($)
  life.advance()
  await show($)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'kitty', description: 'Show or hide the munchkin kitty (/kitty walk: a stroll now, /kitty run: a scamper, /kitty paw: her next paw trick, /kitty treat: a treat for no reason)' })
    if ((await $.store.get('isHidden')) === true) await update($, isHidden, () => true)
    await readTheme($)
    $.clock.every(TICK_MS, () => tick($))
    $.clock.every(5000, () => readTheme($))
    return next(e)
  })

  on('command.run', { command: 'kitty' }, async ($, e) => {
    const word = e.args.trim()
    if (word === 'walk' || word === 'run' || word === 'paw' || word === 'treat') {
      await update($, isHidden, () => false)
      await $.store.set('isHidden', false)
      measure()
      if (word === 'paw') life.paw(); else if (word === 'treat') life.treat(1, false); else if (word === 'run') life.run(); else life.wake()
      await show($)
      return { text: word === 'treat' ? 'She gets a fish (=^･ω･^=)' : word === 'paw' ? 'Paw up (=^･ω･^=)ﾉ' : word === 'run' ? 'Zoomies! (=^ω^=)' : 'She wakes up for a stretch and a stroll (=^ω^=)' }
    }
    const wasHidden = await read($, isHidden)
    await update($, isHidden, () => !wasHidden)
    await $.store.set('isHidden', !wasHidden)
    last = ''
    if (wasHidden) await show($)
    else await update($, sprite, () => ({ x: 0, rows: [], foot: [], lane: 0 }))
    return { text: wasHidden ? 'Kitty is back on the bar (=^ω^=)' : 'Kitty is napping somewhere else. /kitty brings her back.' }
  })

  on('turn.start', async ($, e, next) => { life.isWorking = true; return next(e) })
  on('turn.complete', async ($, e, next) => { life.isWorking = false; return next(e) })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    footerCols = e.props.columns
    return next(e)
  })

  // Which other band rows there are; her own row, if she needs one, goes last.
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    const mine = e.props.rows.filter(r => r.plugin === ME), rest = e.props.rows.filter(r => r.plugin !== ME)
    const garden = rest.filter(r => r.plugin === GARDEN), other = rest.filter(r => r.plugin !== GARDEN)
    hasOthers = rest.length > 0
    hasGarden = garden.length > 0
    return next({ ...e, props: { ...e.props, rows: [...other, ...garden, ...mine] } })
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.plugin !== ME) return next(e)
    const hidden = await read($, isHidden), her = await read($, sprite)
    // The bottom slot is half the terminal, the prompt's rows included: what it
    // leaves for the band tells how tall the prompt and its footer are.
    const vrows = e.viewport?.rows ?? 0
    promptRows = vrows > 0 ? Math.floor(vrows / 2) - e.props.maxRows : 0
    if (promptRows >= 3) shortest = Math.min(shortest, promptRows)
    laneCols = e.props.bodyColumns
    isBandHidden = e.props.isCollapsed || e.props.hasSurvey
    const needsRow = !hasGarden && (isDocked() || (hasOthers && promptRows >= 3))
    if (e.surface !== 'terminal' || hidden || !needsRow || isBandHidden || cols === 0) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {her.rows.map((row, i) => (
          <Box key={`l${i}`}>
            <Text key="at" wrap="clip">{' '.repeat(her.x)}</Text>
            {row.map((r, j) => <Text key={`k${j}`} color={r.c ?? ink.fur} wrap="clip">{r.t}</Text>)}
          </Box>
        ))}
      </Box>
    )
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const hidden = await read($, isHidden), her = await read($, sprite)
    if (e.surface !== 'terminal' || hidden) return next(e)
    cols = e.viewport?.columns ?? 0
    floatCols = e.props.floatColumns
    if (cols < COLS + 12 || floatCols < COLS + 2 || (isBandHidden && hasOthers) || isDocked() || !her.foot.length) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const all = [...(hasOthers ? [] : her.rows.length ? her.rows : [blank()]), ...her.foot]
    const line = (row: Run[], i: number) => <Box key={`k${i}`}>{row.map((r, j) => <Text key={`t${j}`} color={r.c ?? ink.fur}>{r.t}</Text>)}</Box>
    const right = Math.max(0, cols - COLS - her.x) // her left edge lands on column x, as in the band
    const isMeasured = promptRows >= 3
    // Her feet stand in the blank row just above the bar's line.
    const bottom = promptRows - her.foot.length
    return (
      <Box width={0}>
        {isMeasured
          ? <Box position="absolute" bottom={bottom} right={right} flexDirection="column">{all.map(line)}</Box>
          : <Box position="absolute" anchor="above" bottom={0} right={right} flexDirection="column">{her.rows.concat(her.foot.slice(0, 1)).map(line)}</Box>}
      </Box>
    )
  })
}
