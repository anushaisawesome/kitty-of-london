export type Deadline = { due: number; when: string; text: string }

declare module 'claude-code' {
  interface PluginState {
    'deadline-band': { items: Shaped<Deadline[]> }
  }
}
