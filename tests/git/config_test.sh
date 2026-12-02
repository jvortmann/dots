#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CONFIG="$ROOT/git/config"

function set_up() {
  [[ -f $CONFIG ]] || bashunit::fail "missing the file under test: $CONFIG"
  WORK=$(bashunit::temp_dir "bdg")
  git init -q --bare "$WORK/remote.git"
  git clone -q "$WORK/remote.git" "$WORK/clone" 2> /dev/null
  in_clone commit -q --allow-empty -m "Start"
  in_clone push -q -u origin HEAD 2> /dev/null
}

function test_bdg_deletes_a_gone_branch_when_the_current_one_is_gone_too() {
  push_branch current
  push_branch merged
  in_clone switch -q current
  delete_upstream current merged

  local output
  output=$(in_clone bdg 2>&1)

  assert_not_contains "error" "$output"
  assert_same "current" "$(branches_like 'current\|merged')"
}

function test_bdg_keeps_a_gone_branch_that_a_worktree_uses() {
  push_branch elsewhere
  push_branch merged
  in_clone worktree add -q "$WORK/elsewhere" elsewhere
  delete_upstream elsewhere merged

  local output
  output=$(in_clone bdg 2>&1)

  assert_not_contains "error" "$output"
  assert_same "elsewhere" "$(branches_like 'elsewhere\|merged')"
}

function test_bdg_does_nothing_when_no_branch_is_gone() {
  push_branch active

  local output
  output=$(in_clone bdg 2>&1)

  assert_same "" "$output"
  assert_same "active" "$(branches_like 'active')"
}

function test_bdg_lists_only_the_names_to_delete() {
  push_branch active
  push_branch merged
  delete_upstream merged

  local listing
  listing=$(in_clone config alias.bdg | sed -e 's/^!git //' -e 's/ | xargs.*//')

  assert_same "merged" "$(eval "in_clone $listing")"
}

function test_lg_starts_the_author_at_one_column_one_space_after_the_widest_hash() {
  merge_a_side_branch

  local plain
  plain=$(in_clone lg | without_colors)

  assert_same "1" "$(author_columns "$plain" | sort -u | wc -l | tr -d ' ')"
  assert_matches '^\*   [0-9a-f]+ Test Author ' "$(printf '%s\n' "$plain" | head -1)"
}

function test_llg_shows_the_trailers_in_brackets_and_nothing_without_them() {
  merge_a_side_branch

  local plain
  plain=$(in_clone llg | without_colors)

  assert_not_contains "[]" "$plain"
  assert_contains "[fix] Side" "$plain"
}

function test_lg_shows_the_branches_in_parentheses_one_space_after_the_subject() {
  merge_a_side_branch
  in_clone commit -q --allow-empty -m "A longer subject than the others"

  assert_matches ' Side \(side\)$' "$(in_clone lg | without_colors | command grep ' Side ')"
}

function test_lg_shows_no_tags_by_default() {
  merge_a_side_branch
  in_clone tag v1 origin/main

  assert_not_contains "v1" "$(in_clone lg | without_colors)"
}

function test_lgt_shows_the_tags_after_the_branches() {
  merge_a_side_branch
  in_clone tag v1 origin/main

  assert_matches ' Start \(origin/main\) tag: v1$' "$(in_clone lgt | without_colors | tail -1)"
}

function test_lgt_shows_the_tags_in_magenta() {
  merge_a_side_branch
  in_clone tag v1 origin/main

  assert_contains $'\e[35mtag: v1' "$(in_clone lgt)"
}

function test_lgt_shows_a_tag_without_branches_alone() {
  merge_a_side_branch
  in_clone tag v1 side
  in_clone branch -q -D side

  assert_matches ' Side tag: v1$' "$(in_clone lgt | without_colors | command grep ' Side ')"
}

function test_llg_shows_the_branches_and_llgt_also_the_tags() {
  merge_a_side_branch
  in_clone tag v1 origin/main

  assert_matches ' Start \(origin/main\)$' "$(in_clone llg | without_colors | tail -1)"
  assert_matches ' Start \(origin/main\) tag: v1$' "$(in_clone llgt | without_colors | tail -1)"
}

function test_lg_ends_no_commit_row_with_spaces() {
  merge_a_side_branch
  in_clone commit -q --allow-empty -m "After the merge, so the merge row has no refs"

  assert_same "0" "$(in_clone lg | without_colors | command grep -cE '[0-9a-f]{7}.* $')"
  assert_same "0" "$(in_clone lgt | without_colors | command grep -cE '[0-9a-f]{7}.* $')"
}

function test_the_aliases_live_in_their_own_file_and_resolve_as_before_the_move() {
  assert_same "$(< "$ROOT/tests/git/config_aliases.txt")" \
    "$(GIT_CONFIG_NOSYSTEM=1 in_clone config --get-regexp '^alias\.')"
  assert_same "" "$(git config --file "$CONFIG" --no-includes --get-regexp '^alias\.')"
}

function test_the_move_of_the_aliases_keeps_every_other_setting_in_its_order() {
  assert_same "$(< "$ROOT/tests/git/config_settings.txt")" \
    "$(git config --file "$CONFIG" --no-includes --list | command grep -v '^include\.path=alias$')"
}

function test_px_pushes_as_git_push_does_with_its_arguments_when_the_target_is_not_trunk() {
  in_clone branch -q feature
  in_clone commit -q --allow-empty -m "Not pushed"
  local pushed
  pushed=$(origin_ref main)

  in_clone px origin feature > /dev/null 2>&1

  assert_same "$(in_clone rev-parse feature) $pushed" "$(origin_ref feature) $(origin_ref main)"
}

function test_px_on_trunk_pushes_main_at_trunk_and_not_trunk() {
  use_trunk_target
  in_clone switch -q trunk

  in_clone px > /dev/null 2>&1

  assert_same "$(in_clone rev-parse trunk) no trunk" "$(origin_ref main) $(origin_ref trunk)"
}

function test_px_on_main_fast_forwards_main_to_trunk_and_pushes_it() {
  use_trunk_target
  local trunk
  trunk=$(in_clone rev-parse trunk)

  in_clone px > /dev/null 2>&1

  assert_same "$trunk $trunk" "$(in_clone rev-parse main) $(origin_ref main)"
}

function test_px_on_the_gitbutler_workspace_pushes_main_at_trunk_and_not_the_workspace() {
  use_trunk_target
  in_clone switch -q -c gitbutler/workspace trunk
  in_clone commit -q --allow-empty -m "GitButler Workspace Commit"

  in_clone px > /dev/null 2>&1

  assert_same "$(in_clone rev-parse trunk) no gitbutler/workspace" \
    "$(origin_ref main) $(origin_ref gitbutler/workspace)"
}

function test_px_refuses_a_main_that_cannot_fast_forward_to_trunk_and_pushes_nothing() {
  use_trunk_target
  in_clone commit -q --allow-empty -m "Only on main"
  in_clone switch -q trunk
  local pushed out
  pushed=$(origin_ref main)

  out=$(in_clone px 2>&1)

  assert_same "1 $pushed" "$? $(origin_ref main)"
  assert_contains "px: main does not fast-forward to trunk. Nothing pushed" "$out"
}

function test_px_on_main_refuses_a_main_ahead_of_trunk_and_pushes_nothing() {
  use_trunk_target
  in_clone merge -q --ff-only trunk
  in_clone commit -q --allow-empty -m "Only on main"
  local pushed out
  pushed=$(origin_ref main)

  out=$(in_clone px 2>&1)

  assert_same "1 $pushed" "$? $(origin_ref main)"
  assert_contains "px: main does not fast-forward to trunk. Nothing pushed" "$out"
}

function test_px_refuses_arguments_when_the_target_is_trunk_and_pushes_nothing() {
  use_trunk_target
  local pushed out
  pushed=$(origin_ref main)

  out=$(in_clone px origin trunk 2>&1)

  assert_same "1 $pushed no trunk" "$? $(origin_ref main) $(origin_ref trunk)"
  assert_contains "px: the target is trunk, so px pushes only main and takes no arguments" "$out"
}

function test_px_pushes_the_branch_as_git_push_does_when_trunk_is_the_target_and_main_is_missing() {
  use_trunk_target
  in_clone switch -q trunk
  in_clone branch -q -D main

  in_clone px > /dev/null 2>&1

  assert_same "$(in_clone rev-parse trunk) no main" "$(origin_ref trunk) $(has_local_branch main)"
}

# HOME is the test folder, so the aliases cannot lean on files installed there.
in_clone() {
  HOME="$WORK" GIT_CONFIG_GLOBAL="$CONFIG" git -C "$WORK/clone" -c user.name="Test Author" \
    -c user.email=test@example.com -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"
}

# History: Start, a side branch with one commit that has a trailer, a merge.
merge_a_side_branch() {
  in_clone switch -q -c side
  in_clone commit -q --allow-empty -m "Side" -m "Change-type: fix"
  in_clone switch -q -
  in_clone merge -q --no-ff -m "Merge side" side
}

without_colors() {
  sed $'s/\x1b\\[[0-9;]*m//g'
}

# The column where the author starts, for each row that shows a commit.
author_columns() {
  printf '%s\n' "$1" | awk '/[0-9a-f]{7}/ { print index($0, "Test Author") }'
}

push_branch() {
  in_clone branch -q "$1"
  in_clone push -q -u origin "$1" 2> /dev/null
}

delete_upstream() {
  git -C "$WORK/remote.git" branch -q -D "$@"
  in_clone fetch -q --prune
}

# A GitButler repo whose target is the local trunk, one commit ahead of main.
use_trunk_target() {
  in_clone config gitbutler.project.targetRef refs/heads/trunk
  in_clone switch -q -c trunk
  in_clone commit -q --allow-empty -m "Landed"
  in_clone switch -q main
}

has_local_branch() {
  in_clone show-ref -q --verify "refs/heads/$1" && echo "$1" || echo "no $1"
}

origin_ref() {
  git -C "$WORK/remote.git" rev-parse -q --verify "refs/heads/$1" || echo "no $1"
}

branches_like() {
  in_clone for-each-ref --format='%(refname:short)' refs/heads | command grep "^\($1\)$" | paste -sd' ' -
}
