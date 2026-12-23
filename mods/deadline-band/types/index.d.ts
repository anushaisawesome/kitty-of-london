/** `raw` is the line as it stands in the file. */
export type Deadline = { due: number; when: string; text: string; raw: string }
/**
 * What got crossed off, shared so the kitty (the kitty-walk mod) can have a treat:
 * `count` goes up by one for each thing in this session, `today` is the day's
 * total over every session, `last` is the latest one's words.
 */
export type Finished = { count: number; today: number; last: string }

declare module 'claude-code' {
  interface PluginState {
    'deadline-band': { items: Shaped<Deadline[]>; finished: Finished }
  }
}
