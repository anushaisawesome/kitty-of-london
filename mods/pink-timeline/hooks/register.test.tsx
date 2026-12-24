import { expect, mock, test } from 'claude-code/testing'

const NOW = new Date(2026, 11, 23, 13, 0).getTime()
const MD = [
  '# state',
  '## Due soon (read by the deadline band mod)',
  'One dated deadline per line.',
  '- 2026-12-22 23:59 | Photos to the studio',
  '- 2026-12-24 | Water the tulips (both pots). The blue can leaks',
  '',
  '## Now: 3 things this week (set Monday)',
  'Only these get work time.',
  '1. Repot the peony.',
  '2. Read chapter four.',
  '3. Reply to the studio.',
  '## Shared context',
  '- 2026-12-30 | not a deadline section',
].join('\n')

const PANE = { plugin: 'pink-timeline', component: 'Pane', requestId: 'timeline', props: {} } as const

const start = async ($: any, on: any) => {
  mock.store(on)
  mock.clock(on, { now: NOW })
  on('command.register', () => ({ value: { command: 'timeline' } }))
  mock.env(on, { HOME: '/home/me' })
  on('fs.read', () => ({ value: MD }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
}

test('shows deadlines with countdowns and the slots', async ($, on) => {
  await start($, on)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' } as any)
  const texts = (await ui.findAll({ type: 'Text' })).map((t: any) => t.text)
  expect(texts).toContain('● 13h late · Tue 22 Dec 23:59')
  expect(texts).toContain('● in 1d 11h · Thu 24 Dec')
  expect(texts.join('\n')).toContain('Water the tulips (both pots).')
  expect(texts.join('\n')).toContain('The blue can leaks')
  expect(texts).toContain('now · 3 things this week')
  expect(texts.join('\n')).toContain('Repot the peony.')
  expect(texts.join('\n')).not.toContain('not a deadline section')
  await ui.unmount()
})

test('/timeline opens the pane and remembers', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true, isShown: true, isFocused: false } }))
  on('ui.panes', () => ({ value: [] }))
  await start($, on)
  const r: any = await $.command.run({ command: 'timeline', args: '' } as any)
  expect(r.text).toMatch(/open/)
})

test('on Windows, where HOME is not set, it still finds your list', async ($, on) => {
  const seen: string[] = []
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\Users\\me' })
  mock.clock(on, { now: NOW })
  on('command.register', () => ({ value: { command: 'timeline' } }))
  on('fs.read', (_: unknown, e: any) => { seen.push(JSON.stringify(e)); return { value: MD.replaceAll('\n', '\r\n') } })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(seen.join(' ')).toContain('Users')
  expect(seen.join(' ')).not.toContain('undefined')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' } as any)
  const texts = (await ui.findAll({ type: 'Text' })).map((t: any) => t.text)
  expect(texts).toContain('now · 3 things this week')
  await ui.unmount()
})
