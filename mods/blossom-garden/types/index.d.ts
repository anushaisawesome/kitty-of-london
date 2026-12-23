/** One stretch of characters in one colour. */
export type Run = { t: string; c?: string }
/** What the kitty (the kitty-walk mod) shares, so the garden can draw her beside it. */
export type KittySprite = { x: number; rows: Run[][]; lane: number }

declare module 'claude-code' {
  interface PluginState {
    'blossom-garden': { frame: number; isHidden: boolean }
  }
}
