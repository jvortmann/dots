#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

function test_the_dots_ship_no_git_programs_and_no_git_setup() {
  assert_same "no bin, no setup.sh, no git tool" \
    "$(exists "$ROOT/git/bin" bin), $(exists "$ROOT/git/setup.sh" setup.sh), $(lists_git_tool)"
}

exists() {
  [[ -e $1 ]] && echo "$2" || echo "no $2"
}

lists_git_tool() {
  rg -qx git "$ROOT/setup_tools.sh" && echo "git tool" || echo "no git tool"
}
