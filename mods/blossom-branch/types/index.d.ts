declare module 'claude-code' {
  interface PluginState {
    'blossom-branch': { frame: number; isHidden: boolean }
  }
}
export type Frame = number
