# Welcome splash for new cmux or Ghostty terminals: one of ten dot-art scenes, night ones on
# the dark skin and morning ones on the light skin. Any key skips it.
#   pinkskin splash on | off | <scene>     (on = a random scene each time)
#   node ~/.config/cmux/splash/splash.mjs dark shard     (play one by name)
# Sourced from ~/.zshrc. It stays quiet when the terminal was opened with a
# command already typed into it (proj, cmux --command), so it never eats keys.
() {
  [[ -o interactive && ( -n $CMUX_SURFACE_ID || $TERM_PROGRAM == ghostty ) && -f ~/.config/cmux/splash-on ]] || return 0
  local player=~/.config/cmux/splash/splash.mjs mode=dark
  [[ -f $player ]] || return 0
  # Anything already waiting on the keyboard (a command cmux typed in) -> no splash.
  local waiting=$(perl -e 'my $n = pack("L", 0); ioctl(STDIN, 0x4004667f, $n) and print unpack("L", $n)' 2>/dev/null)
  (( ${waiting:-0} > 0 )) && return 0
  [[ -f ~/.config/ghostty/current-skin && $(<~/.config/ghostty/current-skin) == pastel ]] && mode=light
  local pick; read -r pick < ~/.config/cmux/splash-on
  [[ -n $pick && -f ${player:h}/scenes/$pick.gz ]] || pick=
  node $player $mode $pick 2>/dev/null
}
