#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../deltoids_config.sh
source "$ROOT/tests/deltoids_config.sh"
SCRIPT="$ROOT/deltoids/setup.sh"

function set_up() {
  [[ -f $SCRIPT ]] || bashunit::fail "missing the file under test: $SCRIPT"
  HOME_DIR=$(bashunit::temp_dir "home")
  DOTS="$HOME_DIR/.dots/deltoids"
  CONFIG="$HOME_DIR/.config/deltoids"
  mkdir -p "$DOTS"
  cp "$ROOT/deltoids/config.toml" "$DOTS/config.toml"
}

# With mode = "auto", deltoids 0.20.0 reads the reply of the terminal as keys.
# The d key then opens the Discard dialog. A fixed mode sends no query.
function test_a_fresh_setup_gives_deltoids_the_fixed_dark_mode() {
  run_setup

  assert_same "dark" "$(deltoids_mode "$HOME_DIR")"
}

function test_a_setup_after_a_swap_to_light_gives_deltoids_the_light_mode() {
  mkdir -p "$HOME_DIR/.local/state/dots"
  echo light > "$HOME_DIR/.local/state/dots/theme"

  run_setup

  assert_same "light" "$(deltoids_mode "$HOME_DIR")"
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

function test_the_setup_of_tools_links_the_deltoids_config_folder_to_the_state_folder() {
  ln -s "$SCRIPT" "$DOTS/setup.sh"

  HOME="$HOME_DIR" bash "$ROOT/setup_tools.sh" > /dev/null 2>&1 < /dev/null

  assert_same "$HOME_DIR/.local/state/dots/deltoids" "$(readlink "$CONFIG")"
}

run_setup() {
  HOME="$HOME_DIR" "$SCRIPT" > /dev/null 2>&1 < /dev/null
}
