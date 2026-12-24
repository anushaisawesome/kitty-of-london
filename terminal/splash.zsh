# Welcome splash for new terminal tabs: one of ten dot-art scenes, night ones on a
# dark background and morning ones on a light one. Any key skips it.
#   pinkskin splash on | off | <scene>     (on = a random scene each time)
#   node ~/.config/cmux/splash/splash.mjs dark shard     (play one by name)
# Sourced from ~/.zshrc. It stays quiet in small windows, in a shell opened inside
# another one, and when the terminal was opened with a command already typed into
# it. A command that arrives while the scene is playing runs straight after.
() {
  [[ -o interactive && -t 0 && -t 1 && -z $SPLASH_SEEN && $TERM != dumb && -f ~/.config/cmux/splash-on ]] || return 0
  export SPLASH_SEEN=1
  (( COLUMNS >= 60 && LINES >= 20 )) || return 0
  local player=~/.config/cmux/splash/splash.mjs mode=dark
  [[ -f $player ]] && (( $+commands[node] )) || return 0
  # Anything already waiting on the keyboard (a command cmux typed in) -> no splash.
  local waiting=$(perl -e 'my $n = pack("L", 0); ioctl(STDIN, 0x4004667f, $n) and print unpack("L", $n)' 2>/dev/null)
  (( ${waiting:-0} > 0 )) && return 0
  [[ -f ~/.config/ghostty/current-skin && $(<~/.config/ghostty/current-skin) == pastel ]] && mode=light
  local pick typed=${TMPDIR:-/tmp}/splash-typed.$$; read -r pick < ~/.config/cmux/splash-on
  [[ -n $pick && -f ${player:h}/scenes/$pick.gz ]] || pick=
  SPLASH_TYPED=$typed node $player $mode $pick 2>/dev/null
  if [[ -s $typed ]]; then
    typeset -g _splash_typed="$(<$typed)"
    _splash_pass_on() {
      add-zle-hook-widget -d line-init _splash_pass_on
      BUFFER=${_splash_typed//$'\r'/$'\n'}; [[ $BUFFER == *$'\n' || $_splash_enter == 1 ]] && { BUFFER=${BUFFER%$'\n'}; zle accept-line }
      CURSOR=$#BUFFER; unset _splash_typed _splash_enter
    }
    [[ $(tail -c1 $typed | od -An -tx1) == *0[ad]* ]] && typeset -g _splash_enter=1
    autoload -Uz add-zle-hook-widget; add-zle-hook-widget line-init _splash_pass_on
  fi
  rm -f $typed
}
