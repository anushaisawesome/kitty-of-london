// The kitty herself: a munchkin drawn as dots in braille cells (2 x 4 dots to a
// character). She is drawn afresh for every frame from a few round shapes, so
// her tail, ears, eyes, paws and breath can all move by single dots.
//
// The canvas is 24 characters by 8 rows (48 x 32 dots). Rows 0-4 stand above the
// prompt bar; row 5 lies on the bar's top line, row 6 on the input row and row 7
// on the bottom line: her paws and tail hang there when she sits.

export const COLS = 24
export const ROWS = 8
export const ABOVE = 5 // rows above the bar's line
const W = COLS * 2, H = ROWS * 4, G = ABOVE * 4 // G: the first dot row of the bar's line

export type Eyes = 'open' | 'half' | 'shut' | 'happy'
export type Pose = 'walk' | 'run' | 'skid' | 'stand' | 'stretch' | 'nap' | 'sit' | 'paw'
// reach and wave start from her sit; both and shy from facing you
export type PawMove = 'reach' | 'wave' | 'both' | 'shy'
export type Rig = {
  pose: Pose
  dir: 1 | -1 // 1 faces right
  half: 0 | 1 // a shift of one dot, for smooth walking
  step: number // which part of the stride: 0..3 walking, 0..5 running
  turn: number // standing: 0 side-on .. 1 facing you
  eyes: Eyes
  look: number // -1 .. 1: where her head turns
  tilt: number // 0 or 1: head a little lower on one side
  ear: number // 0 still, -1 left ear flicks, 1 right ear flicks
  breath: 0 | 1 // 1: her back rises a dot
  mouth: number // 0 closed, 1 yawning
  deep: number // 0..1 how far she is into a stretch
  tail: readonly number[] // extra bend of each tail joint, base to tip, in radians
  move: PawMove // which paw trick (pose 'paw')
  out: number // how far her paw is out: 0 lifting, 1 all the way
  pat: number // 1 on the beat of a pat or a wave
  fish: number // standing: how much of her treat is left, 1 whole .. 0 none
  drop: number // how many dots above the bar the treat is
  lean: number // how far she leans over to eat it, in dots
  heart: number // 0 none, then how many dots a heart has risen
  held: number // how much of the fish in her paws is left, in dots: 10 all of it, 3 just the tail
  wag: number // how many dots she lifts the fish to her mouth
  puff: number // full cheeks: 0 none, 1 or 2 one side, 3 both
  crumb: number // 0 none, then how far some crumbs have fallen
  lick: boolean // the tip of her tongue
}
export const REST: Rig = {
  pose: 'stand', dir: 1, half: 0, step: 0, turn: 0, eyes: 'open', look: 0, tilt: 0, ear: 0, breath: 0, mouth: 0, deep: 0, tail: [], move: 'reach', out: 1, pat: 0, fish: 0, drop: 0, lean: 0, heart: 0, held: 0, wag: 0, puff: 0, crumb: 0, lick: false,
}
export type Run = { t: string; c?: string }

// Her build: a small munchkin. A short, deep, plush body; a very large round
// head carried low and forward, almost no neck; tiny feet.
export type Build = { cx: number; rx: number; ry: number; head: number; hx: number; hy: number }
export const BUILD: Build = { cx: 16, rx: 11.8, ry: 6.5, head: 0.97, hx: 30, hy: 10.2 }

// The underside of her paw, dot by dot (the left half; the right mirrors it):
// # fur, . a dark bean. Four toe beans in an arc, evenly apart and clear of the
// pad. PAW is her paw up; NEAR is the same paw held out towards you.
const whole = (half: readonly string[]) => half.map(l => l + [...l].reverse().join(''))
const PAW = whole([
  '   ### ',
  '  #####',
  '  ##..#',
  '  ##..#',
  '#######',
  '#..####',
  '#..###.',
  '#####..',
  ' ###...',
  ' ####.#',
  '  #####',
  '    ###',
])
const NEAR = whole([
  '    ### ',
  '   #####',
  '  ###..#',
  '  ###..#',
  '########',
  '##..####',
  '##..###.',
  '######..',
  ' ####...',
  ' ####...',
  '  ###.##',
  '   #####',
  '     ###',
])
// Her treat, lying on the bar with its head towards her, and a heart for after.
const FISH = ['  ####   #', ' ###### ##', '## #######', '##########', ' ###### ##', '  ####   #']
const HEART = [' # # ', '#####', '#####', ' ### ', '  #  ']
// The same fish in her paws: one character tall, so its colour stays its own.
const HELD = ['  ####   #', '####### ##', '##########', '  ####   #']
const TREAT = 2, LOVE = 3 // dots of their own colour; her fur is 1
// Which drawing of each pose she wears; the others are kept while they are being
// chosen between (A, B or C, in the order of the sheet).
export const LOOK: { sit: 'A' | 'B' | 'C'; stretch: 'A' | 'B' | 'C' } = { sit: 'B', stretch: 'B' }

export function dots(r: Rig, b: Build = BUILD): number[][] {
  const g: number[][] = Array.from({ length: H }, () => Array<number>(W).fill(0))
  const each = (x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => boolean, v: number) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
      const row = g[y]
      if (row) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) if (f(x + 0.5, y + 0.5)) row[x] = v
    }
  }
  // a rounded shape: p = 2 is an ellipse, higher is squarer
  const oval = (cx: number, cy: number, rx: number, ry: number, p = 2, v = 1) =>
    each(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => Math.abs((x - cx) / rx) ** p + Math.abs((y - cy) / ry) ** p <= 1, v)
  const tri = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, v = 1) => {
    const s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry)
    each(Math.min(ax, bx, cx), Math.min(ay, by, cy), Math.max(ax, bx, cx), Math.max(ay, by, cy), (x, y) => {
      const a = s(x, y, ax, ay, bx, by), b = s(x, y, bx, by, cx, cy), c = s(x, y, cx, cy, ax, ay)
      return !((a < 0 || b < 0 || c < 0) && (a > 0 || b > 0 || c > 0))
    }, v)
  }
  const dot = (x: number, y: number, v = 1) => { const row = g[Math.round(y)]; const i = Math.round(x); if (row && i >= 0 && i < W) row[i] = v }
  // the tail: a chain of joints; each bends a bit more than the one before
  const tail = (x: number, y: number, angle: number, bends: readonly number[], len: number, r0: number, r1: number) => {
    let a = angle
    bends.forEach((b, i) => {
      a += b + (r.tail[i] ?? 0)
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len
      const w = r0 + (r1 - r0) * (i / (bends.length - 1))
      for (let k = 0; k <= 4; k++) oval(x + (nx - x) * k / 4, y + (ny - y) * k / 4, w, w)
      x = nx; y = ny
    })
  }

  // Her head: round, full cheeks, small ears set wide, big eyes with a glint.
  const head = (hx: number, hy: number, k = 1) => {
    const rx = 9 * k, ry = 6.9 * k
    oval(hx, hy, rx + 1.4, ry + 1.4, 2.1, 0) // a thin dark line round it, so it sits in front of her body
    for (const s of [-1, 1]) {
      const flick = r.ear === s ? 1 : 0
      // small, set wide and low, tipped outwards
      tri(hx + s * rx * 0.99, hy - ry * 0.16, hx + s * (rx * 0.9 + flick * 1.6), hy - ry - 2.8 * k + flick * 1.6, hx + s * rx * 0.2, hy - ry * 0.84)
    }
    oval(hx, hy, rx, ry, 2.08)
    if (r.puff) for (const [s, on] of [[-1, r.puff & 1], [1, r.puff & 2]] as const) if (on) oval(hx + s * (rx - 2.6), hy + 2.7, 4.6, 3.9)
    const dx = r.look * 1.6, big = k > 1.1 || r.pose === 'paw'
    for (const s of [-1, 1]) {
      const ex = Math.round(hx + s * rx * 0.5 + dx - (r.pose === 'paw' ? 2 : 1)), ey = Math.round(hy + 1.5 * k + (r.tilt ? s * 0.5 : 0)) - 2
      const w = big ? 4 : 3, h = big ? 5 : 4
      if (r.eyes === 'open' || r.eyes === 'half') {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          if (r.eyes === 'half' && j < 2) continue
          if (big && (j === 0 || j === h - 1) && (i === 0 || i === w - 1)) continue // round, not square
          dot(ex + i, ey + j, 0)
        }
        if (r.eyes === 'open') { dot(ex + (big ? 1 : 0), ey + 1) } // the glint
      } else if (r.eyes === 'shut') {
        for (const [i, j] of big ? [[0, 2], [1, 3], [2, 3], [3, 2]] : [[-1, 1], [0, 2], [1, 2], [2, 2], [3, 1]]) dot(ex + (i ?? 0), ey + (j ?? 0), 0) // a sleepy curve
      } else { // happy: ^ ^
        for (const [i, j] of [[0, 2], [0, 1], [1, 0], [2, 1], [2, 2]] as const) dot(ex + i, ey + j + (big ? 1 : 0), 0)
        dot(ex + 1, ey + 1 + (big ? 1 : 0), 0)
      }
    }
    const nx = Math.round(hx + dx - 1), ny = Math.round(hy + 3.5 * k)
    if (r.mouth) oval(hx + dx, hy + 4.3, 2.2, 1.8, 2, 0)
    else { dot(nx, ny, 0); dot(nx + 1, ny, 0); if (k > 1.1) { dot(nx - 1, ny + 2, 0); dot(nx + 2, ny + 2, 0) } }
  }
  const foot = (x: number, lift = 0) => oval(x, G - 1.5 - lift, 2.35, 2.3, 2.2)
  const clearFloor = () => { for (let y = G - 3; y < G; y++) g[y]?.fill(0) }
  const up = r.breath ? 0.9 : 0 // her back rises as she breathes in

  // Tail held up behind her, thick at the base, tapering to a point.
  const flag = (x: number, y: number, tilt: number) => tail(x, y, Math.PI * (1.23 + tilt), [0, 0.12, 0.14, 0.14, 0.1, 0.05], 2.1, 2.3, 0.9)
  const body = (cx: number, cy: number, rx: number, ry: number, slope = 0) => { // short, deep and plush
    oval(cx, cy - up * 0.3, rx, ry + up * 0.5)
    oval(cx - rx * 0.4, cy + 0.6 - slope, rx * 0.6, ry * 0.94)
    oval(cx + rx * 0.4, cy + 1 + slope, rx * 0.6, ry * 0.9)
    oval(cx, cy + 1.5, rx * 0.84, ry * 0.82, 2.2)
  }

  if (r.pose === 'walk' || r.pose === 'stand') {
    const n = r.turn, isWalk = r.pose === 'walk', bob = isWalk && r.step % 2 ? 0.5 : 0
    const cx = b.cx + n * 0.6 + r.lean * 0.6, rx = b.rx - n * (b.rx - 8.6)
    flag(cx - rx * 0.7 + n * 1.5, 8.6, isWalk ? [0, 0.03, 0, -0.03][r.step % 4] ?? 0 : n * 0.14)
    body(cx, 11.4, rx, b.ry)
    clearFloor()
    const swing = isWalk ? [[-1.7, 1.5], [0, 0], [1.5, -1.7], [0, 0]][r.step % 4] ?? [0, 0] : [0, 0]
    const lift = isWalk ? (r.step % 4 === 1 ? [1, 0] : r.step % 4 === 3 ? [0, 1] : [0, 0]) : [0, 0]
    const [p = 0, q = 0] = swing, [lp = 0, lq = 0] = lift
    foot(cx - rx * 0.66 + p, lp); foot(cx - rx * 0.66 + 5.4 - n * 2 + q, lq)
    foot(cx + rx * 0.32 + p + n, lp); foot(cx + rx * 0.32 + 5.6 + q - n, lq)
    const print = (art: readonly string[], x0: number, y0: number, v: number, from = 0) =>
      art.forEach((l, j) => [...l].forEach((c, i) => { if (c === '#' && i >= from && y0 + j >= 0) dot(x0 + i, y0 + j, v) }))
    if (r.fish > 0) print(FISH, 38, G - FISH.length - Math.round(r.drop), TREAT, Math.round((1 - r.fish) * 10)) // eaten from the head end
    if (r.heart > 0) print(HEART, 33, 7 - Math.round(r.heart), LOVE)
    const hx = b.hx + r.lean + (cx + 0.4 - b.hx) * n, hy = b.hy + bob - n * 0.6 + Math.min(3, r.lean) * 0.9
    if (r.held > 0 && n === 1) { for (let y = 14; y < H; y++) g[y]?.fill(0); oval(hx, G - 3, r.wag ? 7.4 : r.held / 2 + 1, 4.6, 2.4); g[G]?.fill(0); g[G + 1]?.fill(0) } // sitting up
    head(hx, hy, b.head * (1 + n * 0.04))
    if (r.held > 0) { // held between both paws under her chin, eaten from its head end
      const len = Math.round(r.held), from = 10 - len, x0 = Math.round(hx - len / 2), y0 = G - HELD.length - Math.round(r.wag)
      const at = (x: number, y: number) => x >= from && HELD[y]?.[x] === '#'
      for (const px of [x0 - 2.6, x0 + len + 2.6]) { oval(px, G - 2.2 - r.wag * 0.75, 3.2, 3, 2.2, 0); oval(px, G - 2.2 - r.wag * 0.75, 2.4, 2.3, 2.3) }
      for (let y = -1; y <= HELD.length; y++) for (let x = from - 1; x <= 10; x++) {
        const isEdge = at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)
        if (y0 + y < G && (at(x, y) || isEdge || y >= 0)) dot(x0 + x - from, y0 + y, at(x, y) ? TREAT : 0)
      }
    }
    if (r.crumb > 0) for (const [x, y] of [[-10, 0], [10, 1], [12, -1]] as const) { const py = hy + 4 + y + r.crumb * 1.5; if (py < G) dot(hx + x, py, TREAT) }
    if (r.lick) for (const y of [4, 5]) for (const x of [-1, 0]) dot(Math.round(hx) + x, Math.round(hy) + y + 1, LOVE)
  }

  if (r.pose === 'run') { // a bouncy scamper: gather, push off, fly, land
    const f = r.step % 6
    const bob = [0.6, -0.3, -1.4, -0.9, 0.2, 0.9][f] ?? 0, slope = [-0.5, -0.9, 0, 0.8, 0.8, 0.1][f] ?? 0
    const reach = [-1, 0.4, 1.5, 0.9, 0, -0.8][f] ?? 0 // -1 bunched up .. 1.5 stretched out
    const front = [[-2.4, 1], [1.5, 2.6], [5.4, 2.2], [4.6, 0], [1.4, 0], [-1.6, 0]] as const
    const back = [[3, 0], [0.6, 0], [-2.8, 0.8], [-3.6, 2.2], [-0.4, 2.4], [2.8, 1]] as const
    flag(b.cx - b.rx * 0.74 - reach * 0.5, 8 + bob, [0.02, 0.07, 0.03, -0.04, -0.07, -0.02][f] ?? 0)
    body(b.cx, 11.2 + bob, b.rx + reach * 0.7, b.ry - reach * 0.35, slope)
    clearFloor()
    const legs = (at: readonly (readonly [number, number])[], x: number) => {
      for (const late of [1, 0]) { const [dx, up2] = at[(f + 6 - late) % 6] ?? [0, 0]; foot(x + dx + late * 2.4, up2 * 0.8) }
    }
    legs(back, b.cx - b.rx * 0.5); legs(front, b.cx + b.rx * 0.5)
    head(b.hx + reach * 0.8, b.hy + bob * 0.8 + slope * 0.4, b.head)
  }

  if (r.pose === 'skid') { // brakes on: leaning back, front paws out, a puff of dust
    flag(b.cx - b.rx * 0.74, 10, 0.06)
    body(b.cx, 12, b.rx, b.ry - 0.2, -1.2)
    clearFloor()
    foot(b.cx - b.rx * 0.6); foot(b.cx - b.rx * 0.6 + 5)
    foot(b.cx + b.rx + 2); foot(b.cx + b.rx + 7.4)
    head(b.hx - 1.6, b.hy - 0.6, b.head)
    const d = r.step % 3
    for (const [x, y] of [[1 - d, 2], [3, 4 + d], [5 - d, 1]] as const) dot(x, G - y)
  }

  if (r.pose === 'stretch') { // a play bow: bum and tail up, back sloping down, chin low, front legs out
    const d = r.deep, v = LOOK.stretch
    const slope = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => {
      for (let i = 0; i <= 30; i++) { const t = i / 30, e = t * t * (3 - 2 * t); oval(x0 + (x1 - x0) * t, y0 + (y1 - y0) * e, r0 + (r1 - r0) * t, r0 + (r1 - r0) * e) }
    }
    const legs = (x: number) => { // back legs, straight up under her bum
      for (let y = G - 4; y < G; y++) for (let i = 0; i < x + 12; i++) dot(i, y, 0)
      for (const lx of [x, x + 5.6]) { for (let y = G - 5; y < G - 1; y++) oval(lx, y, 1.9, 1); foot(lx) }
    }
    if (v === 'A' || v === 'B') {
      flag(5.6, 7.2, 0.06)
      slope(9.8, 9.4 - d * 0.8, 6.6, 25, 10 + d * 4.4, 5)
      legs(6.6)
      const x1 = 40 + d * 4.2, y1 = G - 2
      const arm = () => {
        for (let i = 0; i <= 40; i++) oval(21 + (x1 - 21) * i / 40, y1 + 0.3, 1.8, 1.7)
        oval(x1, y1, 3, 2.3)
        dot(x1 + 0.4, G - 1, 0); dot(x1 + 0.4, G - 2, 0) // toes
      }
      if (v === 'A') { // her chin over her arms
        head(30, 9.4 + d * 1.4, b.head)
        each(20, G - 3.6, 44, G, () => true, 0)
        arm()
      } else { // her cheek on the bar, arms out past it
        arm()
        head(30.4, 9.6 + d * 3.4, b.head)
      }
    } else { // coming towards you: paws reaching down over the edge of the bar
      flag(7.4, 6.6, 0.06)
      slope(11.6, 9, 6.6, 22, 14, 5.4)
      legs(8)
      oval(27, 16.6, 9.4, 4)
      head(27.6, 9.6 + d * 1.6, b.head)
      for (const x of [22.6, 32.4]) { oval(x, G + d * 1.5, 3.5, 4.4 + d, 2.2, 0); oval(x, G + d * 1.5, 2.6, 3.4 + d, 2.4); dot(x - 0.5, G + 4 + d * 1.5, 0) }
    }
  }

  if (r.pose === 'nap') { // a loaf: paws tucked in, chin down, tail wrapped round the front
    oval(17.4, 14 - up * 0.5, 14.8, 7 + up * 0.6, 2.3)
    oval(17.4, 16, 15.2, 5, 3)
    for (let y = G; y < H; y++) g[y]?.fill(0)
    oval(13, G - 1.2, 10.6, 3.4, 2.4, 0) // dark line above the tail
    oval(5, 16.4, 3.2, 3); oval(12.4, G - 1.2, 9.6, 2, 2.4)
    if (r.mouth) oval(30, 16.5, 7, 3.4, 2.6)
    for (let y = G; y < H; y++) g[y]?.fill(0)
    head(33.8, 12.6 + (r.mouth ? -2.4 : 0))
  }

  if (r.pose === 'sit') { // on the bar, facing you: paws over the edge, tail hanging down one side
    const v = LOOK.sit, lift = up * 0.35
    const paws = (xs: readonly number[], y: number) => { for (const x of xs) { oval(x, y, 3.4, 3.8, 2.2, 0); oval(x, y, 2.6, 2.9, 2.3) } }
    if (v === 'A') { // round and compact, wider at the bottom
      tail(32, 18.4, 0.3, [0, 0.5, 0.5, 0.25, 0.05, 0.25, 0.5, 0.6], 2.1, 2, 1.3)
      oval(23, 18.4 - lift, 12.6, 5 + lift, 2.3)
      head(23, 9.4 - lift, 1)
      paws([19.6, 26.4], G + 0.4)
    } else if (v === 'B') { // side-on like "looks at you", settled down
      tail(6.8, 17, Math.PI * 0.72, [0, -0.2, -0.2, -0.05, -0.1, -0.3, -0.5, -0.6], 2.1, 2, 1.3)
      oval(16.6, 14 - lift, 12.4, 6.8 + lift, 2.3)
      oval(18.6, 16.2, 14.6, 4.6, 2.8)
      head(28.6, 9.7 - lift, b.head)
      paws([25.2, 32], G + 0.2)
    } else { // front on, her tail wrapped round her feet, only the tip moving
      oval(23, 18 - lift, 12.2, 5.4 + lift, 2.3)
      head(23, 9.4 - lift, 1)
      paws([20, 26.4], G - 1.4)
      each(6, G + 0.6, 40, H, () => true, 0)
      tail(33.6, G + 0.6, Math.PI * 0.93, [0, 0.05, 0.03, 0.02, 0, 0.02, 0.1, 0.5], 3.1, 2.2, 1.6)
    }
  }

  if (r.pose === 'paw') {
    const paw = (x0: number, y0: number, art: readonly string[]) => { // with a thin dark line round it
      const at = (x: number, y: number) => art[y]?.[x] ?? ' '
      for (let y = -1; y <= art.length; y++) for (let x = -1; x <= 16; x++) {
        const c = at(x, y)
        if (c !== ' ') dot(x0 + x, y0 + y, c === '#' ? 1 : 0)
        else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i = 0, j = 0]) => at(x + i, y + j) !== ' ')) dot(x0 + x, y0 + y, 0)
      }
    }
    const mitt = (x: number, y: number) => { oval(x, y, 3.4, 3.8, 2.2, 0); oval(x, y, 2.6, 2.9, 2.3) }
    const offBar = (x0: number) => { for (let y = G; y < H; y++) for (let x = x0; x < W; x++) dot(x, y, 0) }
    if (r.move === 'reach' || r.move === 'wave') { // from her sit
      const isWave = r.move === 'wave', lean = isWave ? 1.5 + r.out * 3.3 : 0, lift = up * 0.35
      tail(6.8, 17, Math.PI * 0.72, [0, -0.2, -0.2, -0.05, -0.1, -0.3, -0.5, -0.6], 2.1, 2, 1.3)
      oval(16.6 - lean / 3, 14 - lift, 12.4 - lean / 3, 6.8 + lift, 2.3)
      oval(18.6 - lean / 2, 16.2, 14.6 - lean / 2, 4.6, 2.8)
      if (isWave) { // a slim arm, up to beside her cheek
        const tx = r.out ? 39 : 38, ty = r.out ? 13.6 + r.pat : 17
        for (let k = 0; k <= 10; k++) oval(30 + (tx - 30) * k / 10, 18 + (ty - 18) * k / 10 + Math.sin(k / 10 * Math.PI), 2, 2)
        offBar(14)
        head(28.6 - lean, 9.7 - lift, b.head)
        mitt(21.6, G + 0.2)
        paw(33, r.out ? 3 + r.pat * 2 : 12, PAW)
      } else {
        head(28.6, 9.7 - lift, b.head)
        mitt(r.out ? 20.6 : 21.6, G + 0.2)
        if (r.out) paw(25, 16 + r.pat * 2, NEAR); else paw(26, 16, PAW)
      }
    } else { // from facing you: the same drawing, with her paws on top
      dots({ ...r, pose: 'stand', turn: 1, dir: 1, half: 0 }, b).forEach((row, y) => { g[y] = row })
      if (r.move === 'both') {
        for (let y = 16; y < H; y++) g[y]?.fill(0) // both feet are up
        const y = r.out ? 17 : 19
        paw(2, y + r.pat, PAW); paw(17, y + (r.pat ? 0 : r.out), PAW)
      } else paw(14, (r.out ? 17 : 19) + r.pat, PAW)
    }
  }

  if (r.dir < 0) for (const row of g) row.reverse()
  if (r.half) for (const row of g) { row.unshift(0); row.pop() }
  return g
}

// Her own colours, so she's pink in every theme: fur, treat, heart.
const DARK = { fur: '#ffaee3', treat: '#ffc46b', love: '#f564c6' }, LIGHT = { fur: '#e35289', treat: '#c46a00', love: '#b0185f' }
export let ink = DARK
export function setLight(isLight: boolean): void { ink = isLight ? LIGHT : DARK }

// Dots to characters.
const BIT = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]] as const
export function draw(rig: Rig): Run[][] {
  const g = dots(rig), out: Run[][] = []
  for (let y = 0; y < H; y += 4) {
    const row: Run[] = []
    for (let x = 0; x < W; x += 2) {
      let bits = 0
      const seen = [0, 0, 0, 0] // dots of fur, treat and heart in this character
      for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const v = g[y + j]?.[x + i]; if (v) { bits |= BIT[j]?.[i] ?? 0; seen[v] = (seen[v] ?? 0) + 1 } }
      const [, fur = 0, treat = 0, love = 0] = seen
      const c = treat > fur ? ink.treat : love > fur ? ink.love : ink.fur, last = row[row.length - 1]
      const t = bits ? String.fromCharCode(0x2800 + bits) : ' '
      if (last && last.c === c) last.t += t; else row.push({ t, c })
    }
    out.push(row)
  }
  return out
}
