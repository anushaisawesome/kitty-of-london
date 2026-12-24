<h1 align="center">Kitty of London! ฅ^•ﻌ•^ฅ</h1>

<p align="center"><b>A pink London for your Claude Code, and the cat who lives in it.</b> Open a tab and she's out by the Shard or up Big Ben. Then she sits on your prompt bar and eats your finished tasks.</p>

<p align="center">
  <a href="#install"><img src="https://img.shields.io/badge/Install-two_lines_in_Claude_Code-f0388c?style=for-the-badge" alt="Install: two lines in Claude Code" height="44"></a>
</p>
<p align="center">
  <a href="#london">London</a> &nbsp;·&nbsp;
  <a href="#features">Features</a> &nbsp;·&nbsp;
  <a href="#controls">Controls</a> &nbsp;·&nbsp;
  <a href="#install">Install</a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Claude_Code-mods-d97757?logo=claude&logoColor=white" alt="Claude Code mods">
  <img src="https://img.shields.io/badge/runs_on-Mac_·_Linux_·_Windows_(new)-f564c6" alt="Runs on Mac and Linux. Windows is new">
  <img src="https://img.shields.io/badge/license-MIT-lightgrey" alt="MIT">
</p>

<p align="center">
  <img src="docs/cover.gif" width="860" alt="The cat walks past the Shard at night, then Claude Code opens with a weeping cherry branch in the corner and a small garden. A task gets crossed off and the cat eats a fish.">
</p>

## London

Every new tab opens on one of ten scenes, night ones on the dark theme and morning ones on the light. They're drawn in dots, and most are traced from photos I took. She's in all of them.

<p align="center">
  <img src="docs/scenes/shard.gif" width="49%" alt="The cat walking past the Shard at night"> <img src="docs/scenes/morning.gif" width="49%" alt="The cat asleep on a rooftop near the Shard in the morning">
  <img src="docs/scenes/skyline.gif" width="49%" alt="The cat walking over the rooftops at night"> <img src="docs/scenes/bigben.gif" width="49%" alt="The cat hopping up to Big Ben">
  <img src="docs/scenes/river.gif" width="49%" alt="The cat crossing the bridge at night"> <img src="docs/scenes/towers.gif" width="49%" alt="The cat in a cherry branch over the towers">
  <img src="docs/scenes/church.gif" width="49%" alt="The cat peeking over a blossom tree by a church at night"> <img src="docs/scenes/blossoms.gif" width="49%" alt="The cat peeking over a cherry blossom">
  <img src="docs/scenes/tank.gif" width="49%" alt="The cat watching a betta fish"> <img src="docs/scenes/church-day.gif" width="49%" alt="The cat chasing a flower by a church">
</p>

## How it works

There are two halves, and you can use either one.

- **The mods** run inside Claude Code: the cat, the garden, the branch and your deadlines. They work in any terminal, with any theme, and come with two pink themes of their own.
- **The terminal half** plays the London scenes when you open a tab, in zsh, bash, fish or PowerShell. In cmux, Ghostty and other terminals that can show pictures, like kitty, the scenes are finer, like the ones here. Everywhere else they're drawn in plain characters. In cmux and Ghostty the branch is a picture too.

| | Mods | Scenes |
|---|---|---|
| **Mac** | Yes | Yes, in zsh and bash |
| **Linux** | Yes | Yes, in zsh, bash, fish and PowerShell. Tried on Debian, Fedora, Arch and Alpine |
| **Windows** | Should work | Should work in PowerShell. The tests pass on Windows, but nobody has tried it on a real laptop yet, so [tell me](https://github.com/anushaisawesome/kitty-of-london/issues) if she misbehaves |

## Features

### The cat
- A munchkin who naps, strolls, and sits on the bar with her tail over the edge
- Four paw tricks

<p align="center">
  <img src="docs/kitty-paws.gif" width="560" alt="Her four paw tricks">
</p>

### Treats
- Cross something off and she gets a fish. Three in a day and she runs a lap
- She never goes hungry if you don't

<p align="center">
  <img src="docs/kitty-treat.gif" width="560" alt="A fish lands on the bar. She holds it in both paws, eats it down to the tail, and a heart floats up">
</p>

### Deadlines
- Anything due in the next 48 hours sits above the prompt
- `/timeline` opens a side pane with all of them and what you're on now
- The list is a plain file, `~/.claude/deadlines.md`, so you or Claude can edit it. Set `DEADLINES_FILE` to keep it somewhere else

```
## Due soon
- 2027-02-03 17:00 | Send the photos to the studio
- 2027-02-05 | Water the tulips

## Now: this week
1. Repot the peony
```

### Branch and garden
- A weeping cherry branch in the corner, with light running down its strands. It softens once you start chatting
- Flowers beside the cat that bud, open, shed and sway

<p align="center">
  <img src="docs/branch.gif" width="360" alt="The weeping cherry branch, with light running down its strands and petals falling">
</p>

## Controls

In Claude Code:

| Type | Does |
|---|---|
| `/due fri 5pm call the bank` | Add something |
| `/done 1` | Finish the first thing on the list |
| `/done went for a run` | Finish something that was never on it |
| `/done undo` | Put the last one back |
| `/deadlines` | Show the whole list |
| `/timeline` | Open the side pane |
| `/kitty walk`, `paw`, `treat` | Ask her for something |
| `/kitty`, `/garden`, `/blossom` | Show or hide each one |

In the terminal:

| Type | Does |
|---|---|
| Any key | Skip the scene |
| `pinkskin lunar` or `pastel` | Dark or light |
| `pinkskin bg weeping` or `off` | The branch |
| `pinkskin fade 0.6` | How strong the branch is |
| `pinkskin splash on` or `off` | The scenes. They skip small windows |

## Install

**The mods.** Update Claude Code first, since mods need a recent version (made on 2.1.352). Then, inside it:

```
/plugin marketplace add anushaisawesome/kitty-of-london
/plugin install kitty-of-london@kitty-of-london
```

Restart Claude and she's there. If you only see your deadlines, type `/tui fullscreen`: the cat, garden and branch need that layout.

Then type `/theme` and pick the one that matches your terminal's background:

- **Lunar Pink** for a dark terminal
- **Pastel Pink** for a light one

The background itself belongs to your terminal. For Mac's own Terminal, [download](terminal/mac-terminal) the profile with the same name and double-click it. For kitty, `include` the [file](terminal/kitty) with the same name in `kitty.conf`. In cmux or Ghostty, the terminal half below sets it.

For just one mod, use its name: `kitty-walk`, `blossom-garden`, `blossom-branch`, `deadline-band` or `pink-timeline`, like `kitty-walk@kitty-of-london`.

**The terminal half.** You need [Node.js](https://nodejs.org) 16 or newer, and nothing else.

```sh
git clone https://github.com/anushaisawesome/kitty-of-london.git
cd kitty-of-london
node install.mjs
```

Then open a new tab. In cmux or Ghostty, press Cmd+Shift+, first to load the colours and the branch (Ctrl+Shift+, on Linux). Whatever it replaces is copied to `~/.config/kitty-of-london-backup` first.

It adds one line to your shell's start-up file. If yours is a link or read-only, because a dotfiles tool or Nix looks after it, it's left alone and you get the line to add yourself. Run it again any time to update.

## Project layout

```
mods/                 one folder per mod
terminal/
  splash/             the ten scenes and their player
  backgrounds/        the branch, dark and light
  shaders/            its light and falling petals
  themes/             terminal colours
  claude-themes/      matching Claude Code colours
  mac-terminal/       the same colours for Mac's Terminal
  kitty/              and for the kitty terminal
  splash.*            one start-up file per shell
  pinkskin            the switcher
install.mjs           puts the terminal half in place
art/                  the scripts that draw the branch
```

## Credits

Everything I built on is in [CREDITS.md](CREDITS.md).

## License

The code is [MIT](LICENSE). The Big Ben scene is CC BY-SA 4.0, because the photo it's traced from is.
