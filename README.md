# Kitty of London

A pink London skin for [Claude Code](https://claude.com/claude-code) and [cmux](https://cmux.com) on a Mac, with a cat who eats your finished tasks.

![A Claude Code window with a weeping cherry branch, a small garden and a cat on the prompt bar](docs/window-dark.png)

## The mods

These run inside Claude Code, in any terminal. Install the ones you want:

| | what it does | command |
| --- | --- | --- |
| **kitty-walk** | a munchkin cat on the prompt bar: naps, strolls, holds a paw up to the screen, and gets a fish when you finish something | `/kitty`, `/kitty walk`, `/kitty paw`, `/kitty treat` |
| **blossom-garden** | flowers beside the cat that bud, open, shed and sway | `/garden` |
| **blossom-branch** | a weeping cherry branch in the corner, blossom running down its strands | `/blossom` |
| **deadline-band** | anything due in the next 48 hours, above the prompt; crossing one off feeds the cat | `/deadlines`, `/done 1`, `/done undo` |
| **pink-timeline** | a side pane with every deadline and what you're on now | `/timeline` |

The branch only shows where there's no text.

```
/plugin marketplace add anushaisawesome/kitty-of-london
/plugin install kitty-walk@kitty-of-london
```

![The cat's four paw moves](docs/kitty-paws.gif)

![A fish lands on the bar, the cat eats it and a heart floats up](docs/kitty-treat.gif)

Finish something on your list and she gets a fish. Three in a day and she runs a lap. She never goes hungry if you don't.

The two deadline mods read `~/.claude/deadlines.md` (set `DEADLINES_FILE` to use another file):

```
## Due soon
- 2027-02-03 17:00 | Send the photos to the studio
- 2027-02-05 | Water the tulips

## Now: this week
1. Repot the peony
```

## The terminal

Themes, a finer version of the branch, and ten opening scenes. For cmux; the themes and branch also work in Ghostty.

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

One plays when you open a new cmux tab, night ones on the dark theme and morning ones on the light. Any key skips it.

![All ten scenes](docs/scenes.png)

<img src="docs/scene-night.gif" width="49%" alt="The cat walking past the Shard at night"> <img src="docs/scene-morning.gif" width="49%" alt="The cat hopping up to Big Ben">

They're drawn in dots, and most are traced from photos I took.

## Credits

The code is MIT. The Big Ben scene is CC BY-SA 4.0, because the photo it's traced from is. Details in [CREDITS.md](CREDITS.md).
