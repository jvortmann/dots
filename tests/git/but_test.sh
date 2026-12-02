#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CONFIG="$ROOT/git/config"

function set_up() {
  WORK=$(bashunit::temp_dir "but-alias")
}

function test_but_reads_each_alias_from_the_git_config() {
  local expected
  expected=$(sort <<'EOF'
ab=absorb
ap=apply
bl=branch list --all
d=diff
ds=diff --stat
l=branch list
me=merge
pl=pull
px=push
rw=reword
s=show
sq=squash
ss=status -f
u=uncommit
un=unapply
und=undo
x=commit
xm=commit -m
EOF
)

  assert_same "$expected" "$(user_aliases | sort)"
}

function test_no_alias_takes_the_name_of_a_but_command() {
  local commands
  commands=$(in_scratch_but --help | sed -nE 's/^  ([a-z][a-z-]*)  .*/\1/p' | sort)

  assert_not_empty "$commands"
  assert_same "" "$(user_aliases | cut -d= -f1 | sort | comm -12 - <(printf '%s\n' "$commands"))"
}

# HOME is the test folder, so only the config under test gives aliases.
in_scratch_but() {
  HOME="$WORK" GIT_CONFIG_GLOBAL="$CONFIG" GIT_CONFIG_NOSYSTEM=1 \
    but -C "$WORK" "$@" < /dev/null 2> /dev/null
}

user_aliases() {
  in_scratch_but alias list --json | jq -r '.user[] | "\(.name)=\(.value)"'
}
