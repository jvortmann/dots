#!/bin/bash

source "$(dirname "${BASH_SOURCE[0]}")/scratch_repo.sh"
source "$(dirname "${BASH_SOURCE[0]}")/../../fakes/fakes.sh"

function set_up_before_script() {
  build_template plain true
  build_template main_checked_out in_repo but status
  build_template lane add_lane l1 b
  build_template lane_on_trunk lane_on_trunk
}

function test_makes_trunk_at_main_the_target() {
  use_template lane

  in_repo "$BIN/but-sync" > /dev/null 2>&1

  assert_same "trunk $(sha main)" "$(target) $(sha trunk)"
}

function test_moves_trunk_to_a_commit_pushed_from_elsewhere() {
  use_template lane_on_trunk
  push_from_elsewhere remote-work

  in_repo "$BIN/but-sync" > /dev/null 2>&1

  assert_same "$(origin_sha)" "$(sha trunk)"
}

function test_rebases_the_lanes_onto_a_commit_pushed_from_elsewhere() {
  use_template lane_on_trunk
  push_from_elsewhere remote-work

  in_repo "$BIN/but-sync" > /dev/null 2>&1

  in_repo git merge-base --is-ancestor "$(origin_sha)" l1
  assert_successful_code
}

function test_keeps_a_landed_lane_local_and_does_not_push_it() {
  use_template lane_on_trunk
  land_by_hand l1
  local landed pushed
  landed=$(sha main)
  pushed=$(origin_sha)

  in_repo "$BIN/but-sync" > /dev/null 2>&1

  assert_same "0 $landed $landed $pushed" "$? $(sha main) $(sha trunk) $(origin_sha)"
}

function test_moves_a_checked_out_main_to_a_commit_pushed_from_elsewhere() {
  use_template main_checked_out
  push_from_elsewhere remote-work

  in_repo "$BIN/but-sync" > /dev/null 2>&1

  assert_same "main $(origin_sha)" "$(in_repo git branch --show-current) $(sha main)"
}

function test_refuses_a_repo_that_is_not_a_gitbutler_repo() {
  use_template plain
  local out

  out=$(in_repo "$BIN/but-sync" 2>&1)

  assert_same "1 no trunk" "$? $(has_branch trunk)"
  assert_contains "not a GitButler repository" "$out"
}

function test_refuses_a_main_that_diverged_from_origin() {
  use_template lane_on_trunk
  land_by_hand l1
  push_from_elsewhere remote-work
  local trunk out
  trunk=$(sha trunk)

  out=$(in_repo "$BIN/but-sync" 2>&1)

  assert_same "1 $trunk" "$? $(sha trunk)"
  assert_contains "main and origin/main have diverged" "$out"
}

function test_refuses_a_trunk_with_commits_that_main_lacks() {
  use_template lane_on_trunk
  in_repo but merge l1 > /dev/null 2>&1
  local trunk out
  trunk=$(sha trunk)

  out=$(in_repo "$BIN/but-sync" 2>&1)

  assert_same "1 $trunk" "$? $(sha trunk)"
  assert_contains "trunk has commits that main does not have" "$out"
}

function test_prints_the_usage_for_help_and_runs_no_git_or_but() {
  local fakes flag out
  fakes=$(bashunit::temp_dir "fakes")
  fake_program "$fakes" git 'echo "git $*" >> "${0%/*}/calls"'
  fake_program "$fakes" but 'echo "but $*" >> "${0%/*}/calls"'

  for flag in --help -h; do
    out=$(PATH="$fakes:$PATH" "$BIN/but-sync" "$flag" 2>&1 < /dev/null)
    assert_same "$flag 0" "$flag $?"
    assert_contains "Usage: but-sync" "$out"
  done
  assert_same "" "$(cat "$fakes/calls" 2> /dev/null)"
}

lane_on_trunk() {
  add_lane l1 b
  use_trunk
}
