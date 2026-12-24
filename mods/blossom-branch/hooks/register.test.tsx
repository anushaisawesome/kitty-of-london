import { expect, mock, test } from 'claude-code/testing'

const UNDER = (columns: number, rows: number) => ({
  plugin: 'blossom-branch', component: 'Underlay', surface: 'terminal',
  props: { columns, rows, isWorking: false, view: 'main' },
}) as const

const start = async ($: any, on: any, terminal = 'Apple_Terminal') => {
  mock.env(on, { HOME: '/home/me', TERM_PROGRAM: terminal })
  mock.store(on)
  const clock = mock.clock(on, { now: 1000 })
  on('command.register', () => ({ value: { command: 'blossom' } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return clock
}

const textOf = (node: any): string =>
  typeof node === 'string' || typeof node === 'number' ? String(node)
    : node && typeof node === 'object' ? (node.children ?? node.props?.children ?? []).map?.(textOf).join('') ?? textOf(node.children) : ''
const rows = async (ui: any): Promise<string[]> => {
  let tree: any = await ui.drawn()
  while (tree?.children?.length === 1 && !tree.children[0]?.props?.key) tree = tree.children[0]
  const kids = tree?.children ?? tree?.props?.children ?? []
  return (Array.isArray(kids) ? kids : [kids]).map(textOf)
}

test('a branch in the top-right corner, the left of the window left empty', async ($, on) => {
  const clock = await start($, on)
  const ui = await $.ui.mount(UNDER(150, 44) as any)
  await clock.advance(280 * 30)
  const got = await rows(ui)
  expect(got.length).toBeGreaterThan(10)
  for (const r of got) expect(r.slice(0, 80).trim()).toBe('')
  expect(got.slice(0, 4).join('')).toMatch(/[&%$@8]{4}/) // dense blossom up top
  expect(got.length).toBeLessThan(44 - 11) // and nothing near the prompt
  await ui.unmount()
})

test('/blossom hides it', async ($, on) => {
  await start($, on)
  await $.command.run({ command: 'blossom', args: '' } as any)
  const ui = await $.ui.mount(UNDER(150, 44) as any)
  expect(await ui.find({ type: 'Text', text: /[&%$@8]{2}/ })).toBeUndefined()
  await ui.unmount()
})

// How far a colour stands off the light skin's paper (WCAG contrast).
const lum = (c: string) => {
  const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const offPaper = (c: string) => (lum('#fae2eb') + 0.05) / (lum(c) + 0.05)
const colours = (tree: unknown) => [...JSON.stringify(tree).matchAll(/"color":"(#[0-9a-f]{6})"/g)].map(m => m[1] as string)

test('on the light skin the blossom stays visible on the paper', async ($, on) => {
  on('fs.read', (_: unknown, e: { path: string }) => ({ value: e.path.endsWith('current-skin') ? 'pastel\n' : '' }))
  await start($, on)
  const ui = await $.ui.mount(UNDER(150, 44) as any)
  const tree: any = await ui.drawn()
  const seen = colours((tree.children[0]?.children ?? tree.children).slice(0, 4)) // the bunches; strands fade on purpose
  expect(seen.length).toBeGreaterThan(20)
  expect(Math.min(...seen.map(offPaper))).toBeGreaterThan(1.6)
  await ui.unmount()
})

test('it steps aside where the terminal shows the picture branch, and only there', async ($, on) => {
  on('fs.read', (_: unknown, e: { path: string }) => ({ value: /[\\/]config$/.test(e.path) ? 'background-image = /x/weeping-dark.png\n' : 'lunar' }))
  await start($, on, 'ghostty')
  const ui = await $.ui.mount(UNDER(150, 44) as any)
  expect(await ui.find({ type: 'Text', text: /[&%$@8]{2}/ })).toBeUndefined()
  await ui.unmount()
})

test('a switched-off picture leaves the drawn branch up', async ($, on) => {
  on('fs.read', (_: unknown, e: { path: string }) => ({ value: /[\\/]config$/.test(e.path) ? '# background-image = /x/weeping-dark.png\n' : 'lunar' }))
  await start($, on, 'ghostty')
  const ui = await $.ui.mount(UNDER(150, 44) as any)
  expect(await ui.find({ type: 'Text', text: /[&%$@8]{2}/ })).toBeDefined()
  await ui.unmount()
})

test('on Windows, where HOME is not set, it still finds your settings', async ($, on) => {
  const seen: string[] = []
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\Users\\me' })
  mock.clock(on, { now: 1000 })
  on('fs.read', (_: unknown, e: any) => { seen.push(JSON.stringify(e)); return { value: '' } })
  on('command.register', () => ({ value: { command: 'blossom' } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(seen.join(' ')).toContain('Users')
  expect(seen.join(' ')).toMatch(/\.claude[\\/]+settings\.json/)
  expect(seen.join(' ')).not.toContain('undefined')
})
