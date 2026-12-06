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

# On auto, deltoids asks the terminal for its background, so a swap of the
# theme needs no change to the config.
function test_a_fresh_setup_gives_deltoids_the_auto_mode() {
  run_setup

  assert_same "auto" "$(deltoids_mode "$HOME_DIR")"
}

function test_a_setup_writes_no_copy_of_the_config_into_the_state_folder() {
  run_setup

  assert_directory_not_exists "$HOME_DIR/.local/state/dots/deltoids"
}

# An earlier setup linked the config folder to a copy of the config in the
# state folder.
function test_replaces_the_old_folder_link_with_a_real_folder_that_links_the_dots_config_file() {
  mkdir -p "$HOME_DIR/.local/state/dots/deltoids" "$HOME_DIR/.config"
  printf '[theme]\nmode = "dark"\n' > "$HOME_DIR/.local/state/dots/deltoids/config.toml"
  ln -s "$HOME_DIR/.local/state/dots/deltoids" "$CONFIG"

  run_setup

  assert_same "deltoids, folder: config.toml -> $DOTS/config.toml" \
    "$(cd "$HOME_DIR/.config" && echo *), $(config_folder)"
}

function test_moves_a_config_folder_link_of_the_user_aside_to_a_backup() {
  mkdir -p "$HOME_DIR/own-deltoids" "$HOME_DIR/.config"
  ln -s "$HOME_DIR/own-deltoids" "$CONFIG"

  run_setup

  assert_same "$HOME_DIR/own-deltoids" "$(readlink "$CONFIG.pre-dots")"
}

function test_a_second_setup_keeps_the_config_folder_and_makes_no_backup() {
  run_setup

  run_setup

  assert_same "deltoids, folder: config.toml -> $DOTS/config.toml" \
    "$(cd "$HOME_DIR/.config" && echo *), $(config_folder)"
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

function test_the_setup_of_tools_links_the_dots_config_file_into_a_real_deltoids_folder() {
  ln -s "$SCRIPT" "$DOTS/setup.sh"

  HOME="$HOME_DIR" bash "$ROOT/setup_tools.sh" > /dev/null 2>&1 < /dev/null

  assert_same "folder: config.toml -> $DOTS/config.toml" "$(config_folder)"
}

run_setup() {
  HOME="$HOME_DIR" "$SCRIPT" > /dev/null 2>&1 < /dev/null
}

# Prints the deltoids config folder under the scratch HOME. For a folder link,
# it prints the target. For a real folder, it prints each entry, and the target
# of each link.
config_folder() {
  if [[ -L $CONFIG ]]; then
    echo "link -> $(readlink "$CONFIG")"
    return
  fi
  local entry name entries=()
  for entry in "$CONFIG"/*; do
    name=${entry##*/}
    [[ -L $entry ]] && name+=" -> $(readlink "$entry")"
    entries+=("$name")
  done
  echo "folder: ${entries[*]}"
}
