import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Deadline, Finished } from '../types'

const HEADER = '## Due soon'
const HOUR = 3_600_000
const WINDOW = 48 * HOUR
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LINE = /^-\s*(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2}))?\s*\|\s*(.+)$/

const items = atom({ plugin: 'deadline-band', key: 'items' } as const, [], { shape: 'items-2' })
const finished = atom({ plugin: 'deadline-band', key: 'finished' } as const, { count: 0, today: 0, last: '' } as Finished)

// Reads the "## Due soon" section of your deadlines file: one `- YYYY-MM-DD HH:MM | what` per line.
export function parse(markdown: string): Deadline[] {
  const start = markdown.indexOf(HEADER)
  if (start < 0) return []
  const rest = markdown.slice(start + HEADER.length)
  const end = rest.search(/\n## /)
  const section = end < 0 ? rest : rest.slice(0, end)
  const found: Deadline[] = []
  for (const raw of section.split('\n')) {
    const m = LINE.exec(raw.trim())
    if (!m) continue
    const [, y, mo, d, h, mi, text] = m
    const hasTime = h !== undefined
    const at = new Date(Number(y), Number(mo) - 1, Number(d), hasTime ? Number(h) : 23, hasTime ? Number(mi) : 59)
    const when = `${DAYS[at.getDay()]} ${at.getDate()} ${MONTHS[at.getMonth()]}${hasTime ? ` ${h.padStart(2, '0')}:${mi}` : ''}`
    found.push({ due: at.getTime(), when, text: (text ?? '').trim(), raw: raw.trim() })
  }
  return found.sort((a, b) => a.due - b.due)
}

export function describe(ms: number): string {
  if (ms < 0) {
    const late = Math.round(-ms / HOUR)
    return late < 1 ? 'just passed' : `overdue by ${late}h`
  }
  const hours = Math.round(ms / HOUR)
  return hours < 1 ? 'due in under 1h' : `due in ${hours}h`
}

// One line per deadline: the first sentence is the thing itself, the rest is notes
// (/deadlines and the timeline pane show those).
export function headline(text: string): string {
  const cut = text.search(/\.\s/)
  return cut < 0 ? text : text.slice(0, cut)
}

const MOST = 3 // deadlines shown at once
const BOXED_FROM = 12 // rows the band needs before the outline fits above the garden

// Your home folder. Windows keeps it under another name.
const homeOf = async ($: EngineInterface) => (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))

// Your deadlines file: DEADLINES_FILE if you set it, otherwise ~/.claude/deadlines.md.
async function deadlinesFile($: EngineInterface): Promise<string> {
  return (await $.env.get('DEADLINES_FILE')) || `${await homeOf($)}/.claude/deadlines.md`
}

// Two lines are the same thing reworded or moved to another day when they share
// at least half of the shorter one's longer words.
const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [])
function isSameThing(a: Deadline, b: Deadline): boolean {
  if (a.text === b.text) return true
  const x = words(a.text), y = words(b.text), least = Math.min(x.size, y.size)
  return least > 0 && [...x].filter(w => y.has(w)).length >= least / 2
}

// What was crossed off between two looks at the list: lines that are gone, unless
// they were only edited. Things over a week late are a tidy-up, not a finish.
export function crossedOff(before: readonly Deadline[], after: readonly Deadline[], now: number): Deadline[] {
  const added = after.filter(one => !before.some(b => b.raw === one.raw))
  return before.filter(one => !after.some(a => a.raw === one.raw) && now - one.due < 7 * 24 * HOUR && !added.some(a => isSameThing(a, one)))
}

type Day = { day: string; done: string[] }
const dayOf = (ms: number) => new Date(ms).toDateString()

// Counts it once for the day, whichever session saw it, and tells the kitty.
async function celebrate($: EngineInterface, things: readonly { key: string; what: string }[]): Promise<number> {
  const day = dayOf(await $.clock.now()), kept = (await $.store.get('day')) as Day | undefined
  const done = kept?.day === day ? [...kept.done] : []
  for (const { key } of things) if (!done.includes(key)) done.push(key)
  await $.store.set('day', { day, done })
  await update($, finished, f => ({ count: f.count + things.length, today: done.length, last: things[things.length - 1]?.what ?? f.last }))
  return done.length
}

// The theme's own pink with Lunar Pink or Pastel Pink on. Every other theme's main
// colour is something else, so this brings a pink that reads on dark and light.
let rose = 'claude'
async function readTheme($: EngineInterface): Promise<void> {
  let settings = ''
  try { settings = await $.fs.read(`${await homeOf($)}/.claude/settings.json`) } catch { /* no settings yet */ }
  const isOurs = /"theme"\s*:\s*"[^"]*(lunar|pastel)-pink"/.test(settings)
  rose = isOurs ? 'claude' : '#e0559f'
}

async function load($: EngineInterface): Promise<void> {
  await readTheme($)
  let markdown = ''
  try { markdown = await $.fs.read(await deadlinesFile($)) } catch { return } // missing or unreadable: keep the last list
  if (!markdown.includes(HEADER)) return // half written, or not a list
  const list = parse(markdown)
  // The list as any session last saw it, so what was crossed off in between counts too.
  const before = ((await $.store.get('seen')) as Deadline[] | undefined) ?? list
  await $.store.set('seen', list)
  const mine = await read($, items)
  await update($, items, () => list)
  const now = await $.clock.now()
  const gone = crossedOff(mine.length > 0 ? mine : before, list, now)
  if (gone.length === 0) return
  const today = await celebrate($, gone.map(one => ({ key: one.raw, what: headline(one.text) })))
  $.ui.toast(`Done: ${gone.map(one => headline(one.text)).join(', ')} ✿ ${today} today`)
}

// `/due fri 5pm call the bank`: the day, then the time, then the thing. No day means
// today, no time means the end of the day. Undefined when there is no thing.
export function dueLine(said: string, now: number): string | undefined {
  let rest = said.trim()
  const at = new Date(now), pad = (n: number) => String(n).padStart(2, '0')
  const take = (pattern: RegExp) => { const m = pattern.exec(rest); if (m) rest = rest.slice(m[0].length).trim(); return m }
  const iso = take(/^(\d{4})-(\d{1,2})-(\d{1,2})(?=\s|$)/), word = iso ? null : take(/^(today|tonight|tomorrow|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*day|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)(?=\s|$)/i)
  const day = word?.[1]?.toLowerCase()
  const date = iso || word ? null : take(/^(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?=\s|$)/i)
  if (iso) at.setFullYear(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
  else if (day === 'tomorrow') at.setDate(at.getDate() + 1)
  else if (day && !day.startsWith('to')) at.setDate(at.getDate() + ((DAYS.findIndex(d => day.startsWith(d.toLowerCase())) - at.getDay() + 7) % 7))
  else if (date) {
    at.setMonth(MONTHS.findIndex(m => m.toLowerCase() === date[2]?.toLowerCase()), Number(date[1]))
    if (at.getTime() < now - 24 * HOUR) at.setFullYear(at.getFullYear() + 1)
  }
  const clock = take(/^(?:at\s+)?(\d{1,2}):(\d{2})\s*(am|pm)?(?=\s|$)/i) ?? take(/^(?:at\s+)?(\d{1,2})()\s*(am|pm)(?=\s|$)/i)
  let time = ''
  if (clock) {
    const half = clock[3]?.toLowerCase(), hour = half ? (Number(clock[1]) % 12) + (half === 'pm' ? 12 : 0) : Number(clock[1])
    if (hour > 23 || Number(clock[2] || 0) > 59) return undefined
    time = ` ${pad(hour)}:${clock[2] || '00'}`
  }
  rest = rest.replace(/\s+/g, ' ')
  return rest ? `- ${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}${time} | ${rest}` : undefined
}

// Puts a line at the top of the list, making the file or the list if there isn't one.
async function addLine($: EngineInterface, raw: string): Promise<void> {
  const file = await deadlinesFile($)
  const text = (await $.fs.exists(file)) ? await $.fs.read(file) : ''
  const lines = text.split('\n'), header = lines.findIndex(l => l.startsWith(HEADER))
  if (header < 0) return $.fs.write(file, `${HEADER}\n${raw}\n${text ? `\n${text}` : ''}`)
  const first = lines.findIndex((l, i) => i > header && (LINE.test(l.trim()) || l.startsWith('## ')))
  lines.splice(first < 0 ? header + 1 : first, 0, raw)
  await $.fs.write(file, lines.join('\n'))
}

// Takes one line out of the file, leaving the rest as it was.
async function takeOut($: EngineInterface, one: Deadline): Promise<boolean> {
  const file = await deadlinesFile($), lines = (await $.fs.read(file)).split('\n')
  const at = lines.findIndex(l => l.trim() === one.raw)
  if (at < 0) return false
  lines.splice(at, 1)
  await $.fs.write(file, lines.join('\n'))
  await $.store.set('undo', one.raw)
  return true
}

async function putBack($: EngineInterface): Promise<string> {
  const raw = (await $.store.get('undo')) as string | undefined
  if (!raw) return 'Nothing to put back.'
  await addLine($, raw)
  await $.store.delete('undo')
  const day = (await $.store.get('day')) as Day | undefined
  if (day) await $.store.set('day', { ...day, done: day.done.filter(key => key !== raw) })
  await load($)
  return `Back on the list: ${raw.replace(/^-\s*/, '')}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'deadlines', description: 'List every deadline in your deadlines file' })
    await $.command.register({ name: 'due', description: 'Add a deadline: /due fri 5pm call the bank' })
    await $.command.register({ name: 'done', description: 'Cross something off: /done 2 (its number in /deadlines), /done called the bank (anything else), /done undo' })
    await load($)
    $.clock.every(5 * 60 * 1000, () => load($))
    $.clock.every(5000, async () => { if ((await read($, items)).length === 0) await load($) }) // /clear empties it
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    await load($)
    return next(e)
  })

  // Claude often crosses things off for you, so look again when it finishes.
  on('turn.complete', async ($, e, next) => {
    await load($)
    return next(e)
  })

  on('command.run', { command: 'due' }, async ($, e) => {
    const raw = dueLine(e.args, await $.clock.now()), one = raw ? parse(`${HEADER}\n${raw}`)[0] : undefined
    if (!raw || !one) return { text: 'Say when, then what: /due fri 5pm call the bank, /due tomorrow water the tulips, /due 3 feb 17:00 send the photos' }
    await addLine($, raw)
    await load($)
    return { text: `Added: ${one.text}, ${one.when}` }
  })

  on('command.run', { command: 'done' }, async ($, e) => {
    await load($)
    const word = e.args.trim(), list = await read($, items)
    if (word === 'undo') return { text: await putBack($) }
    if (word === '') {
      const open = list.map((one, i) => `${i + 1}. ${headline(one.text)}`).join('\n')
      return { text: `${open || 'Nothing on the list. Add something with /due.'}\n\n/done 1 crosses off the first one. /done and a few words counts anything else.` }
    }
    let what = word
    if (/^\d+$/.test(word)) {
      const one = list[Number(word) - 1]
      if (!one) return { text: `There is no number ${word} on the list.` }
      what = headline(one.text)
      if (!(await takeOut($, one))) return { text: 'That line just changed in the file. Try /done again.' }
      const rest = list.filter(o => o !== one)
      await update($, items, () => rest) // so the next look doesn't count it twice
      await $.store.set('seen', rest)
      const today = await celebrate($, [{ key: one.raw, what }])
      return { text: `Done: ${what} ✿ ${today} today. (/done undo puts it back)` }
    }
    const today = await celebrate($, [{ key: word, what }])
    return { text: `Done: ${what} ✿ ${today} today` }
  })

  on('command.run', { command: 'deadlines' }, async $ => {
    await load($)
    const now = await $.clock.now()
    const list = await read($, items)
    if (list.length === 0) return { text: 'No deadlines in your deadlines file (~/.claude/deadlines.md).' }
    return { text: list.map((one, i) => `${i + 1}. ${one.when} · ${describe(one.due - now)} · ${one.text}`).join('\n') }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const now = await $.clock.now()
    const soon = (await read($, items)).filter(one => one.due - now <= WINDOW && now - one.due <= WINDOW)
    if (soon.length === 0) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const shown = soon.slice(0, MOST).map(one => ({ ...one, left: one.due - now, count: describe(one.due - now), what: headline(one.text) }))
    const extra = soon.length - shown.length
    const countWidth = Math.max(...shown.map(one => one.count.length))
    const whenWidth = Math.max(...shown.map(one => one.when.length))
    const isBoxed = e.props.maxRows >= BOXED_FROM
    // Clock, two gaps, and the outline with its padding.
    const wanted = Math.max(...shown.map(one => one.what.length)) + countWidth + whenWidth + 7 + (isBoxed ? 4 : 0)
    const frame = isBoxed ? ({ borderStyle: 'round', borderColor: '#8f3f73', paddingX: 1 } as const) : {}
    // The blank row below keeps the words clear of whatever stands under them (the garden).
    return (
      <Box flexDirection="column" marginBottom={e.props.maxRows >= 6 ? 1 : 0}>
        <Box flexDirection="column" width={Math.min(wanted, e.props.bodyColumns)} {...frame}>
          {shown.map(one => (
            <Text key={`${one.due}-${one.text}`} wrap="truncate-end">
              <Text color={one.left < 12 * HOUR ? 'error' : one.left < 24 * HOUR ? 'warning' : rose} bold>⏰ {one.count.padEnd(countWidth)}</Text>
              <Text color="inactive">{`  ${one.when.padEnd(whenWidth)}  `}</Text>
              <Text color="text">{one.what}</Text>
            </Text>
          ))}
          {extra > 0 ? <Text color="inactive">{`   and ${extra} more, /deadlines shows them all`}</Text> : null}
        </Box>
      </Box>
    )
  })
}
