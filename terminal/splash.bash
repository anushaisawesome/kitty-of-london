# Welcome splash for new terminal tabs, for bash. Sourced from ~/.bashrc (from
# ~/.bash_profile on a Mac). See splash.zsh for what it does and when it stays quiet.
_kitty_splash() {
  [[ $- == *i* && -t 0 && -t 1 && -z ${SPLASH_SEEN:-} && ${TERM:-dumb} != dumb && -f ~/.config/cmux/splash-on ]] || return 0
  export SPLASH_SEEN=1
  local player=~/.config/cmux/splash/splash.mjs mode=dark pick= typed=~/.config/cmux/.splash-typed.$$
  [[ -f $player ]] && command -v node >/dev/null || return 0
  [[ -f ~/.config/ghostty/current-skin && $(<~/.config/ghostty/current-skin) == pastel ]] && mode=light
  read -r pick < ~/.config/cmux/splash-on
  [[ -n $pick && -f ${player%/*}/scenes/$pick.gz ]] || pick=
  SPLASH_TYPED=$typed node "$player" $mode $pick 2>/dev/null
  if [[ -s $typed ]]; then
    IFS= read -r -d '' _kitty_typed < "$typed"
    # A whole command typed in the meantime runs at the first prompt.
    [[ $_kitty_typed == *[$'\r\n'] ]] && PROMPT_COMMAND="_kitty_pass_on${PROMPT_COMMAND:+;$PROMPT_COMMAND}"
  fi
  rm -f "$typed"
}
_kitty_pass_on() {
  PROMPT_COMMAND=${PROMPT_COMMAND#_kitty_pass_on}; PROMPT_COMMAND=${PROMPT_COMMAND#;}
  local run=${_kitty_typed//$'\r'/$'\n'}; run=${run%$'\n'}
  unset _kitty_typed; unset -f _kitty_pass_on
  history -s "$run"; printf '$ %s\n' "$run"; eval "$run"
}
_kitty_splash; unset -f _kitty_splash
