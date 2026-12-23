# Kitty of London

A pink London skin for [Claude Code](https://claude.com/claude-code) and [cmux](https://cmux.com) on a Mac, with a cat who eats your finished tasks.

![A Claude Code window with a weeping cherry branch, a small garden and a cat on the prompt bar](docs/window-dark.png)

## The mods

These run inside Claude Code, in any terminal and with any theme. Update Claude Code first, mods need a recent version (made on 2.1.352).

```
/plugin marketplace add anushaisawesome/kitty-of-london
/plugin install kitty-of-london@kitty-of-london
```

Then restart Claude. That installs all five. For just one, put its name in instead, like `kitty-walk@kitty-of-london`.

| | what it does | command |
| --- | --- | --- |
| **kitty-walk** | a munchkin cat on the prompt bar: naps, strolls, holds a paw up to the screen, and gets a fish when you finish something | `/kitty`, `/kitty walk`, `/kitty paw`, `/kitty treat` |
| **blossom-garden** | flowers beside the cat that bud, open, shed and sway | `/garden` |
| **blossom-branch** | a weeping cherry branch in the corner, blossom running down its strands | `/blossom` |
| **deadline-band** | anything due in the next 48 hours, above the prompt; crossing one off feeds the cat | `/due`, `/done`, `/deadlines` |
| **pink-timeline** | a side pane with every deadline and what you're on now | `/timeline` |

The branch only shows where there's no text.

![The cat's four paw moves](docs/kitty-paws.gif)

![A fish lands on the bar, the cat eats it and a heart floats up](docs/kitty-treat.gif)

## Feeding the cat

```
/due fri 5pm call the bank      add something
/done 1                         finish the first thing on the list
/done went for a run            finish something that was never on it
/done undo                      put the last one back
```

Every one you finish gets her a fish. Three in a day and she runs a lap. She never goes hungry if you don't.

Your list is a plain file, `~/.claude/deadlines.md`, so you or Claude can edit it too. To keep it somewhere else, set `DEADLINES_FILE`.

```
## Due soon
- 2027-02-03 17:00 | Send the photos to the studio
- 2027-02-05 | Water the tulips

## Now: this week
1. Repot the peony
```

## The terminal

The pink colours, a finer version of the branch, and ten opening scenes. This half is only for cmux or Ghostty on a Mac with zsh, and you don't need it for the mods.

<img src="docs/branch.gif" width="360" alt="The weeping branch, with light running down its strands">

```
git clone https://github.com/anushaisawesome/kitty-of-london
cd kitty-of-london && ./install.sh
```

It needs [Node](https://nodejs.org). Whatever it replaces is copied to `~/.config/kitty-of-london-backup` first. Then press Cmd+Shift+, to load it.

`pinkskin` changes things afterwards:

```
pinkskin lunar | pastel       dark or light
pinkskin bg weeping | off     the branch
pinkskin fade 0.6             how strong it is
pinkskin splash on | off      the opening scenes
```

## The scenes

One plays when you open a new tab, night ones on the dark theme and morning ones on the light. Any key skips it.

![All ten scenes](docs/scenes.png)

<img src="docs/scene-night.gif" width="49%" alt="The cat walking past the Shard at night"> <img src="docs/scene-morning.gif" width="49%" alt="The cat hopping up to Big Ben">

They're drawn in dots, and most are traced from photos I took.

## Credits

The code is MIT. The Big Ben scene is CC BY-SA 4.0, because the photo it's traced from is. Details in [CREDITS.md](CREDITS.md).
