#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SCRIPT="$ROOT/git/hooks/add-work-item-id"

function set_up() {
  [[ -f $SCRIPT ]] || bashunit::fail "missing the file under test: $SCRIPT"
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  MSG=$(bashunit::temp_file "msg")
}

function test_adds_the_work_item_id_of_a_branch_with_a_ticket_prefix() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" ABC-123-test "$MSG" </dev/null

  assert_equals "Add a thing

Work-item-id: ABC-123" "$(cat "$MSG")"
}

function test_adds_no_trailer_for_a_plan_lane_name() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" herdr-deltoids-gitbutler-63 "$MSG" </dev/null

  assert_equals "Add a thing" "$(cat "$MSG")"
}

function test_keeps_one_work_item_id_when_the_message_already_has_it() {
  printf 'Add a thing\n\nChange-type: fix\nWork-item-id: ABC-123\n' > "$MSG"

  "$SCRIPT" ABC-123-test "$MSG" </dev/null

  assert_equals "1" "$(grep -c '^Work-item-id: ABC-123$' "$MSG")"
}
