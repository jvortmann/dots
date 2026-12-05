#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
DEFAULTS="$ROOT/zsh/conf/defaults"
COLORS="$ROOT/zsh/conf/lib/colors"
PLUGIN="$ROOT/zsh/conf/plugins/gitstatus.zsh"
HOMEBREW_ZSH=/opt/homebrew/bin/zsh
PLUGIN_PATH=/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin
# shellcheck source=../../../fakes/fakes.sh
source "$ROOT/tests/fakes/fakes.sh"

# Run a command in the test repository, in a zsh that loads only the defaults,
# the colors and the plugin, in the order of zsh/init.zsh.
in_plugin_zsh() {
  (cd "$REPO" && env -i HOME="$HOME" USER="$USER" TERM=xterm-256color \
    PATH=${FAKE_BIN:+$FAKE_BIN:}$PLUGIN_PATH "$HOMEBREW_ZSH" -f -c \
    "source ${DEFAULTS@Q}; source ${COLORS@Q}; source ${PLUGIN@Q}; $1" < /dev/null 2> /dev/null)
}

# The git part of the prompt as plain text, without its color codes.
SHOW='s=$(git_prompt_string 2>&1); s=${s//\%\{[^%]#\%\}/}; print -r -- "${s//\%\{\%\}/}"'

# The names of the state marks that the git prompt shows, in a fixed order.
MARKS='s=$(git_prompt_string 2>&1); for m in MERGING DELETED UNTRACKED MODIFIED STAGED; do
  v=_GIT_PROMPT_$m; [[ $s == *"${(P)v}"* ]] && print -n "$m "; done; [[ $s == *ERROR* ]] && print -n ERROR'

function set_up() {
  [[ -f $PLUGIN ]] || bashunit::fail "missing the file under test: $PLUGIN"
  [[ -x $HOMEBREW_ZSH ]] || bashunit::skip "needs Homebrew zsh"
  [[ -z $(PATH=$PLUGIN_PATH command -v rstat) ]] ||
    bashunit::fail "rstat is on $PLUGIN_PATH, so the tests skip the git code"
  REPO=$(bashunit::temp_dir "gitstatus")
  FAKE_BIN=""
  in_repo init -q -b main
  printf 'one\n' > "$REPO/kept.txt"
  printf 'two\n' > "$REPO/gone.txt"
  in_repo add kept.txt gone.txt
  in_repo commit -q -m "Start"
}

function test_git_prompt_shows_no_mark_in_a_clean_repository() {
  assert_same "" "$(in_plugin_zsh "$MARKS")"
}

function test_git_prompt_marks_an_untracked_file() {
  printf 'new\n' > "$REPO/new.txt"

  assert_same "UNTRACKED " "$(in_plugin_zsh "$MARKS")"
}

function test_git_prompt_marks_a_modified_file() {
  printf 'changed\n' > "$REPO/kept.txt"

  assert_same "MODIFIED " "$(in_plugin_zsh "$MARKS")"
}

function test_git_prompt_marks_a_deleted_file() {
  rm "$REPO/gone.txt"

  assert_same "DELETED " "$(in_plugin_zsh "$MARKS")"
}

function test_git_prompt_marks_a_staged_file() {
  printf 'changed\n' > "$REPO/kept.txt"
  in_repo add kept.txt

  assert_same "STAGED " "$(in_plugin_zsh "$MARKS")"
}

function test_git_prompt_marks_a_merge_conflict() {
  in_repo switch -q -c side
  printf 'side\n' > "$REPO/kept.txt"
  in_repo commit -q -am "Side"
  in_repo switch -q main
  printf 'main\n' > "$REPO/kept.txt"
  in_repo commit -q -am "Main"
  in_repo merge -q side > /dev/null 2>&1

  assert_same "MERGING " "$(in_plugin_zsh "$MARKS")"
}

function test_git_prompt_marks_a_change_without_running_grep() {
  printf 'new\n' > "$REPO/new.txt"

  assert_same "UNTRACKED " "$(in_plugin_zsh "function grep { print GREP_CALLED; }; $MARKS")"
}

function test_git_prompt_shows_the_branch() {
  assert_same "[main]" "$(in_plugin_zsh "$SHOW")"
}

function test_git_prompt_shows_commits_ahead_of_the_upstream() {
  track_upstream
  in_repo commit -q --allow-empty -m "Ahead"

  assert_same "[main][↑1]" "$(in_plugin_zsh "$SHOW")"
}

function test_git_prompt_shows_commits_behind_the_upstream() {
  track_upstream
  push_from_another_clone

  assert_same "[main][↓1]" "$(in_plugin_zsh "$SHOW")"
}

function test_git_prompt_shows_a_detached_head() {
  in_repo commit -q --allow-empty -m "Next"
  in_repo switch -q --detach HEAD~1

  assert_same "[HEAD detached at $(in_repo rev-parse --short HEAD)]" "$(in_plugin_zsh "$SHOW")"
}

function test_git_prompt_shows_nothing_before_the_first_commit() {
  REPO=$(bashunit::temp_dir "unborn")
  in_repo init -q -b main

  assert_same "" "$(in_plugin_zsh "$SHOW")"
}

function test_git_prompt_shows_nothing_outside_a_repository() {
  REPO=$(bashunit::temp_dir "plain")

  assert_same "" "$(in_plugin_zsh "$SHOW")"
}

function test_git_prompt_runs_git_once() {
  printf 'new\n' > "$REPO/new.txt"

  local calls
  calls=$(bashunit::temp_file "git_calls")
  in_plugin_zsh "function git { print \$1 >> $calls; command git \"\$@\"; }; git_prompt_string" > /dev/null

  assert_same "1" "$(wc -l < "$calls" | tr -d ' ')"
}

function test_git_prompt_shows_the_line_of_rstat_when_rstat_is_on_the_path() {
  fake_rstat 'printf "[fake][line]\n"'

  assert_same "[fake][line]" "$(in_plugin_zsh git_prompt_string)"
}

function test_git_prompt_starts_rstat_once_for_the_zsh_shell() {
  local calls
  calls=$(bashunit::temp_file "rstat_calls")
  fake_rstat "$(printf 'echo "$*" >> %q' "$calls")"

  in_plugin_zsh git_prompt_string > /dev/null

  assert_same "--shell zsh" "$(cat "$calls")"
}

function test_git_prompt_shows_the_exit_code_of_rstat_in_red_when_rstat_fails() {
  fake_rstat 'echo partial; exit 3'

  assert_same "$(in_plugin_zsh 'print -r -- "%{$RED%}[rstat:3]%{$RESET%}"')" \
    "$(in_plugin_zsh git_prompt_string)"
}

function test_git_prompt_shows_the_error_of_rstat_when_rstat_fails() {
  fake_rstat 'echo "rstat: cannot read the index" >&2; exit 3'

  assert_same "rstat: cannot read the index" \
    "$(in_plugin_zsh 'git_prompt_string 2>&1 > /dev/null')"
}

function test_git_prompt_shows_exit_code_127_when_the_hash_of_rstat_is_stale() {
  assert_same "$(in_plugin_zsh 'print -r -- "%{$RED%}[rstat:127]%{$RESET%}"')" \
    "$(in_plugin_zsh "hash rstat=${REPO@Q}/gone/rstat; git_prompt_string")"
}

in_repo() {
  git -C "$REPO" -c user.name=Test -c user.email=test@example.com \
    -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"
}

track_upstream() {
  git init -q --bare "$REPO.remote"
  in_repo remote add origin "$REPO.remote"
  in_repo push -q -u origin main 2> /dev/null
}

# Puts a fake rstat, which runs the shell code in $1, first on the PATH of
# the prompt.
fake_rstat() {
  FAKE_BIN=$(bashunit::temp_dir "bin")
  fake_program "$FAKE_BIN" rstat "$1"
}

push_from_another_clone() {
  git clone -q "$REPO.remote" "$REPO.other" 2> /dev/null
  REPO="$REPO.other" in_repo commit -q --allow-empty -m "Elsewhere"
  REPO="$REPO.other" in_repo push -q 2> /dev/null
  in_repo fetch -q
}
