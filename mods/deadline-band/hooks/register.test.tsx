import { expect, mock, test } from 'claude-code/testing'

const NOW = new Date(2026, 11, 22, 12, 0).getTime()
const NOW_MD = [
  '# state',
  '## Due soon (read by the deadline band mod)',
  'One dated deadline per line.',
  '- 2026-12-22 23:59 | Photos to the studio',
  '- 2026-12-24 | Water the tulips',
  '- 2026-12-30 | Far away thing',
  '## Shared context',
  '- 2026-12-22 | not in the section',
].join('\n')

const BAND = { plugin: 'deadline-band', component: 'AbovePrompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 14, bodyColumns: 120 } } as const

test('shows only what is due within 48h, soonest first', async ($, on) => {
  on('command.register', () => ({ value: { command: 'deadlines' } }))
  mock.env(on, { HOME: '/home/me' })
  on('fs.read', () => ({ value: NOW_MD }))
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: {} }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  const first = await ui.find({ type: 'Text', text: /Photos/ })
  expect(first?.text).toBe('⏰ due in 12h  Tue 22 Dec 23:59  Photos to the studio')
  // 24 Dec end of day is 60h away: outside the window, so not shown yet.
  expect(await ui.find({ type: 'Text', text: /tulips/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /Far away|not in the section/ })).toBeUndefined()
  await ui.unmount()
})

test('an overdue item shows as overdue, in the error colour', async ($, on) => {
  on('command.register', () => ({ value: { command: 'deadlines' } }))
  mock.env(on, { HOME: '/home/me' })
  on('fs.read', () => ({ value: '## Due soon\n- 2026-12-21 18:00 | Late thing\n' }))
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: {} }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  const row = await ui.find({ type: 'Text', text: /Late/ })
  expect(row?.text).toBe('⏰ overdue by 18h  Mon 21 Dec 18:00  Late thing')
  const count = await ui.find({ type: 'Text', text: /^⏰ overdue by 18h$/ })
  expect(count?.props.color).toBe('error')
  await ui.unmount()
})

const mounted = async ($: any, on: any, md: string, maxRows: number) => {
  on('command.register', () => ({ value: { command: 'deadlines' } }))
  mock.env(on, { HOME: '/home/me' })
  on('fs.read', () => ({ value: md }))
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: {} }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return $.ui.mount({ ...BAND, props: { ...BAND.props, maxRows }, surface: 'terminal' })
}
const MANY = ['## Due soon', '- 2026-12-22 18:00 | One. With a long note that stays out of the way', '- 2026-12-22 19:00 | Two', '- 2026-12-22 20:00 | Three', '- 2026-12-22 21:00 | Four'].join('\n')

test('boxed with a blank row below; first sentence only; three at most', async ($, on) => {
  const ui = await mounted($, on, MANY, 14)
  expect(JSON.stringify(await ui.drawn())).toContain('"borderStyle":"round"')
  expect(JSON.stringify(await ui.drawn())).toContain('"marginBottom":1')
  expect(await ui.find({ type: 'Text', text: /long note/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /Three/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Four/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /and 1 more/ })).toBeDefined()
  await ui.unmount()
})

test('a short window drops the outline and keeps the gap', async ($, on) => {
  const ui = await mounted($, on, MANY, 9)
  expect(JSON.stringify(await ui.drawn())).not.toContain('borderStyle')
  expect(JSON.stringify(await ui.drawn())).toContain('"marginBottom":1')
  await ui.unmount()
})
