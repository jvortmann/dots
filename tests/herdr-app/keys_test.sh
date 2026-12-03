#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
KEYS="$ROOT/herdr-app/keys.json"

function test_ctrl_a_shift_hjkl_resize_the_pane_toward_the_letter() {
  assert_same "$(printf '%s\n' \
    "ctrl-a shift-h=pane.resize:left" \
    "ctrl-a shift-j=pane.resize:down" \
    "ctrl-a shift-k=pane.resize:up" \
    "ctrl-a shift-l=pane.resize:right")" \
    "$(bindings global "ctrl-a shift-h" "ctrl-a shift-j" "ctrl-a shift-k" "ctrl-a shift-l")"
}

# Print "<chord>=<action>" for each chord of a section, one on each line.
bindings() {
  local section=$1
  shift
  jq -r --arg section "$section" '.[$section] as $keys
    | $ARGS.positional[] | "\(.)=\($keys[.])"' "$KEYS" --args "$@"
}
