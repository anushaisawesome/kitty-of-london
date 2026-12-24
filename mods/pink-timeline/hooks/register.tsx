import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Deadline, Slot, Timeline } from '../types'

// A pink pane beside the chat: every dated deadline in your deadlines file's "## Due soon"
// list with a countdown, then the "## Now: ..." slots. Read-only: it never
// writes to the file. /timeline opens or closes it, and it remembers.

const PANE = 'timeline'
const TITLE = '✿ timeline'
const HOUR = 3_600_000
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const LINE = /^-\s*(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2}))?\s*\|\s*(.+)$/

const EMPTY: Timeline = { due: [], slotsTitle: '', slots: [], isRead: false }
const timeline = atom({ plugin: 'pink-timeline', key: 'timeline' } as const, EMPTY, { shape: 'timeline-1' })

function section(md: string, heading: string): { title: string; lines: string[] } | null {
  const at = md.search(new RegExp(`^## ${heading}`, 'm'))
  if (at < 0) return null
  const rest = md.slice(at)
  const nl = rest.indexOf('\n')
  const title = rest.slice(3, nl < 0 ? undefined : nl).trim()
  const body = nl < 0 ? '' : rest.slice(nl + 1)
  const end = body.search(/^## /m)
  return { title, lines: (end < 0 ? body : body.slice(0, end)).split('\n').map(l => l.trim()).filter(Boolean) }
}

export function parse(md: string): Timeline {
  const due: Deadline[] = []
  for (const raw of section(md, 'Due soon')?.lines ?? []) {
    const m = LINE.exec(raw)
    if (!m) continue
    const [, y, mo, d, h, mi, text = ''] = m
    const hasTime = h !== undefined && mi !== undefined
    const at = new Date(Number(y), Number(mo) - 1, Number(d), hasTime ? Number(h) : 23, hasTime ? Number(mi) : 59)
    const when = `${DAYS[at.getDay()]} ${at.getDate()} ${MONTHS[at.getMonth()]}${hasTime ? ` ${h.padStart(2, '0')}:${mi}` : ''}`
    // The first sentence is the thing itself; anything after it is a note.
    const cut = text.search(/\.\s/)
    due.push({ due: at.getTime(), when, text: (cut < 0 ? text : text.slice(0, cut + 1)).trim(), notes: cut < 0 ? '' : text.slice(cut + 2).trim() })
  }
  due.sort((a, b) => a.due - b.due)

  const now = section(md, 'Now')
  const slots: Slot[] = (now?.lines ?? []).map(line => {
    const m = /^(\d+)\.\s+(.*)$/.exec(line)
    return m ? { mark: m[1] ?? '', text: m[2] ?? '' } : { mark: '', text: line.replace(/^[-*]\s*/, '') }
  })
  const slotsTitle = (now?.title ?? '').replace(/^Now:\s*/i, 'now · ').replace(/\s*\(.*\)\s*$/, '')
  return { due, slotsTitle, slots, isRead: true }
}

export function countdown(ms: number): string {
  const a = Math.abs(ms)
  const d = Math.floor(a / (24 * HOUR))
  const h = Math.round((a % (24 * HOUR)) / HOUR)
  const span = d > 0 ? `${d}d ${h}h` : a < HOUR ? `${Math.max(1, Math.round(a / 60_000))}m` : `${Math.round(a / HOUR)}h`
  return ms < 0 ? `${span} late` : `in ${span}`
}

// Your home folder. Windows keeps it under another name.
const homeOf = async ($: EngineInterface) => (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))

// Your deadlines file: DEADLINES_FILE if you set it, otherwise ~/.claude/deadlines.md.
async function deadlinesFile($: EngineInterface): Promise<string> {
  return (await $.env.get('DEADLINES_FILE')) || `${await homeOf($)}/.claude/deadlines.md`
}

// The theme's own pink with Lunar Pink or Pastel Pink on. Every other theme's main
// colour is something else, so this brings a pink that reads on dark and light.
let rose = 'claude', isOurs = true
async function readTheme($: EngineInterface): Promise<void> {
  let settings = ''
  try { settings = await $.fs.read(`${await homeOf($)}/.claude/settings.json`) } catch { /* no settings yet */ }
  isOurs = /"theme"\s*:\s*"[^"]*(lunar|pastel)-pink"/.test(settings)
  rose = isOurs ? 'claude' : '#e0559f'
}

async function load($: EngineInterface): Promise<void> {
  await readTheme($)
  try {
    const got = parse(await $.fs.read(await deadlinesFile($)))
    await update($, timeline, () => got)
  } catch {
    // file missing or unreadable: keep what was shown.
  }
}

async function isOpen($: EngineInterface): Promise<boolean> {
  return (await $.ui.panes()).some(p => p.id === PANE)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'timeline', description: 'Open or close the pink timeline pane (your deadlines and what you are on now)' })
    await load($)
    $.clock.every(2 * 60_000, () => load($))
    $.clock.every(5000, async () => { if (!(await read($, timeline)).isRead) await load($) }) // /clear empties it
    if ((await $.store.get('isOpen')) === true) void $.ui.open({ id: PANE, title: TITLE })
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    void load($)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'timeline' }, async $ => {
    if (await isOpen($)) {
      await $.ui.close({ id: PANE })
      await $.store.set('isOpen', false)
      return { text: 'Timeline closed. /timeline opens it again.' }
    }
    await load($)
    const opened = await $.ui.open({ id: PANE, title: TITLE })
    await $.store.set('isOpen', true)
    return { text: opened.isPlaced ? 'Timeline open ✿' : 'Timeline is waiting for a wider window ✿' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const tl = await read($, timeline)
    const now = await $.clock.now()
    const date = new Date(now)
    const stamp = `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" justifyContent="space-between">
          <Text color={rose} bold>✿ timeline</Text>
          <Text color="subtle">{stamp}</Text>
        </Box>

        {!tl.isRead && <Text color="subtle">Can't read ~/.claude/deadlines.md yet.</Text>}

        <Box flexDirection="column">
          <Text color={isOurs ? 'claudeShimmer' : rose}>due soon</Text>
          {tl.isRead && tl.due.length === 0 && <Text color="subtle">  nothing dated ✧</Text>}
          {tl.due.map(one => {
            const left = one.due - now
            const color = left < 0 ? 'error' : left < 24 * HOUR ? 'warning' : left < 72 * HOUR ? rose : 'suggestion'
            return (
              <Box key={`${one.due}-${one.text}`} flexDirection="column" marginTop={1}>
                <Text color={color}>● {countdown(left)} · {one.when}</Text>
                <Text color="text">  {one.text}</Text>
                {one.notes !== '' && <Text color="subtle" italic wrap="truncate-end">  {one.notes}</Text>}
              </Box>
            )
          })}
        </Box>

        {tl.slotsTitle !== '' && (
          <Box flexDirection="column">
            <Text color={isOurs ? 'claudeShimmer' : rose}>{tl.slotsTitle}</Text>
            {tl.slots.map((slot, i) =>
              slot.mark !== '' ? (
                <Box key={`s${i}`} flexDirection="row" marginTop={1}>
                  <Text color={rose} bold>{slot.mark}  </Text>
                  <Text color="text">{slot.text}</Text>
                </Box>
              ) : (
                <Box key={`s${i}`} marginTop={i > 0 && tl.slots[i - 1]?.mark !== '' ? 1 : 0}>
                  <Text color="subtle" italic>{slot.text}</Text>
                </Box>
              ),
            )}
          </Box>
        )}

        <Text color="success" dimColor>──<Text color={rose}>✿</Text>───<Text color={isOurs ? 'claudeShimmer' : rose}>❀</Text>──<Text color={rose}>✿</Text>─╴</Text>
      </Box>
    )
  })
}
