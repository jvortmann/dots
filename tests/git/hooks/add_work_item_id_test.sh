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

function test_adds_no_trailer_when_a_word_comes_before_the_ticket_id() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" feature/foo-ABC-123-x "$MSG" </dev/null

  assert_equals "Add a thing" "$(cat "$MSG")"
}

function test_writes_a_lowercase_ticket_id_in_uppercase() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" jira-123-short-description "$MSG" </dev/null

  assert_equals "Add a thing

Work-item-id: JIRA-123" "$(cat "$MSG")"
}

function test_adds_the_work_item_id_when_a_slash_follows_it() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" JIRA-123/short-description "$MSG" </dev/null

  assert_equals "Add a thing

Work-item-id: JIRA-123" "$(cat "$MSG")"
}

function test_adds_no_trailer_when_nothing_follows_the_ticket_id() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" JIRA-123 "$MSG" </dev/null

  assert_equals "Add a thing" "$(cat "$MSG")"
}

function test_adds_the_work_item_id_after_a_developer_folder() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" J.Doe_2-dev/ABC-123-x "$MSG" </dev/null

  assert_equals "Add a thing

Work-item-id: ABC-123" "$(cat "$MSG")"
}

function test_adds_no_trailer_after_two_leading_folders() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" a/b/ABC-123-x "$MSG" </dev/null

  assert_equals "Add a thing" "$(cat "$MSG")"
}

function test_takes_the_ticket_id_at_the_start_over_a_later_one() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" ABC-123/DEF-456-x "$MSG" </dev/null

  assert_equals "Add a thing

Work-item-id: ABC-123" "$(cat "$MSG")"
}

function test_adds_no_trailer_when_a_slash_follows_the_ticket_id_after_a_folder() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" jv/ABC-123/x "$MSG" </dev/null

  assert_equals "Add a thing" "$(cat "$MSG")"
}

function test_adds_no_trailer_when_the_description_is_empty() {
  printf 'Add a thing\n' > "$MSG"

  "$SCRIPT" ABC-123- "$MSG" </dev/null

  assert_equals "Add a thing" "$(cat "$MSG")"
}
