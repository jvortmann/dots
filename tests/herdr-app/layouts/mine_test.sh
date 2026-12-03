#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
LAYOUT="$ROOT/herdr-app/layouts/mine.json"

function test_panes_that_are_not_selected_fade_by_0_6() {
  assert_same "0.6" "$(jq -r '.. | objects | select(.tab == "active") | .pane.veil' "$LAYOUT")"
}
