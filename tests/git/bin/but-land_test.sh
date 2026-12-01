#!/bin/bash

source "$(dirname "${BASH_SOURCE[0]}")/scratch_repo.sh"

function set_up_before_script() {
  build_template plain true
  build_template lanes lanes_on_trunk
}

function test_lands_a_lane_on_main_and_does_not_push_it() {
  use_template lanes
  local pushed
  pushed=$(origin_sha)

  in_repo "$BIN/but-land" l1 > /dev/null 2>&1

  assert_same "b $pushed" "$(in_repo git show main:b) $(origin_sha)"
}

function test_lands_the_lanes_in_the_order_given() {
  use_template lanes

  in_repo "$BIN/but-land" l2 l1 > /dev/null 2>&1

  assert_same $'add b\nadd c\ninit' "$(in_repo git log --format=%s main)"
}

function test_lands_a_stacked_lane_with_the_lanes_below_it() {
  use_template lanes

  in_repo "$BIN/but-land" s2 > /dev/null 2>&1

  assert_same $'add e\nadd d\ninit' "$(in_repo git log --format=%s main)"
}

function test_prints_the_landed_lanes_and_the_push_command() {
  use_template lanes
  local out

  out=$(in_repo "$BIN/but-land" s2 l1 2> /dev/null)

  assert_contains "Landed on main: s1 s2 l1" "$out"
  assert_contains "git push origin main" "$out"
}

function test_refuses_a_lane_that_is_not_applied_and_lands_nothing() {
  use_template lanes
  local trunk out
  trunk=$(sha trunk)

  out=$(in_repo "$BIN/but-land" l1 nope 2>&1)

  assert_same "1 $trunk" "$? $(sha trunk)"
  assert_contains "no applied lane is called nope" "$out"
}

function test_refuses_a_main_that_cannot_fast_forward_and_lands_nothing() {
  use_template lanes
  in_repo git update-ref refs/heads/main "$(in_repo git commit-tree -m local 'main^{tree}' -p main)"
  local trunk out
  trunk=$(sha trunk)

  out=$(in_repo "$BIN/but-land" l1 2>&1)

  assert_same "1 $trunk" "$? $(sha trunk)"
  assert_contains "main has commits that trunk does not have" "$out"
}

function test_refuses_when_origin_has_commits_that_trunk_lacks() {
  use_template lanes
  push_from_elsewhere remote-work
  in_repo git fetch -q origin
  local trunk out
  trunk=$(sha trunk)

  out=$(in_repo "$BIN/but-land" l1 2>&1)

  assert_same "1 $trunk" "$? $(sha trunk)"
  assert_contains "origin/main has commits that trunk does not have" "$out"
}

function test_refuses_a_target_other_than_trunk() {
  use_template lanes
  in_repo but config target origin/main > /dev/null 2>&1
  local trunk out
  trunk=$(sha trunk)

  out=$(in_repo "$BIN/but-land" l1 2>&1)

  assert_same "1 $trunk" "$? $(sha trunk)"
  assert_contains "the target is origin/main, not trunk. Run but-sync first" "$out"
}

function test_refuses_a_repo_that_is_not_a_gitbutler_repo() {
  use_template plain
  local out

  out=$(in_repo "$BIN/but-land" l1 2>&1)

  assert_same "1 no gitbutler" "$? $([[ -d $REPO/.git/gitbutler ]] && echo gitbutler || echo no gitbutler)"
  assert_contains "not a GitButler repository" "$out"
}

function test_refuses_a_call_with_no_lane() {
  use_template lanes
  local out

  out=$(in_repo "$BIN/but-land" 2>&1)

  assert_same "1" "$?"
  assert_contains "usage: but-land <lane>..." "$out"
}

function test_refuses_a_lane_behind_trunk_and_makes_no_merge_commit() {
  use_template lanes
  in_repo git update-ref refs/heads/trunk "$(in_repo git commit-tree -m elsewhere 'trunk^{tree}' -p trunk)"

  local trunk
  trunk=$(sha trunk)

  in_repo "$BIN/but-land" l1 > /dev/null 2>&1

  assert_same "1 $trunk" "$? $(sha trunk)"
}

# Two lanes, l1 and l2, and a stack of three lanes, s1 under s2 under s3.
lanes_on_trunk() {
  add_lane l1 b
  add_lane l2 c
  use_trunk
  add_lane s1 d
  in_repo but branch new s2 --above s1 > /dev/null 2>&1
  add_lane s2 e
  in_repo but branch new s3 --above s2 > /dev/null 2>&1
  add_lane s3 f
}
