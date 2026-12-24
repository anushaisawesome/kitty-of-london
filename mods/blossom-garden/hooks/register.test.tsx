import { expect, mock, test } from 'claude-code/testing'
import { life } from './register'

declare const console: { log: (...a: unknown[]) => void }

const BAND = (maxRows: number, bodyColumns: number) => ({
  plugin: 'blossom-garden', component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows, bodyColumns },
}) as const

const start = async ($: any, on: any) => {
  mock.store(on)
  mock.env(on, { HOME: '/home/me' })
  const clock = mock.clock(on, { now: 1000 })
  on('command.register', () => ({ value: { command: 'garden' } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return clock
}

// The drawing's rows: the text of each top-level Box, in order.
const textOf = (node: any): string =>
  typeof node === 'string' || typeof node === 'number' ? String(node)
    : node && typeof node === 'object' ? (node.children ?? node.props?.children ?? []).map?.(textOf).join('') ?? textOf(node.children) : ''
const rows = async (ui: any): Promise<string[]> => {
  const tree: any = await ui.drawn()
  const kids = tree?.children ?? tree?.props?.children ?? []
  return (Array.isArray(kids) ? kids : [kids]).map(textOf)
}


test('draws an ASCII garden on the left: leaves, flowers, no emoji, no blocks', async ($, on) => {
  await start($, on)
  const ui = await $.ui.mount({ ...BAND(14, 121), surface: 'terminal' } as any)
  const got = await rows(ui)
  console.log('\n' + got.join('|\n') + '|')
  expect(got).toHaveLength(4)
  const ground = got[3] ?? ''
  expect(ground.slice(0, 60)).toMatch(/[&%#@]{4}/) // dense leaves
  expect(got.join('')).toMatch(/@/) // flower heads
  expect(ground.slice(84).trim()).toBe('') // nothing on the kitty's side
  expect(got.join('')).not.toMatch(/[▀▄█🌸✿❀]/)
  await ui.unmount()
})

test('fewer rows when the band is short, nothing when cramped', async ($, on) => {
  await start($, on)
  const three = await $.ui.mount({ ...BAND(9, 80), surface: 'terminal' } as any)
  expect(await rows(three)).toHaveLength(3)
  await three.unmount()
  const two = await $.ui.mount({ ...BAND(5, 80), surface: 'terminal' } as any)
  expect(await rows(two)).toHaveLength(2)
  await two.unmount()
  for (const [r, c] of [[2, 80], [14, 20]] as const) {
    const none = await $.ui.mount({ ...BAND(r, c), surface: 'terminal' } as any)
    expect(await none.find({ type: 'Text', text: /[&%@]/ })).toBeUndefined()
    await none.unmount()
  }
})

test('it moves: the breeze and the petals change the picture', async ($, on) => {
  const clock = await start($, on)
  const ui = await $.ui.mount({ ...BAND(14, 121), surface: 'terminal' } as any)
  const seen = new Set<string>()
  for (let i = 0; i < 30; i++) { await clock.advance(480); seen.add((await rows(ui)).join('\n')) }
  expect(seen.size).toBeGreaterThan(8)
  await ui.unmount()
})

test('flowers bud, open, shed and start again, each on its own clock', () => {
  const open = new Set<number>()
  let shed = 0
  for (let t = 0; t < 600; t++) { const l = life(1, t); open.add(l.open); shed = Math.max(shed, l.shed) }
  expect([...open].sort().join('')).toBe('0123')
  expect(shed).toBeGreaterThan(0.9)
  const now = Array.from({ length: 13 }, (_, s) => life(s + 1, 1000))
  expect(new Set(now.map(l => `${l.open} ${l.shed}`)).size).toBeGreaterThan(1)
})

test('/garden hides it and remembers', async ($, on) => {
  await start($, on)
  const r = await $.command.run({ command: 'garden', args: '' } as any)
  expect(String((r as any).text)).toMatch(/put away/)
  const ui = await $.ui.mount({ ...BAND(14, 121), surface: 'terminal' } as any)
  expect(await ui.find({ type: 'Text', text: /[&%@]/ })).toBeUndefined()
  await ui.unmount()
})

// How far a colour stands off the light skin's paper (WCAG contrast).
const lum = (c: string) => {
  const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const offPaper = (c: string) => (lum('#fae2eb') + 0.05) / (lum(c) + 0.05)
const colours = (tree: unknown) => [...JSON.stringify(tree).matchAll(/"color":"(#[0-9a-f]{6})"/g)].map(m => m[1] as string)

test('on the light skin no petal melts into the paper', async ($, on) => {
  on('fs.read', () => ({ value: 'pastel\n' }))
  await start($, on)
  const ui = await $.ui.mount({ ...BAND(14, 121), surface: 'terminal' } as any)
  const seen = colours(await ui.drawn())
  expect(seen.length).toBeGreaterThan(20)
  expect(Math.min(...seen.map(offPaper))).toBeGreaterThan(1.6)
  await ui.unmount()
})

test('with a light Claude theme no petal melts into the paper', async ($, on) => {
  on('fs.read', (_: unknown, e: { path: string }) => ({ value: e.path.endsWith('settings.json') ? '{ "theme": "custom:pastel-pink" }' : 'lunar\n' }))
  await start($, on)
  const ui = await $.ui.mount({ ...BAND(14, 121), surface: 'terminal' } as any)
  const seen = colours(await ui.drawn())
  expect(seen.length).toBeGreaterThan(20)
  expect(Math.min(...seen.map(offPaper))).toBeGreaterThan(1.6)
  await ui.unmount()
})

test('on Windows, where HOME is not set, it still finds your settings', async ($, on) => {
  const seen: string[] = []
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\Users\\me' })
  mock.clock(on, { now: 1000 })
  on('fs.read', (_: unknown, e: any) => { seen.push(JSON.stringify(e)); return { value: '' } })
  on('command.register', () => ({ value: { command: 'garden' } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(seen.join(' ')).toContain('Users')
  expect(seen.join(' ')).toMatch(/\.claude[\\/]+settings\.json/)
  expect(seen.join(' ')).not.toContain('undefined')
})
