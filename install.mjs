#!/usr/bin/env node
// Puts the terminal half in place, on a Mac, Linux or Windows: the opening
// scenes, the `pinkskin` command, the Claude Code themes, and the colours,
// background pictures and shaders for cmux and Ghostty.
//   node install.mjs
// Anything it replaces is copied to ~/.config/kitty-of-london-backup first. A file
// that is a link or read-only is managed by something else, so it's left alone and
// you're told what to add. Running it again updates everything and keeps your choices.
import { accessSync, chmodSync, constants, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, userInfo } from 'node:os'
import { basename, delimiter, dirname, join, relative } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

if (parseInt(process.versions.node) < 16) { console.error(`This needs Node 16 or newer (you have ${process.versions.node}): https://nodejs.org`); process.exit(1) }

const env = process.env, home = homedir(), isMac = process.platform === 'darwin', isWindows = process.platform === 'win32'
const here = join(dirname(fileURLToPath(import.meta.url)), 'terminal'), own = join(home, '.config'), xdg = env.XDG_CONFIG_HOME || own
const now = new Date(), pad = n => String(n).padStart(2, '0')
const save = join(own, 'kitty-of-london-backup', `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`)
const read = file => { try { return readFileSync(file) } catch { return null } }
const short = file => file.startsWith(home) ? '~' + file.slice(home.length).replace(/\\/g, '/') : file
const byHand = []

// Ours to change: a plain file we can write, or one that isn't there yet.
function isFree(file) {
  try { if (lstatSync(file).isSymbolicLink()) return false; accessSync(file, constants.W_OK); return true } catch (e) { return e.code === 'ENOENT' }
}
function backUp(file) {
  if (!existsSync(file)) return
  const place = relative(home, file), to = join(save, place.startsWith('..') ? basename(file) : place)
  mkdirSync(dirname(to), { recursive: true }); copyFileSync(file, to)
}
// Written, not copied: Windows marks downloaded files, and a copy keeps the mark.
function put(from, to, mode) {
  const text = read(from), had = read(to)
  if (!had?.equals(text)) {
    try {
      if (!isFree(to)) throw 0
      backUp(to); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text)
    } catch { byHand.push(`Copy ${from}\n    to ${short(to)}`); return false }
  }
  if (mode) try { chmodSync(to, mode) } catch {}
  return true
}
const each = (folder, end, to) => { for (const f of readdirSync(join(here, folder))) if (f.endsWith(end)) put(join(here, folder, f), join(to, f)) }
const has = name => (env.PATH || env.Path || '').split(delimiter).some(d => d && ['', '.exe', '.cmd'].some(e => existsSync(join(d, name + e))))

each('claude-themes', '.json', join(home, '.claude', 'themes'))
put(join(here, 'splash', 'splash.mjs'), join(own, 'cmux', 'splash', 'splash.mjs'))
each('splash/scenes', '.gz', join(own, 'cmux', 'splash', 'scenes'))
// cmux is Mac only, Ghostty is on Linux too.
const hasGhostty = isMac || existsSync(join(xdg, 'ghostty', 'config')) || has('ghostty')
if (hasGhostty) {
  const to = join(xdg, 'ghostty')
  for (const f of readdirSync(join(here, 'themes'))) put(join(here, 'themes', f), join(to, 'themes', f))
  each('backgrounds', '.png', join(to, 'backgrounds')); each('shaders', '.glsl', join(to, 'shaders'))
}
const bin = isMac || isWindows || existsSync(join(home, 'bin')) ? join(home, 'bin') : join(home, '.local', 'bin')
put(join(here, 'pinkskin'), join(bin, 'pinkskin'), 0o755)
if (isWindows) put(join(here, 'pinkskin.cmd'), join(bin, 'pinkskin.cmd'))

// The scenes: one line at the end of a shell's own start-up file.
const shells = [], login = [env.SHELL, (() => { try { return userInfo().shell } catch { return '' } })()].filter(Boolean).map(s => basename(s))
function hook(name, file, line, isOn = login.includes(name) || existsSync(file)) {
  if (!isOn) return
  const script = join(own, 'cmux', `splash.${name}`)
  put(join(here, `splash.${name}`), script)
  const text = read(file)?.toString() ?? ''
  if (!text.includes(`cmux/splash.${name}`)) {
    try {
      if (!isFree(file)) throw 0
      backUp(file); mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`)
    } catch { byHand.push(`Add this to the end of ${short(file)}:\n    ${line}`); return }
  }
  shells.push(name)
}
const zdot = has('zsh') ? spawnSync('zsh', ['-c', 'print -r -- "${ZDOTDIR:-$HOME}"'], { encoding: 'utf8' }).stdout?.trim().split('\n').pop() : ''
hook('zsh', join(zdot || home, '.zshrc'), '[[ -f ~/.config/cmux/splash.zsh ]] && source ~/.config/cmux/splash.zsh')
// A Mac opens bash as a login shell, which reads .bash_profile instead.
const bashrc = join(home, isMac ? '.bash_profile' : '.bashrc')
hook('bash', bashrc, '[[ -f ~/.config/cmux/splash.bash ]] && source ~/.config/cmux/splash.bash')
// fish reads every file in conf.d, so there it's a file of its own.
if (login.includes('fish') || existsSync(join(xdg, 'fish'))) { if (put(join(here, 'splash.fish'), join(xdg, 'fish', 'conf.d', 'kitty-of-london.fish'))) shells.push('fish') }
for (const exe of ['pwsh', ...(isWindows ? ['powershell'] : [])]) {
  if (!has(exe)) continue
  const [file, policy] = (spawnSync(exe, ['-NoProfile', '-NonInteractive', '-Command', '$PROFILE; "$(Get-ExecutionPolicy)"'], { encoding: 'utf8' }).stdout || '').trim().split(/\r?\n/)
  if (!file || !policy) continue
  // With scripts switched off, a profile would only show an error in every new tab.
  if (/Restricted|AllSigned/.test(policy) && !/Unrestricted/.test(policy)) { byHand.push(`${exe === 'pwsh' ? 'PowerShell' : 'Windows PowerShell'} isn't allowed to run scripts here (${policy}), so it gets no scenes. To allow your own:\n    Set-ExecutionPolicy -Scope CurrentUser RemoteSigned\n    then run this again`); continue }
  hook('ps1', file, "if (Test-Path ~/.config/cmux/splash.ps1) { & ~/.config/cmux/splash.ps1 }", isWindows || login.includes('pwsh') || existsSync(file))
}

// The first time, switch it all on. After that your own choices stay.
const pinkskin = (...a) => spawnSync(process.execPath, [join(here, 'pinkskin'), ...a], { encoding: 'utf8' }).stdout ?? ''
const isFirst = !existsSync(join(own, 'ghostty', 'current-skin'))
let said = ''
if (isFirst) {
  for (const f of [join(xdg, 'ghostty', 'config'), join(home, '.claude', 'settings.json'), join(own, 'cmux', 'cmux.json')]) if (isFree(f)) backUp(f)
  said += pinkskin('lunar')
  if (hasGhostty) said += pinkskin('bg', 'weeping') + pinkskin('fade', '0.86')
  pinkskin('splash', 'on')
}
// What pinkskin couldn't write itself.
const settings = [...new Set(said.split('\n').filter(l => /^ {2}\S+ = /.test(l)))]
if (settings.length) byHand.push(`Put these in ${short(join(xdg, 'ghostty', 'config'))}:\n${settings.map(l => `  ${l}`).join('\n')}`)
if (said.includes("couldn't change your Claude")) byHand.push('Type /theme in Claude and pick Lunar Pink')

console.log(shells.length ? `Done. Open a new tab to see a scene (set up for ${shells.map(s => s === 'ps1' ? 'PowerShell' : s).filter((s, i, a) => a.indexOf(s) === i).join(', ')}).`
  : `Done, except for the scenes. They open with zsh, bash, fish or PowerShell${byHand.some(l => /splash\.|scenes/.test(l)) ? ', once you\'ve done the part below.' : ', and I found none of those set up here.'}\nYou can still play one: node ${short(join(own, 'cmux', 'splash', 'splash.mjs'))}`)
if (hasGhostty) console.log(isMac ? 'In cmux or Ghostty, press Cmd+Shift+, first.' : 'In Ghostty, press Ctrl+Shift+, first.')
if (byHand.length) console.log(`\nLeft for you. Files that are links or read-only are never changed:\n${byHand.map(l => `  ${l}`).join('\n')}\n`)
if (existsSync(save)) console.log(`What was there before is in ${short(save)}`)
if (!(env.PATH || env.Path || '').split(delimiter).includes(bin)) console.log(`Add ${short(bin)} to your PATH to use pinkskin, or run: node ${short(join(bin, 'pinkskin'))}`)
