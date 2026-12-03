#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
MOD="$ROOT/herdr-app/mods/open-in-nvim/mod.json"

# link.js gives a file that is not text back to the usual opener. So the rule
# takes a click on a file of any name.
function test_takes_a_click_on_a_file_of_any_name() {
  assert_same "file ." "$(jq -r '.link_handlers[] | "\(.kind) \(.pattern)"' "$MOD")"
}
