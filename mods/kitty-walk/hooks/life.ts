import { REST } from './cat'
import type { PawMove, Pose, Rig } from './cat'

// What she does and when: her routine (nap, yawn, stretch, stroll, sit, paw) and
// the small signs of life in between (a tail swish, a slow blink, an ear flick, a
// glance, her breathing). One tick is 120 ms.

export const TICK_MS = 120
const secs = (s: number) => Math.round(s * 1000 / TICK_MS)
const between = (a: number, b: number) => secs(a + Math.random() * (b - a))

type Step = { pose: Pose; ticks: number; dir?: 1 | -1; walkTo?: 'spot' | 'home' | 'away'; turn?: number; eyes?: Rig['eyes']; deep?: number; mouth?: number; move?: PawMove; out?: number; fish?: number; isFalling?: boolean; lean?: number; hasHeart?: boolean; held?: number; wag?: number; puff?: number; crumb?: number; lick?: boolean }
type Quirk = { kind: 'swish' | 'flick' | 'blink' | 'ear' | 'glance'; age: number; side: 1 | -1; hold: number }

// Her paw tricks, in the order /kitty paw shows them. On her own she mostly
// reaches, waves now and then, and keeps the other two as a surprise.
const MOVES: readonly PawMove[] = ['reach', 'wave', 'both', 'shy']
const pick = (): PawMove => { const n = Math.random(); return n < 0.45 ? 'reach' : n < 0.75 ? 'wave' : n < 0.9 ? 'shy' : 'both' }

const JOINTS = 8
// The bend of each tail joint, `age` ticks into a swish: it starts at the base,
// runs out to the tip, swings back once more softly and settles.
export function swish(age: number, side: number, isFlick: boolean): number[] {
  return Array.from({ length: JOINTS }, (_, i) => {
    if (isFlick) { // only the tip
      const p = (age - (i - 5)) / 9
      return i < 5 || p <= 0 || p >= 1 ? 0 : side * 0.5 * Math.sin(p * Math.PI * 2) * (1 - p * 0.5)
    }
    const p = (age - i * 1.3) / 20
    return p <= 0 || p >= 1 ? 0 : side * (0.1 + i * 0.022) * Math.sin(p * Math.PI * 3) * (1 - p * 0.75)
  })
}
const LENGTH = { swish: 31, flick: 13, blink: 6, ear: 7, glance: 0 } as const

export class Life {
  x2 = -1 // where she stands, in half characters; -1: not placed yet
  dir: 1 | -1 = -1
  isWorking = false
  range = { lo: 0, hi: 0 } // characters
  private queue: Step[] = []
  private cur: Step = { pose: 'nap', ticks: Infinity, eyes: 'shut' }
  private left = 0
  private age = 0 // ticks in this step
  private wait = secs(20)
  private spot = 0
  private stride = 0
  private shown = 0 // paw tricks asked for so far
  private quirk: Quirk | null = null
  private next = { swish: between(2, 5), blink: between(2, 5), ear: between(5, 12), glance: between(6, 14) }

  get pose(): Pose { return this.cur.pose }
  get isAsleep(): boolean { return this.cur.pose === 'nap' && this.cur.eyes === 'shut' && !this.cur.mouth }

  private begin(step: Step): void {
    this.cur = step
    this.left = step.ticks
    this.age = 0
    if (step.dir) this.dir = step.dir
    if (this.quirk?.kind === 'glance') this.quirk = null
  }

  nap(): void {
    this.begin({ pose: 'nap', ticks: Infinity, eyes: 'shut' })
    this.wait = between(90, 180)
  }

  wake(): void {
    const { lo, hi } = this.range
    this.spot = lo + Math.floor(Math.random() * Math.max(1, (hi - lo) * 0.6))
    const paws: Step[] = Math.random() < 0.4 ? [...this.pawUp(pick()), { pose: 'sit', ticks: secs(6), dir: 1 }] : []
    const out: Step[] = Math.random() < 0.35 ? this.scamper() : [
      { pose: 'walk', ticks: Infinity, dir: -1, walkTo: 'spot' },
      { pose: 'stand', ticks: secs(1.2), dir: 1 },
      { pose: 'stand', ticks: secs(0.8), dir: 1, eyes: 'happy' },
    ]
    this.queue = [
      { pose: 'nap', ticks: secs(1.3), eyes: 'shut', mouth: 1 },
      ...this.stretch(),
      { pose: 'stand', ticks: secs(1.6) },
      ...out,
      { pose: 'sit', ticks: between(22, 34), dir: 1 },
      ...paws,
      ...this.stretch(),
      { pose: 'walk', ticks: Infinity, dir: 1, walkTo: 'home' },
      { pose: 'stand', ticks: secs(1.3), dir: 1 },
    ]
    const first = this.queue.shift()
    if (first) this.begin(first)
  }

  // A burst of energy: there and back along the bar, then a skid into a sit.
  run(): void {
    this.queue = [
      ...this.scamper(),
      { pose: 'sit', ticks: secs(1.4), dir: 1, eyes: 'happy' },
      { pose: 'sit', ticks: between(14, 22), dir: 1 },
      { pose: 'walk', ticks: Infinity, dir: 1, walkTo: 'home' },
      { pose: 'stand', ticks: secs(1.3), dir: 1 },
    ]
    this.begin({ pose: 'stand', ticks: secs(0.4) })
  }

  private scamper(): Step[] {
    const dash = (walkTo: 'away' | 'home'): Step[] => [{ pose: 'run', ticks: Infinity, walkTo }, { pose: 'skid', ticks: 5 }]
    return [...dash('away'), ...dash('home'), ...dash('away')]
  }

  get isEating(): boolean { return [this.cur, ...this.queue].some(s => s.fish !== undefined || s.held !== undefined || s.hasHeart) }

  // Something got done: a treat lands on the bar. She picks it up, turns to you with
  // its tail sticking out, munches it down with full cheeks and slurps the tail in. `n` of them at once, and zoomies after if it's a big day.
  treat(n: number, isBigDay: boolean): void {
    const stand = (ticks: number, more: Partial<Step> = {}): Step => ({ pose: 'stand', ticks, dir: 1, ...more })
    const meal = (): Step[] => [
      stand(6, { fish: 1, isFalling: true }),
      stand(secs(0.7), { fish: 1 }),
      stand(1, { fish: 1, lean: 2 }),
      stand(3, { fish: 1, lean: 4, eyes: 'happy' }),
      stand(2, { turn: 0.35, held: 10 }), stand(2, { turn: 0.7, held: 10 }),
      stand(secs(0.9), { turn: 1, held: 10 }), // look what I got
      ...[8, 5, 3].flatMap(held => [ // munch munch munch
        stand(2, { turn: 1, held: held + 2, eyes: 'happy', wag: 4 }),
        ...[1, 2, 1, 2].map((puff, i) => stand(2, { turn: 1, held, eyes: 'happy', puff, crumb: i < 3 ? 1 + i : 0 })),
      ]),
      stand(4, { turn: 1, held: 3 }), // only the tail left
      stand(2, { turn: 1, held: 3, wag: 4, eyes: 'shut' }), stand(1, { turn: 1, held: 2, wag: 4, eyes: 'shut' }), // gone
      ...[3, 0, 3, 0, 3].map(puff => stand(2, { turn: 1, held: 0, eyes: 'shut', puff })),
      stand(3, { turn: 1 }),
      stand(4, { turn: 1, lick: true, eyes: 'happy' }), stand(2, { turn: 1, eyes: 'happy' }),
    ]
    const after: Step[] = isBigDay ? this.scamper() : []
    this.queue = [
      ...Array.from({ length: Math.max(1, Math.min(3, n)) }, meal).flat(),
      stand(secs(2.4), { turn: 1, eyes: 'happy', hasHeart: true }),
      ...after,
      { pose: 'sit', ticks: secs(1.4), dir: 1, eyes: 'happy' },
      { pose: 'sit', ticks: between(14, 22), dir: 1 },
      { pose: 'walk', ticks: Infinity, dir: 1, walkTo: 'home' },
      stand(secs(1.3)),
    ]
    this.begin(this.isAsleep ? { pose: 'nap', ticks: secs(0.7), eyes: 'half', mouth: 0 } : stand(secs(0.4)))
  }

  // Up comes the paw, right where she is: the next trick each time.
  paw(): void {
    const move = MOVES[this.shown++ % MOVES.length] ?? 'reach'
    this.queue = [
      ...this.pawUp(move),
      { pose: 'sit', ticks: secs(1.2), dir: 1, eyes: 'happy' },
      { pose: 'sit', ticks: between(14, 22), dir: 1 },
      { pose: 'walk', ticks: Infinity, dir: 1, walkTo: 'home' },
    ]
    this.begin({ pose: 'stand', ticks: secs(0.5), dir: 1 })
  }

  // A paw comes up, pats or waves, and goes back down. She reaches and waves from
  // her sit; for the other two she turns to face you first.
  private pawUp(move: PawMove): Step[] {
    const up: Step[] = [
      { pose: 'paw', move, out: 0, ticks: 2, dir: 1 },
      { pose: 'paw', move, out: 1, ticks: secs(5), dir: 1 },
      { pose: 'paw', move, out: 0, ticks: 2, dir: 1 },
    ]
    if (move === 'reach' || move === 'wave') return [{ pose: 'sit', ticks: secs(1.2), dir: 1 }, ...up]
    return [
      { pose: 'stand', ticks: 2, dir: 1, turn: 0.35 },
      { pose: 'stand', ticks: 2, dir: 1, turn: 0.7 },
      { pose: 'stand', ticks: secs(1), dir: 1, turn: 1 },
      ...up,
      { pose: 'stand', ticks: secs(0.6), dir: 1, turn: 1 },
    ]
  }

  private stretch(): Step[] {
    return [
      { pose: 'stretch', ticks: secs(0.4), dir: 1, deep: 0 },
      { pose: 'stretch', ticks: secs(0.3), dir: 1, deep: 0.5, eyes: 'half' },
      { pose: 'stretch', ticks: secs(1.7), dir: 1, deep: 1, eyes: 'shut' },
      { pose: 'stretch', ticks: secs(0.4), dir: 1, deep: 0.5, eyes: 'half' },
    ]
  }

  // One tick on.
  advance(): void {
    this.age += 1
    const lo = this.range.lo * 2, hi = this.range.hi * 2
    if (this.x2 < 0 || this.x2 > hi) this.x2 = hi
    if (this.x2 < lo) this.x2 = lo // the window changed shape
    this.fidget()
    if (this.isAsleep) {
      this.wait -= 1
      if (this.isWorking || this.wait <= 0) this.wake()
      return
    }
    if (this.cur.walkTo) {
      const { walkTo } = this.cur, isRun = this.cur.pose === 'run'
      const slide = isRun ? 6 : 0 // a run leaves room for the skid
      const target = walkTo === 'home' ? Math.max(lo, hi - slide) : walkTo === 'away' ? Math.min(hi, lo + slide) : Math.max(lo, Math.min(hi, this.spot * 2))
      const far = target - this.x2
      if (Math.abs(far) > (isRun ? 1 : 0)) {
        this.dir = far > 0 ? 1 : -1
        this.x2 += this.dir * (isRun ? Math.min(3, Math.abs(far)) : 1)
        this.stride += 1
        return
      }
      this.left = 0
    } else this.left -= 1
    if (this.cur.pose === 'skid') this.x2 = Math.max(lo, Math.min(hi, this.x2 + this.dir * ([3, 2, 1, 0][this.age - 1] ?? 0)))
    if (this.left > 0) return
    const next = this.queue.shift()
    if (next) this.begin(next)
    else if (this.isWorking) this.wake()
    else this.nap()
  }

  // Small movements, at odd intervals and only one at a time.
  private fidget(): void {
    const q = this.quirk
    if (q) {
      q.age += 1
      if (q.age > (LENGTH[q.kind] || q.hold)) this.quirk = null
      return
    }
    const n = this.next
    n.swish -= 1; n.blink -= 1; n.ear -= 1; n.glance -= 1
    const pose = this.cur.pose, isStill = pose === 'sit' || pose === 'stand' || pose === 'paw'
    const start = (kind: Quirk['kind']) => { this.quirk = { kind, age: 0, side: Math.random() < 0.5 ? 1 : -1, hold: between(1.4, 2.8) } }
    if (n.swish <= 0) {
      n.swish = between(3, 7)
      if (isStill) return start(Math.random() < 0.3 ? 'flick' : 'swish')
    }
    if (n.blink <= 0) { n.blink = between(3, 7); if (isStill || pose === 'walk') return start('blink') }
    if (n.ear <= 0) { n.ear = between(7, 16); if (pose === 'nap' || isStill) return start('ear') }
    if (n.glance <= 0) { n.glance = between(8, 18); if (pose === 'sit') return start('glance') }
  }

  // How she is drawn right now.
  rig(): Rig {
    const { pose, eyes = 'open', deep = 0, mouth = 0, turn = 0 } = this.cur, q = this.quirk
    const rig: Rig = { ...REST, pose, eyes, deep, mouth, turn, dir: this.dir, half: (this.x2 & 1) as 0 | 1, step: pose === 'run' ? this.stride % 6 : pose === 'skid' ? this.age % 3 : (this.stride >> 1) % 4 }
    if (pose === 'walk' || pose === 'run' || pose === 'skid') rig.look = 0.5
    if (pose === 'sit' || pose === 'nap' || pose === 'paw') rig.breath = this.age % 34 < 14 ? 1 : 0
    if (pose === 'paw') { // two soft pats and a rest; a wave wiggles, both paws take turns
      const { move = 'reach', out = 1 } = this.cur, beat = this.age % 20
      rig.move = move
      rig.out = out
      rig.pat = !out || this.age < 5 ? 0 : move === 'wave' ? (this.age % 6 < 3 ? 1 : 0) : move === 'both' ? (this.age % 8 < 4 ? 1 : 0) : beat === 6 || beat === 7 || beat === 11 || beat === 12 ? 1 : 0
    }
    if (pose === 'stand') {
      const { fish = 0, isFalling = false, lean = 0, hasHeart = false, held = 0, wag = 0, puff = 0, crumb = 0, lick = false } = this.cur
      Object.assign(rig, { held, wag, puff, crumb, lick })
      rig.fish = fish
      rig.drop = isFalling ? [14, 9, 3, 0, 2, 0][this.age] ?? 0 : 0 // it lands with a small bounce
      rig.lean = lean
      rig.heart = hasHeart ? Math.min(6, 1 + this.age / 3) : 0
    }
    if (!q) return rig
    if (q.kind === 'swish' || q.kind === 'flick') rig.tail = swish(q.age, q.side, q.kind === 'flick')
    if (q.kind === 'blink' && eyes === 'open') rig.eyes = q.age <= 1 || q.age >= 5 ? 'half' : 'shut'
    if (q.kind === 'ear') rig.ear = q.age % 5 < 2 ? q.side : 0
    if (q.kind === 'glance') { rig.look = q.side * (q.age < 2 || q.age > q.hold - 2 ? 0.5 : 1); rig.tilt = q.age > 3 && q.age < q.hold - 3 ? 1 : 0 }
    return rig
  }
}
