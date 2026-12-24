import { REST, dots } from './cat'
import { Life, swish } from './life'
import { expect, mock, test } from 'claude-code/testing'
declare const console: { log: (...a: unknown[]) => void }

const CELL = {
  plugin: 'kitty-walk', component: 'BesidePrompt',
  props: { maxColumns: 20, floatRows: 6, floatColumns: 60, isWorking: false },
} as const

const start = async ($: any, on: any) => {
  mock.store(on)
  mock.env(on, { HOME: '/home/me' })
  on('fs.read', () => ({ value: '' }))
  const clock = mock.clock(on, { now: 1000 })
  on('command.register', () => ({ value: { command: 'kitty' } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return clock
}

// The floating part, row by row.
const look = async (ui: any) => {
  const box = (await ui.findAll({ type: 'Box' })).find((b: any) => b.props.position === 'absolute')
  const rows = (await ui.findAll({ type: 'Box' })).filter((b: any) => /^k\d/.test(String(b.key ?? b.props.key ?? '')))
  const texts = await ui.findAll({ type: 'Text' })
  return { text: texts.map((t: any) => t.text).join(''), rows: rows.length, right: box?.props.right as number }
}
const mount = ($: any) => $.ui.mount({ ...CELL, surface: 'terminal', viewport: { columns: 110, rows: 40 } } as any)

test('naps at the right end of the bar', async ($, on) => {
  const clock = await start($, on)
  const ui = await mount($)
  await clock.advance(240)
  expect((await look(ui)).text).toMatch(/[zZ]/) // asleep: z's by her head
  expect((await look(ui)).text).toMatch(/[⠁-⣿]/)
  await ui.unmount()
})

test('/kitty walk: she stretches, then strolls to the left', async ($, on) => {
  const clock = await start($, on)
  const ui = await mount($)
  await clock.advance(240)
  await $.command.run({ command: 'kitty', args: 'walk' } as any)
  const at: number[] = []
  for (let i = 0; i < 120; i++) { await clock.advance(120); at.push((await look(ui)).right) }
  expect(Math.max(...at)).toBeGreaterThan(Math.min(...at))
  await ui.unmount()
})

test('/kitty paw: the four tricks in turn, each lifting, patting and going back down', () => {
  const life = new Life()
  life.range = { lo: 40, hi: 80 }
  for (const move of ['reach', 'wave', 'both', 'shy', 'reach']) {
    life.paw()
    const seen: string[] = []
    let pats = 0
    for (let i = 0; i < 110; i++) {
      life.advance()
      const r = life.rig()
      if (r.pose === 'paw') { seen.push(`${r.move}${r.out}`); pats += r.pat }
    }
    expect([...new Set(seen)]).toEqual([`${move}0`, `${move}1`])
    expect(seen[seen.length - 1]).toBe(`${move}0`)
    expect(pats).toBeGreaterThan(3)
  }
})

test('/kitty paw: her paw hangs over the bar', async ($, on) => {
  const clock = await start($, on)
  // the band's room tells how tall the prompt is, and so that her paw fits over the bar
  const band = await $.ui.mount({ plugin: 'kitty-walk', component: 'AbovePrompt', props: { maxRows: 14, bodyColumns: 105, isCollapsed: false, hasSurvey: false }, surface: 'terminal', viewport: { columns: 110, rows: 40 } } as any)
  const ui = await mount($)
  await clock.advance(240)
  const asleep = (await look(ui)).rows
  const r = await $.command.run({ command: 'kitty', args: 'paw' } as any)
  expect(String((r as any).text)).toMatch(/Paw up/)
  await clock.advance(120 * 26)
  expect((await look(ui)).rows).toBeGreaterThan(asleep)
  await ui.unmount()
  await band.unmount()
})

test('a swish starts at the base, reaches the tip and settles', () => {
  const at = (age: number) => swish(age, 1, false)
  expect(at(0).every(b => b === 0)).toBe(true)
  expect((at(3)[0] ?? 0) > 0 && at(3)[7] === 0).toBe(true) // base first
  expect(at(16)[7]).not.toBe(0)
  expect(at(31).every(b => b === 0)).toBe(true)
  expect(swish(9, 1, true).slice(0, 5).every(b => b === 0)).toBe(true) // a flick is only the tip
})

test('she is the same plump cat in every pose', () => {
  const fur = (pose: 'walk' | 'nap' | 'sit') => dots({ ...REST, pose }).flat().filter(Boolean).length
  for (const pose of ['walk', 'nap', 'sit'] as const) expect(fur(pose)).toBeGreaterThan(330)
})

test('/kitty run: a scamper covers ground faster than a stroll and ends in a sit', async ($, on) => {
  const clock = await start($, on)
  const ui = await mount($)
  await clock.advance(240)
  await $.command.run({ command: 'kitty', args: 'run' } as any)
  let fastest = 0, last = (await look(ui)).right, still = 0
  for (let i = 0; i < 120; i++) { await clock.advance(120); const l = await look(ui); fastest = Math.max(fastest, Math.abs(l.right - last)); still = l.right === last ? still + 1 : 0; last = l.right }
  expect(fastest).toBeGreaterThan(1) // a stroll never moves more than one column at a time
  expect(still).toBeGreaterThan(8) // and now she sits
  await ui.unmount()
})

test('/kitty hides her', async ($, on) => {
  await start($, on)
  await $.command.run({ command: 'kitty', args: '' } as any)
  const ui = await mount($)
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  await ui.unmount()
})

test('a treat: it lands, she holds it in both paws, eats it down to the tail, then a heart', () => {
  const life = new Life()
  life.range = { lo: 40, hi: 80 }
  life.advance()
  life.treat(1, false)
  const held: number[] = []
  let hearts = 0, lands = false, cheeks = 0
  for (let i = 0; i < 140; i++) {
    life.advance()
    const r = life.rig()
    if (r.fish === 1 && r.drop === 0) lands = true
    if (r.held > 0 && held[held.length - 1] !== r.held) held.push(r.held)
    if (r.puff) cheeks++
    if (r.heart > 0) { hearts++; expect(r.eyes).toBe('happy'); expect(r.turn).toBe(1) }
  }
  expect(lands).toBe(true)
  expect(held[0]).toBe(10)
  expect(held[held.length - 1]).toBeLessThan(4)
  expect(cheeks).toBeGreaterThan(20)
  expect(hearts).toBeGreaterThan(10)
  expect(life.isEating).toBe(false)
})

test('crossing something off feeds her, the first look does not', async ($, on) => {
  let count = 4
  on('state.get', { key: 'finished' } as never, () => ({ value: { value: { count, today: 2, last: 'x' } } }))
  const clock = await start($, on)
  const ui = await mount($)
  await clock.advance(120 * 10)
  const gold = async () => (await ui.findAll({ type: 'Text' })).some((t: any) => t.props.color === '#ffc46b')
  expect(await gold()).toBe(false)
  count = 5
  let ate = false
  for (let i = 0; i < 40; i++) { await clock.advance(120); ate ||= await gold() }
  expect(ate).toBe(true)
  await ui.unmount()
})

test('on Windows, where HOME is not set, it still finds your settings', async ($, on) => {
  const seen: string[] = []
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\Users\\me' })
  mock.clock(on, { now: 1000 })
  on('fs.read', (_: unknown, e: any) => { seen.push(JSON.stringify(e)); return { value: '' } })
  on('command.register', () => ({ value: { command: 'kitty' } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(seen.join(' ')).toContain('Users')
  expect(seen.join(' ')).toMatch(/\.claude[\\/]+settings\.json/)
  expect(seen.join(' ')).not.toContain('undefined')
})
