import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Deadline } from '../types'

const HEADER = '## Due soon'
const HOUR = 3_600_000
const WINDOW = 48 * HOUR
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LINE = /^-\s*(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2}))?\s*\|\s*(.+)$/

const items = atom({ plugin: 'deadline-band', key: 'items' } as const, [], { shape: 'items-1' })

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
    found.push({ due: at.getTime(), when, text: (text ?? '').trim() })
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

// Your deadlines file: DEADLINES_FILE if you set it, otherwise ~/.claude/deadlines.md.
async function deadlinesFile($: EngineInterface): Promise<string> {
  return (await $.env.get('DEADLINES_FILE')) || `${await $.env.get('HOME')}/.claude/deadlines.md`
}

async function load($: EngineInterface): Promise<void> {
  try {
    const list = parse(await $.fs.read(await deadlinesFile($)))
    await update($, items, () => list)
  } catch {
    // file missing or unreadable: keep the last list.
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'deadlines', description: 'List every deadline in your deadlines file' })
    await load($)
    $.clock.every(5 * 60 * 1000, () => load($))
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    await load($)
    return next(e)
  })

  on('command.run', { command: 'deadlines' }, async $ => {
    await load($)
    const now = await $.clock.now()
    const list = await read($, items)
    if (list.length === 0) return { text: 'No deadlines in your deadlines file (~/.claude/deadlines.md).' }
    return { text: list.map(one => `${one.when} · ${describe(one.due - now)} · ${one.text}`).join('\n') }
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
              <Text color={one.left < 12 * HOUR ? 'error' : one.left < 24 * HOUR ? 'warning' : 'claude'} bold>⏰ {one.count.padEnd(countWidth)}</Text>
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
