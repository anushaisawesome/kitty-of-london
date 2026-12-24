#!/usr/bin/env sh
# The same as `node install.mjs`, which does the work on every system.
command -v node >/dev/null || { echo 'This needs Node: https://nodejs.org'; exit 1; }
exec node "$(dirname "$0")/install.mjs" "$@"
