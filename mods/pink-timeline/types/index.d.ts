export type Deadline = { due: number; when: string; text: string; notes: string }
export type Slot = { mark: string; text: string }
export type Timeline = { due: Deadline[]; slotsTitle: string; slots: Slot[]; isRead: boolean }

declare module 'claude-code' {
  interface PluginState {
    'pink-timeline': { timeline: Shaped<Timeline> }
  }
}
