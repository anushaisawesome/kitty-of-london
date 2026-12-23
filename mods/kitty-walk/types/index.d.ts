/** One stretch of characters in one colour. */
export type Run = { t: string; c?: string }
/**
 * This frame of the kitty, shared so the garden (the blossom-garden mod) can draw
 * her upper rows in its own band rows: `rows` go in the band with their left edge
 * at column `x`, `foot` stands on the bar and hangs over it, and `lane` is how
 * many columns at the right end are hers.
 */
export type Sprite = { x: number; rows: Run[][]; foot: Run[][]; lane: number }

/** What the deadline-band mod shares when something is crossed off. */
export type Finished = { count: number; today: number; last: string }

declare module 'claude-code' {
  interface PluginState {
    'kitty-walk': { sprite: Sprite; isHidden: boolean }
  }
}
