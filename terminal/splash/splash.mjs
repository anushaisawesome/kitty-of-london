// Opening splash for new terminals: one dot-art scene, picked at random.
//   node splash.mjs [dark|light] [scene]      any key skips it
// A morning scene on a light background, a night one on a dark background: the
// terminal is asked which it has, and `dark` or `light` is for those that don't say.
// Scenes are baked frames (scenes/*.gz): 200x100 dots, 15 a second, colour and
// size per dot. Shown as pictures through the kitty graphics protocol, or drawn
// in braille dots, as wide as the window allows, where there are no pictures.
import { gunzipSync, deflateSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const PICK = {
  dark: { shard: 40, skyline: 15, river: 15, church: 15, tank: 15 },
  light: { morning: 20, bigben: 20, towers: 20, blossoms: 20, 'church-day': 20 },
}
const W = 200, H = 100, N = W * H, PX = 6, FPS = 15, here = dirname(fileURLToPath(import.meta.url))
const out = process.stdout, cols = out.columns || 100, rows = out.rows || 30, isBaking = !!(process.env.TIME || process.env.DUMP)
// Nothing to draw on: output going to a file, or a console with no dots in its font.
if (!isBaking && (!out.isTTY || process.env.TERM === 'linux')) process.exit(0)
// A shell's start-up file sets SPLASH_TYPED, and small windows are left alone there.
if (process.env.SPLASH_TYPED && (cols < 60 || rows < 20)) process.exit(0)
// What was typed in the meantime goes in that file, for the shell to pick up.
const passOn = text => { if (process.env.SPLASH_TYPED) try { writeFileSync(process.env.SPLASH_TYPED, text, { mode: 0o600 }) } catch {} }
// Can it show pictures, and what colour is its background? The last question is
// one every terminal answers, so that reply ends the wait.
const ask = () => new Promise(done => {
  if (!process.stdin.isTTY || !out.isTTY) return done({})
  let got = ''
  const end = () => {
    clearTimeout(limit); process.stdin.off('data', hear)
    const bg = /\x1b\]11;rgba?:([\da-f]+)\/([\da-f]+)\/([\da-f]+)/i.exec(got)
    const [R, G, B] = bg ? bg.slice(1).map(v => parseInt(v, 16) / (16 ** v.length - 1)) : []
    // Whatever isn't a reply was typed before the scene could start.
    const early = got.replace(/\x1b_G[^\x1b]*\x1b\\|\x1b\]11;[^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[\?[\d;]*c/g, '')
    done({ early, isPicture: /\x1b_Gi=31;OK/.test(got), mode: bg && (R * .3 + G * .59 + B * .11 > .5 ? 'light' : 'dark') })
  }
  const hear = b => { got += b; if (/\x1b\[\?[\d;]*c/.test(got)) end() }
  const limit = setTimeout(end, 400)
  process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.on('data', hear)
  // tmux and screen don't pass pictures on, and take the question for a window title.
  out.write((/^(tmux|screen)/.test(process.env.TERM ?? '') || process.env.TMUX ? '' : '\x1b_Gi=31,s=1,v=1,a=q,t=d,f=24;AAAA\x1b\\') + '\x1b]11;?\x1b\\\x1b[c')
})
const told = isBaking ? {} : await ask(), isPicture = !process.env.SPLASH_DOTS && !!told.isPicture
if (told.early && process.env.SPLASH_TYPED) {
  if (!/^[\x1b\x03]/.test(told.early)) passOn(told.early)
  process.stdin.setRawMode(false); process.exit(0)
}
const mode = told.mode ?? (process.argv[2] === 'light' ? 'light' : 'dark')
const pick = () => { const e = Object.entries(PICK[mode]); let n = Math.random() * e.reduce((a, [, w]) => a + w, 0); return (e.find(([, w]) => (n -= w) < 0) ?? e[0])[0] }
const name = process.argv[3] || pick()
const raw = gunzipSync(readFileSync(`${here}/scenes/${name}.gz`)), F = raw.length / (N * 4)
for (let i = N * 4; i < raw.length; i++) raw[i] = (raw[i] + raw[i - N * 4]) & 255
// One stamp per dot size, so drawing a frame is only copying.
const stamps = Array.from({ length: 32 }, (_, q) => { const R = q * 8 / 60 * PX / 8, o = []; if (q) for (let j = 0; j < PX; j++) for (let k = 0; k < PX; k++) { const m = Math.max(0, Math.min(1, R + .5 - Math.hypot(k + .5 - PX / 2, j + .5 - PX / 2))); if (m > .02) o.push([j, k, Math.round(m * 255)]) } return o })
const w = W * PX
function pixels(f) {
  const img = new Uint8Array(w * H * PX * 4), b = f * N * 4
  for (let i = 0; i < N; i++) {
    const r = raw[b + 3 * N + i]; if (!r) continue
    const R = raw[b + i], G = raw[b + N + i], B = raw[b + 2 * N + i], o = (((i / W) | 0) * PX * w + (i % W) * PX) * 4
    for (const [j, k, a] of stamps[r >> 3]) { const p = o + (j * w + k) * 4; img[p] = R; img[p + 1] = G; img[p + 2] = B; img[p + 3] = a }
  }
  return img
}
let turn = 0
function show(f) {
  const c = Math.max(20, Math.min(cols, (rows - 1) * 4)), r = Math.round(c / 4.1), id = 7700 + (turn++ % 2), old = 7700 + (turn % 2)
  const data = deflateSync(pixels(f), { level: 1 }).toString('base64')
  let s = `\x1b[${Math.max(1, Math.floor((rows - r) / 2) + 1)};${Math.max(1, Math.floor((cols - c) / 2) + 1)}H`
  for (let i = 0; i < data.length; i += 4096) s += `\x1b_G${i ? '' : `a=T,f=32,o=z,s=${w},v=${H * PX},c=${c},i=${id},C=1,q=2,`}m=${i + 4096 < data.length ? 1 : 0};${data.slice(i, i + 4096)}\x1b\\`
  out.write(s + `\x1b_Ga=d,d=I,i=${old},q=2\x1b\\`); return data.length
}
const BIT = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]]
// Every colour, or the nearest of 256 where that's all there is.
const isTrue = /truecolor|24bit/.test(process.env.COLORTERM ?? '') || process.platform === 'win32' || !!process.env.WT_SESSION || /kitty|ghostty|alacritty|foot|wezterm|direct/.test(process.env.TERM ?? '') || /ghostty|iTerm|WezTerm|vscode/.test(process.env.TERM_PROGRAM ?? '') || (process.env.TERM_PROGRAM === 'Apple_Terminal' && parseInt(process.env.TERM_PROGRAM_VERSION) >= 460)
const paint = (r, g, b) => isTrue ? `\x1b[38;2;${r};${g};${b}m` : `\x1b[38;5;${16 + 36 * Math.round(r / 51) + 6 * Math.round(g / 51) + Math.round(b / 51)}m`
// From 100 columns up the scene grows with the window, to 200. Below that it
// keeps its size and loses its edges and some sky.
const fit = Math.min(cols, W, (rows - 1) * 4), scale = Math.max(1, fit / (W / 2))
const tc = Math.min(cols, Math.round(W / 2 * scale)), tr = Math.min(rows - 1, Math.round(H / 4 * scale))
const left = Math.floor((cols - tc) / 2), top = Math.floor((rows - tr) / 2), step = 1 / scale
const ox = (W - tc * 2 * step) / 2, oy = H - tr * 4 * step
// A small dot lights fewer of the braille dots that stand for it.
const NEED = scale < 1.3 ? [[120, 120], [120, 120]] : [[70, 110], [150, 90]]
// One colour has to do for a whole character, so the dots that stand out most from
// the background count for most. That keeps outlines, hers above all.
const far = (r, g, b) => { const l = (r * .3 + g * .59 + b * .11) / 255, d = mode === 'light' ? 1 - l : l; return .02 + d ** 4 }
let shown = []
function draw(f) {
  const b = f * N * 4, now = []
  let s = '', at = -1, ink = ''
  for (let cy = 0; cy < tr; cy++) for (let cx = 0; cx < tc; cx++) {
    let bits = 0, n = 0, R = 0, G = 0, B = 0
    for (let j = 0; j < 4; j++) for (let k = 0; k < 2; k++) {
      const x = Math.floor(ox + (cx * 2 + k + .5) * step), y = Math.floor(oy + (cy * 4 + j + .5) * step), i = y * W + x
      if (raw[b + 3 * N + i] < NEED[j & 1][k]) continue
      const v = [raw[b + i], raw[b + N + i], raw[b + 2 * N + i]], w = far(...v)
      bits |= BIT[j][k]; n += w; R += v[0] * w; G += v[1] * w; B += v[2] * w
    }
    const p = cy * tc + cx, c = n ? paint(Math.round(R / n), Math.round(G / n), Math.round(B / n)) : '', cell = c + bits
    now.push(cell)
    if (shown[p] === cell || (!shown.length && !bits)) continue // only what changed is sent
    if (at !== p) s += `\x1b[${top + cy + 1};${left + cx + 1}H`
    if (bits && c !== ink) s += ink = c
    s += bits ? String.fromCharCode(0x2800 + bits) : ' '
    at = cx + 1 < tc ? p + 1 : -1
  }
  shown = now
  out.write(s); return s.length
}
if (process.env.TIME) { const t = performance.now(); let n = 0; const wr = out.write; out.write = () => true; for (let f = 20; f < 50; f++) n += (process.env.SPLASH_DOTS ? draw : show)(f); out.write = wr; console.log(name, `${((performance.now() - t) / 30).toFixed(1)} ms a frame,`, `${(n / 30 / 1024).toFixed(0)} KB a frame, ready after ${(performance.now() - (performance.now() - t)).toFixed(0)} ms, ${F} frames`); process.exit(0) }
if (process.env.DUMP) { writeFileSync(process.env.DUMP, pixels(Number(process.env.AT) || 45)); process.exit(0) }
out.write('\x1b[?25l\x1b[2J')
const t0 = Date.now()
let last = -1
const stop = () => { clearInterval(iv); out.write((isPicture ? '\x1b_Ga=d,d=I,i=7700,q=2\x1b\\\x1b_Ga=d,d=I,i=7701,q=2\x1b\\' : '') + '\x1b[0m\x1b[?25h\x1b[2J\x1b[H'); if (process.stdin.isTTY) process.stdin.setRawMode(false); process.exit(0) }
const iv = setInterval(() => { const f = Math.floor((Date.now() - t0) / 1000 * FPS); if (f >= F) stop(); else if (f !== last && !out.writableNeedDrain) { last = f; (isPicture ? show : draw)(f) } }, 1000 / FPS / 2)
if (process.stdin.isTTY) { process.stdin.setRawMode(true); process.stdin.resume(); setTimeout(() => process.stdin.on('data', key), 150) }
// One key skips the scene. A whole command arriving at once was typed in by
// another program, so it is passed on (SPLASH_TYPED) for the shell to run.
let typed = '', wait
function key(b) {
  typed += b; clearTimeout(wait)
  wait = setTimeout(() => {
    const keep = typed.length > 1 && !typed.startsWith('\x1b') && !typed.startsWith('\x03')
    if (keep) passOn(typed)
    stop()
  }, typed.length > 1 ? 60 : 15)
}
process.on('SIGTERM', stop)
