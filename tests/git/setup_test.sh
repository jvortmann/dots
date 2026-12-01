#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT="$ROOT/git/setup.sh"

function set_up() {
  [[ -f $SCRIPT ]] || bashunit::fail "missing the file under test: $SCRIPT"
  HOME_DIR=$(bashunit::temp_dir "home")
  DOTS="$HOME_DIR/.dots/git"
  mkdir -p "$DOTS/bin"
  touch "$DOTS/bin/but-land" "$DOTS/bin/but-sync"
}

function test_links_each_program_of_the_bin_folder_into_the_local_bin() {
  run_setup

  assert_same "$DOTS/bin/but-land $DOTS/bin/but-sync" \
    "$(readlink "$HOME_DIR/.local/bin/but-land") $(readlink "$HOME_DIR/.local/bin/but-sync")"
}

function test_the_setup_of_tools_links_the_git_programs() {
  ln -s "$SCRIPT" "$DOTS/setup.sh"

  HOME="$HOME_DIR" bash "$ROOT/setup_tools.sh" > /dev/null 2>&1

  assert_same "$DOTS/bin/but-land" "$(readlink "$HOME_DIR/.local/bin/but-land")"
}

run_setup() {
  HOME="$HOME_DIR" "$SCRIPT" > /dev/null 2>&1
}
