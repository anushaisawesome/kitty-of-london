import { expect, mock, test } from 'claude-code/testing'

import { crossedOff, dueLine, parse } from './register'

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
  mock.store(on)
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
  mock.store(on)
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
  mock.store(on)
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

// Crossing things off.
const LIST = ['# notes', '## Due soon', '- 2026-12-22 23:59 | Send the photos to the studio', '- 2026-12-24 | Water the tulips. Both pots', '', '## Other', 'left alone'].join('\n')
const gone = (before: string, after: string) => crossedOff(parse(before), parse(after), NOW).map(one => one.text)

test('a line that is gone counts; one that was reworded or moved does not', () => {
  expect(gone(LIST, LIST.replace(/.*photos.*\n/, ''))).toEqual(['Send the photos to the studio'])
  expect(gone(LIST, LIST.replace('2026-12-22 23:59', '2026-12-23 18:00'))).toEqual([])
  expect(gone(LIST, LIST.replace('Send the photos to the studio', 'Photos to the studio, just press Send'))).toEqual([])
  expect(gone(LIST, LIST.replace(/.*photos.*/, '- 2026-12-22 23:59 | Call the bank'))).toEqual(['Send the photos to the studio']) // done, and something new that day
  expect(gone('## Due soon\n- 2026-11-01 | Long over\n', '## Due soon\n')).toEqual([]) // a tidy-up
})

const withFile = async ($: any, on: any, text: string) => {
  const file = { text }, said: string[] = []
  mock.env(on, { HOME: '/home/me' })
  mock.store(on)
  on('command.register', () => ({ value: { command: 'x' } }))
  on('fs.read', () => ({ value: file.text }))
  on('fs.exists', () => ({ value: file.text !== '' }))
  on('fs.write', (_: unknown, e: any) => { file.text = e.data ?? e.content ?? e.text; return { value: undefined } })
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: {} }))
  on('ui.toast', (_: unknown, e: { text: string }) => { said.push(e.text); return { value: undefined } })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('prompt.submit', (_: unknown, e: { text: string }) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const run = async (args: string, command = 'done') => String(((await $.command.run({ command, args })) as { text: string }).text)
  return { file, said, run }
}

test('/done 1 takes only that line out, once, and undo puts it back', async ($, on) => {
  const { file, said, run } = await withFile($, on, LIST)
  expect(await run('1')).toMatch(/^Done: Send the photos to the studio ✿ 1 today/)
  expect(file.text).toBe(LIST.replace(/.*photos.*\n/, ''))
  await run('') // looks again: it must not count twice
  expect(said).toEqual([])
  expect(await run('called the bank')).toMatch(/2 today$/)
  await run('undo')
  expect(file.text).toBe(LIST)
  expect(await run('1')).toMatch(/2 today/) // the bank, and this once
  expect(await run('9')).toMatch(/no number 9/)
})

test('/done and a few words counts something that was never on the list', async ($, on) => {
  const { file, run } = await withFile($, on, LIST)
  expect(await run('called the bank')).toBe('Done: called the bank ✿ 1 today')
  expect(file.text).toBe(LIST)
})

test('a line deleted by hand or by Claude is noticed; a half-written file is not', async ($, on) => {
  const { file, said, run } = await withFile($, on, LIST)
  file.text = ''
  await run('')
  expect(said).toEqual([])
  file.text = LIST.replace(/.*photos.*\n/, '')
  await run('')
  expect(said).toEqual(['Done: Send the photos to the studio ✿ 1 today'])
})

test('/due reads the day and time the way people write them', () => {
  const now = new Date(2026, 11, 22, 12, 0).getTime() // a Tuesday
  const due = (said: string) => dueLine(said, now)
  expect(due('fri 5pm call the bank')).toBe('- 2026-12-25 17:00 | call the bank')
  expect(due('tomorrow water the tulips')).toBe('- 2026-12-23 | water the tulips')
  expect(due('3 feb 17:00 send the photos')).toBe('- 2027-02-03 17:00 | send the photos')
  expect(due('2027-01-12 at 1:30pm quiz')).toBe('- 2027-01-12 13:30 | quiz')
  expect(due('buy milk')).toBe('- 2026-12-22 | buy milk')
  expect(due('monitor the build')).toBe('- 2026-12-22 | monitor the build')
  expect(due('5 lemons')).toBe('- 2026-12-22 | 5 lemons')
  expect(due('12am turn into a pumpkin')).toBe('- 2026-12-22 00:00 | turn into a pumpkin')
  expect(due('tomorrow')).toBeUndefined()
  expect(due('25:00 nope')).toBeUndefined()
})

test('/due makes the list when there is none, and /done finishes it', async ($, on) => {
  const { file, run } = await withFile($, on, '')
  expect(await run('2027-02-05 water the tulips', 'due')).toBe('Added: water the tulips, Fri 5 Feb')
  expect(file.text).toBe('## Due soon\n- 2027-02-05 | water the tulips\n')
  await run('2027-02-04 5pm feed the cat', 'due')
  expect(await run('1')).toMatch(/^Done: feed the cat ✿ 1 today/)
  expect(file.text).toBe('## Due soon\n- 2027-02-05 | water the tulips\n')
})

test('on Windows, where HOME is not set, it still finds your list', async ($, on) => {
  const seen: string[] = []
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\Users\\me' })
  on('command.register', () => ({ value: { command: 'deadlines' } }))
  on('fs.read', (_: unknown, e: any) => { seen.push(JSON.stringify(e)); return { value: NOW_MD.replaceAll('\n', '\r\n') } })
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: {} }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(seen.join(' ')).toContain('Users')
  expect(seen.join(' ')).not.toContain('undefined')
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Photos/ }))?.text).toBe('⏰ due in 12h  Tue 22 Dec 23:59  Photos to the studio')
  await ui.unmount()
})
