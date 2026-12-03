#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"

# Print the group, the command and the arguments of each palette entry with a title.
palette_commands() {
  jq -r '.palette[]? | select((.title | type) == "string" and .title != "")
    | .group + " " + .command + (if .args then " " + (.args | tojson) else "" end)' \
    "$ROOT/herdr-app/mods/$1/mod.json"
}

function test_the_palette_lists_copy_mode() {
  assert_equals "Terminal copy-mode.open" "$(palette_commands copy-mode)"
}

function test_the_palette_lists_the_recent_picker() {
  assert_equals 'Tab mod.open {"name":"recent-picker"}' "$(palette_commands recent-picker)"
}

function test_the_palette_lists_the_tab_bar_commands_that_need_no_popup() {
  assert_equals "Agent tab-bar.agents|App tab-bar.swap-theme|Pane tab-bar.changes|Tab tab-bar.last-tab" \
    "$(palette_commands tab-bar | sort | paste -sd '|' -)"
}
