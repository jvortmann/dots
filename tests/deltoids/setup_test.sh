#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT="$ROOT/deltoids/setup.sh"

function set_up() {
  [[ -f $SCRIPT ]] || bashunit::fail "missing the file under test: $SCRIPT"
  HOME_DIR=$(bashunit::temp_dir "home")
  DOTS="$HOME_DIR/.dots/deltoids"
  CONFIG="$HOME_DIR/.config/deltoids"
  mkdir -p "$DOTS"
}

function test_moves_a_real_config_folder_aside_to_a_backup() {
  mkdir -p "$CONFIG"
  printf '[theme]\n' > "$CONFIG/config.toml"

  run_setup

  assert_same '[theme]' "$(cat "$CONFIG.pre-dots/config.toml" 2> /dev/null)"
}

function test_keeps_a_new_backup_out_of_an_earlier_one() {
  mkdir -p "$CONFIG" "$CONFIG.pre-dots"

  run_setup

  assert_directory_not_exists "$CONFIG.pre-dots/deltoids"
}

function test_the_setup_of_tools_links_the_deltoids_config_folder() {
  ln -s "$SCRIPT" "$DOTS/setup.sh"

  HOME="$HOME_DIR" bash "$ROOT/setup_tools.sh" > /dev/null 2>&1

  assert_same "$HOME_DIR/.dots/deltoids" "$(readlink "$CONFIG")"
}

run_setup() {
  HOME="$HOME_DIR" "$SCRIPT" > /dev/null 2>&1
}
