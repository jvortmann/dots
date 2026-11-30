#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CONFIG="$ROOT/herdr-core/config.toml"
HOMEBREW_ZSH=/opt/homebrew/bin/zsh
HC="$HOME/.local/bin/hc"

function set_up() {
  SOCKET=""
  [[ -f $CONFIG ]] || bashunit::fail "missing the file under test: $CONFIG"
  [[ -x $HOMEBREW_ZSH ]] || bashunit::skip "needs Homebrew zsh"
  [[ -x $HC ]] || bashunit::skip "needs the herdr-core CLI"
  SCRATCH=$(bashunit::temp_dir "hc")
  mkdir -p "$SCRATCH/config" "$SCRATCH/home"
  ln -s "$ROOT/herdr-core" "$SCRATCH/config/herdr-core"
  SESSION="bashunit-$$-$RANDOM"
  # The bashunit temp path gives a socket path of 203 bytes. The limit is 103.
  SOCKET="/tmp/$SESSION.sock"
  mkfifo "$SCRATCH/home/signal"
}

function tear_down() {
  [[ -n $SOCKET ]] || return 0
  hc server stop > /dev/null 2>&1 || true
  rm -f "$SOCKET"
}

function test_a_new_terminal_runs_the_homebrew_zsh() {
  start_core
  open_terminal "print -r -- \$ZSH_VERSION > \$HOME/signal"

  assert_same "$("$HOMEBREW_ZSH" -f -c 'echo $ZSH_VERSION')" "$(wait_for_signal)"
}

function test_a_new_terminal_runs_a_login_shell() {
  start_core
  open_terminal "[[ -o login ]] && print login > \$HOME/signal || print other > \$HOME/signal"

  assert_same "login" "$(wait_for_signal)"
}

function test_a_lost_terminal_shows_its_last_screen_above_the_new_shell() {
  start_core
  run_kept_terminal saved-line-1 saved-line-2
  hc server stop > /dev/null
  start_core

  assert_same $'saved-line-1\nsaved-line-2' "$(screen_of_new_shell | head -2)"
}

# Start a scratch core with an empty home, so that no zsh config of the user
# loads. In the scratch XDG_CONFIG_HOME, herdr-core links to the dots folder,
# so the core reads the dots config. SHELL is /bin/zsh, so a core that
# ignores the config runs /bin/zsh.
start_core() {
  in_scratch SHELL=/bin/zsh "$HC" server start > /dev/null
}

# Open a terminal with no command, so that the core starts its configured
# shell. The probe sits in .zshenv, which every zsh reads.
open_terminal() {
  printf '%s\n' "$1" > "$SCRATCH/home/.zshenv"
  hc run --bg > /dev/null
}

# Print the lines in a terminal that the core keeps, then wait until its
# screen shows them. A stop of the core loses a kept program, and the next
# start replaces it with the configured shell. The probe in .zshenv signals
# when that shell shows its prompt.
#
# The core answers a cursor position query (ESC [6n) after it reads all the
# output before the query. So the answer proves that the screen shows that
# output.
run_kept_terminal() {
  cat > "$SCRATCH/home/.zshenv" << 'EOF'
zle-line-init() {
  print -n '\e[6n' > /dev/tty
  read -rs -d R < /dev/tty
  : > $HOME/signal
}
zle -N zle-line-init
EOF
  hc run --bg --keep --name lost -- /bin/sh -c '
    printf "%s\n" "$@"
    stty -echo -icanon min 1
    printf "\033[6n"
    until [ "$c" = R ]; do c=$(dd bs=1 count=1 2> /dev/null); [ -n "$c" ] || break; done
    : > "$HOME/signal"
    exec sleep 60' sh "$@" > /dev/null
  wait_for_signal || bashunit::fail "the kept program got no answer to its cursor query"
}

screen_of_new_shell() {
  wait_for_signal
  hc read --lines 0 lost
}

hc() {
  in_scratch "$HC" "$@"
}

in_scratch() {
  env -u XDG_RUNTIME_DIR HOME="$SCRATCH/home" \
    XDG_CONFIG_HOME="$SCRATCH/config" XDG_STATE_HOME="$SCRATCH/state" \
    HC_SESSION="$SESSION" HC_SOCKET="$SOCKET" "$@" < /dev/null
}

# Print what a probe writes to the FIFO. A probe that never writes fails the
# test after 5 seconds.
wait_for_signal() {
  timeout 5 cat "$SCRATCH/home/signal"
}
