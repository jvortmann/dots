#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
PLUGIN="$ROOT/zsh/conf/plugins/mise.zsh"
HOMEBREW_ZSH=/opt/homebrew/bin/zsh

function set_up() {
  [[ -f $PLUGIN ]] || bashunit::fail "missing the file under test: $PLUGIN"
  [[ -x $HOMEBREW_ZSH ]] || bashunit::skip "needs Homebrew zsh"
  HOME_DIR=$(bashunit::temp_dir "home")
}

function test_rust_homes_point_at_the_mise_rust_install_in_the_default_data_dir() {
  local rust="$HOME_DIR/.local/share/mise/installs/rust/latest"
  mkdir -p "$rust"

  assert_same "$rust $rust" "$(rust_homes_after_the_plugin)"
}

function test_rust_homes_follow_a_mise_data_dir_set_by_the_user() {
  local data_dir
  data_dir=$(bashunit::temp_dir "mise")
  local rust="$data_dir/installs/rust/latest"
  mkdir -p "$rust"

  assert_same "$rust $rust" "$(rust_homes_after_the_plugin MISE_DATA_DIR="$data_dir")"
}

# A Rust from elsewhere, such as ~/.rustup, must keep working on a machine
# where mise installed no Rust.
function test_rust_homes_stay_unset_with_no_mise_rust_install() {
  assert_same " " "$(rust_homes_after_the_plugin)"
}

# Prints RUSTUP_HOME and CARGO_HOME after a zsh with no inherited Rust or
# mise settings sources the plugin. Extra arguments go to env.
function rust_homes_after_the_plugin() {
  env -u RUSTUP_HOME -u CARGO_HOME -u MISE_DATA_DIR HOME="$HOME_DIR" "$@" \
    "$HOMEBREW_ZSH" -f -c 'source "$1"; print -r -- "$RUSTUP_HOME $CARGO_HOME"' \
    zsh "$PLUGIN" </dev/null
}
