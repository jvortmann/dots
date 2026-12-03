#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
LAYOUT="$ROOT/herdr-app/layouts/mine.json"

function test_panes_that_are_not_selected_fade_by_0_6() {
  assert_same "0.6" "$(jq -r '.. | objects | select(.tab == "active") | .pane.veil' "$LAYOUT")"
}

function test_a_click_on_a_file_goes_to_the_open_in_nvim_mod() {
  assert_same '["open-in-nvim"]' "$(jq -c '.link_handlers' "$LAYOUT")"
}
