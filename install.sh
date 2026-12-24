#!/bin/zsh
# Puts the terminal half in place: themes, background pictures, shaders, the
# opening scenes and the `pinkskin` command. For a Mac with zsh; the background
# pictures and shaders are only used by cmux and Ghostty.
# Anything already there is copied to ~/.config/kitty-of-london-backup first.
set -e
command -v node >/dev/null || { echo 'This needs Node: https://nodejs.org'; exit 1 }
here=${0:A:h}/terminal
save=~/.config/kitty-of-london-backup/$(date +%Y-%m-%d-%H%M%S)
put() { # put <from> <to>
  if [[ -e $2 ]]; then mkdir -p $save/${${2:h}#$HOME/}; cp -R $2 $save/${${2:h}#$HOME/}/; fi
  mkdir -p ${2:h}; cp $1 $2
}
for f in $here/themes/*(.); do put $f ~/.config/ghostty/themes/${f:t}; done
for f in $here/backgrounds/*.png; do put $f ~/.config/ghostty/backgrounds/${f:t}; done
for f in $here/shaders/*.glsl; do put $f ~/.config/ghostty/shaders/${f:t}; done
for f in $here/claude-themes/*.json; do put $f ~/.claude/themes/${f:t}; done
put $here/splash/splash.mjs ~/.config/cmux/splash/splash.mjs
for f in $here/splash/scenes/*.gz; do put $f ~/.config/cmux/splash/scenes/${f:t}; done
put $here/splash.zsh ~/.config/cmux/splash.zsh
put $here/pinkskin ~/bin/pinkskin; chmod +x ~/bin/pinkskin

conf=~/.config/ghostty/config
[[ -e $conf ]] && { mkdir -p $save/.config/ghostty; cp $conf $save/.config/ghostty/config; }
touch $conf
[[ -e ~/.claude/settings.json ]] && { mkdir -p $save/.claude; cp ~/.claude/settings.json $save/.claude/; } || echo '{}' > ~/.claude/settings.json
[[ -e ~/.config/cmux/cmux.json ]] && { mkdir -p $save/.config/cmux; cp ~/.config/cmux/cmux.json $save/.config/cmux/; } || echo '{}' > ~/.config/cmux/cmux.json
line='[[ -f ~/.config/cmux/splash.zsh ]] && source ~/.config/cmux/splash.zsh'
touch ~/.zshrc; grep -qF 'cmux/splash.zsh' ~/.zshrc || print -r -- "$line" >> ~/.zshrc

~/bin/pinkskin lunar; ~/bin/pinkskin bg weeping >/dev/null; ~/bin/pinkskin fade 0.86 >/dev/null; ~/bin/pinkskin splash on
echo "Done. Open a new tab to see a scene. In cmux or Ghostty, press Cmd+Shift+, first."
[[ -d $save ]] && echo "What was there before is in $save"
[[ :$PATH: == *:$HOME/bin:* ]] || echo "Add ~/bin to your PATH to use pinkskin."
exit 0
