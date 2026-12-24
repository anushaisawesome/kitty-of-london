# Welcome splash for new terminal tabs, for fish. Lives in fish's conf.d folder.
# See splash.zsh for what it does and when it stays quiet. It waits for the first
# prompt, so that anything config.fish adds to PATH (Node, often) is there by then.
if status is-interactive; and not set -q SPLASH_SEEN; and test "$TERM" != dumb; and test -f ~/.config/cmux/splash-on
    function _kitty_splash --on-event fish_prompt
        functions -e _kitty_splash
        set -gx SPLASH_SEEN 1
        set -l player ~/.config/cmux/splash/splash.mjs
        set -l mode dark
        isatty stdin; and isatty stdout; and test -f $player; and command -sq node; or return 0
        test -f ~/.config/ghostty/current-skin; and test (cat ~/.config/ghostty/current-skin) = pastel; and set mode light
        set -l pick (head -n 1 ~/.config/cmux/splash-on)
        test -n "$pick"; and test -f (dirname $player)/scenes/$pick.gz; or set pick
        set -l typed ~/.config/cmux/.splash-typed.$fish_pid
        SPLASH_TYPED=$typed node $player $mode $pick 2>/dev/null
        if test -s $typed
            # read -z keeps the last newline, which is how to tell a whole command.
            read -z -l all <$typed
            string match -qr '[\r\n]$' -- $all; and set -g _kitty_enter 1
            set -g _kitty_typed (string replace -a \r \n -- $all | string split -n \n)
            # A whole command typed in the meantime runs at the prompt; half of one waits there.
            function _kitty_pass_on --on-event fish_prompt
                functions -e _kitty_pass_on
                commandline -r -- (string join \n -- $_kitty_typed | string collect)
                set -q _kitty_enter; and commandline -f execute
                set -e _kitty_typed _kitty_enter
            end
        end
        rm -f $typed
    end
end
