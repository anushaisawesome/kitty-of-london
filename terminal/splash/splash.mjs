// Opening splash for new cmux terminals: one dot-art scene, picked at random.
//   node splash.mjs [dark|light] [scene]      any key skips it
// Scenes are baked frames (scenes/*.gz): 200x100 dots, 15 a second, colour and
// size per dot. Shown as pictures through the kitty graphics protocol, or as
// braille where the terminal can't show pictures.
import { gunzipSync, deflateSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const PICK = {
  dark: { shard: 40, skyline: 15, river: 15, church: 15, tank: 15 },
  light: { morning: 20, bigben: 20, towers: 20, blossoms: 20, 'church-day': 20 },
}
const W = 200, H = 100, N = W * H, PX = 6, FPS = 15, here = dirname(fileURLToPath(import.meta.url))
const mode = process.argv[2] === 'light' ? 'light' : 'dark'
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
const out = process.stdout, cols = out.columns || 100, rows = out.rows || 30
let turn = 0
function show(f) {
  const c = Math.max(20, Math.min(cols, (rows - 1) * 4)), r = Math.round(c / 4.1), id = 7700 + (turn++ % 2), old = 7700 + (turn % 2)
  const data = deflateSync(pixels(f), { level: 1 }).toString('base64')
  let s = `\x1b[${Math.max(1, Math.floor((rows - r) / 2) + 1)};${Math.max(1, Math.floor((cols - c) / 2) + 1)}H`
  for (let i = 0; i < data.length; i += 4096) s += `\x1b_G${i ? '' : `a=T,f=32,o=z,s=${w},v=${H * PX},c=${c},i=${id},C=1,q=2,`}m=${i + 4096 < data.length ? 1 : 0};${data.slice(i, i + 4096)}\x1b\\`
  out.write(s + `\x1b_Ga=d,d=I,i=${old},q=2\x1b\\`); return data.length
}
const BIT = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]]
function draw(f) {
  const b = f * N * 4, tc = Math.min(cols, W / 2), tr = Math.min(rows - 1, H / 4), ox = Math.floor((W - tc * 2) / 2), oy = Math.max(0, H - tr * 4)
  let s = `\x1b[${Math.floor((rows - tr) / 2) + 1};1H`
  for (let cy = 0; cy < tr; cy++) {
    s += ' '.repeat(Math.floor((cols - tc) / 2))
    for (let cx = 0; cx < tc; cx++) {
      let bits = 0, n = 0; const m = [0, 0, 0]
      for (let j = 0; j < 4; j++) for (let k = 0; k < 2; k++) { const i = (cy * 4 + j + oy) * W + cx * 2 + k + ox; if (raw[b + 3 * N + i] < 120) continue; bits |= BIT[j][k]; n++; for (const q of [0, 1, 2]) m[q] += raw[b + q * N + i] }
      s += bits ? `\x1b[38;2;${m.map(v => Math.round(v / n)).join(';')}m${String.fromCharCode(0x2800 + bits)}` : ' '
    }
    s += '\x1b[0m\x1b[K\n'
  }
  out.write(s)
}
if (process.env.TIME) { const t = performance.now(); let n = 0; const wr = out.write; out.write = () => true; for (let f = 20; f < 50; f++) n += show(f); out.write = wr; console.log(name, `${((performance.now() - t) / 30).toFixed(1)} ms a frame,`, `${(n / 30 / 1024).toFixed(0)} KB a frame, ready after ${(performance.now() - (performance.now() - t)).toFixed(0)} ms, ${F} frames`); process.exit(0) }
if (process.env.DUMP) { writeFileSync(process.env.DUMP, pixels(Number(process.env.AT) || 45)); process.exit(0) }
const canShow = () => new Promise(done => {
  if (!process.stdin.isTTY || !out.isTTY) return done(false)
  let got = ''
  const end = ok => { clearTimeout(limit); process.stdin.off('data', hear); done(ok) }
  const hear = b => { got += b; if (/\x1b_Gi=31;OK/.test(got)) end(true); else if (/\x1b\[\?[\d;]*c/.test(got)) end(false) }
  const limit = setTimeout(() => end(false), 400)
  process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.on('data', hear)
  out.write('\x1b_Gi=31,s=1,v=1,a=q,t=d,f=24;AAAA\x1b\\\x1b[c')
})
const isPicture = process.env.SPLASH_DOTS ? false : await canShow()
out.write('\x1b[?25l\x1b[2J')
const t0 = Date.now()
let last = -1
const stop = () => { clearInterval(iv); out.write((isPicture ? '\x1b_Ga=d,d=I,i=7700,q=2\x1b\\\x1b_Ga=d,d=I,i=7701,q=2\x1b\\' : '') + '\x1b[0m\x1b[?25h\x1b[2J\x1b[H'); if (process.stdin.isTTY) process.stdin.setRawMode(false); process.exit(0) }
const iv = setInterval(() => { const f = Math.floor((Date.now() - t0) / 1000 * FPS); if (f >= F) stop(); else if (f !== last && !out.writableNeedDrain) { last = f; (isPicture ? show : draw)(f) } }, 1000 / FPS / 2)
if (process.stdin.isTTY) { process.stdin.setRawMode(true); process.stdin.resume(); setTimeout(() => process.stdin.once('data', stop), 150) }
process.on('SIGTERM', stop)
