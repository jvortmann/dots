#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
HOOK="$ROOT/git/hooks/prepare-commit-msg"

function set_up() {
  [[ -f $HOOK ]] || bashunit::fail "missing the file under test: $HOOK"
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  REPO=$(bashunit::temp_dir "repo")
  git init -q -b ABC-123-test "$REPO"
  MSG=$(bashunit::temp_file "msg")
}

function test_adds_the_work_item_id_of_the_current_branch() {
  printf 'Add a thing\n' > "$MSG"

  (cd "$REPO" && "$HOOK" "$MSG" </dev/null)

  assert_equals "Add a thing

Work-item-id: ABC-123" "$(cat "$MSG")"
}
