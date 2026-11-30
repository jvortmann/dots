#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# A planted run that lasts this many seconds is hung. Under the load of other
# suites, a run that works can take more than 10 seconds.
HUNG_RUN_SECONDS=60

PASSING_TEST='function test_passes() { assert_same 1 1; }'
LONG_NAME_TEST='function test_has_a_name_that_is_longer_than_the_80_columns_of_a_terminal_that_gives_no_size() {
  assert_same 1 1
}'
PASSING_CASE='import { test } from "node:test";
import assert from "node:assert/strict";
test("adds", () => assert.equal(1 + 1, 2));'
FAILING_TEST='function test_fails_on_purpose() { assert_same "a" "b"; }'
FAILING_CASE='import { test } from "node:test";
import assert from "node:assert/strict";
test("fails on purpose", () => assert.equal("a", "b"));'
STUCK_TEST='function test_takes_5_seconds() { sleep 5; assert_same 1 1; }'
TERMINAL_TEST='function test_notes_its_terminal() { ps -o tty= -p $$ | tr -d "[:space:]" > terminal; assert_same 1 1; }
function test_notes_the_input_of_its_terminal() {
  if read -r -t 0 < /dev/tty; then echo waiting > input; else echo none > input; fi
  assert_same 1 1
}'
STUCK_CASE='import { test } from "node:test";
test("waits a minute", () => new Promise((resolve) => setTimeout(resolve, 60000)));'
# The limit of a test starts after set_up_before_script ends. The limit cannot
# stop the planted file before it writes the name of its tmux server.
TMUX_TEST='function set_up_before_script() {
  tmux -L "tests-run-$$" -f /dev/null new-session -d -P -F "#{pid} #{socket_path}" cat > server 7> server_end
  echo "$TMUX_TMPDIR" > tmux_tmpdir
}
function test_waits_on_a_fifo_that_nothing_writes() {
  mkfifo silent
  read -r < silent
}'
STARTED_TMUX_TEST='function test_starts_a_tmux_server_says_so_and_waits_for_go() {
  tmux -L "tests-run-$$" -f /dev/null new-session -d -P -F "#{pid} #{socket_path}" cat > server 7> server_end
  echo "$BASHPID" > test_pid
  { echo started > started; read -r _; } < go
}'
HELD_TEST='function test_says_it_started_and_waits_for_go() {
  echo "$TMUX_TMPDIR" > tmux_tmpdir
  { echo started > started; read -r _; } < go
}'
# The time in milliseconds of each file of an order suite in its last run.
LONGEST_FIRST_TIMES='100 a_test.sh
800 b_test.sh
700 c_test.sh
600 d_test.sh
500 e_test.sh
400 f_test.sh
300 g_test.sh
200 h_test.sh
50 z.test.mjs'
NEW_FILE_TIMES='100 a_test.sh
800 b_test.sh
700 c_test.sh
600 d_test.sh
500 e_test.sh
400 f_test.sh
300 g_test.sh
50 z.test.mjs'
BROKEN_TIMES='100 a_test.sh
200 b_test.sh
300 c_test.sh
400 d_test.sh
500 e_test.sh
600 f_test.sh
700 g_test.sh
800 h_test.sh
50 z.test.mjs
oops'

# Each scenario runs tests/run on a small suite of its own. All the runs start
# before the first test.
function set_up_before_script() {
  SUITES=$(bashunit::temp_dir "suites")
  suite passing a_test.sh "$PASSING_TEST" c_test.sh "$LONG_NAME_TEST" b.test.mjs "$PASSING_CASE"
  suite bash_fails a_test.sh "$FAILING_TEST" b.test.mjs "$PASSING_CASE"
  suite node_fails a_test.sh "$PASSING_TEST" b.test.mjs "$FAILING_CASE" c.test.mjs "$PASSING_CASE"
  suite stuck a_test.sh "$STUCK_TEST" b.test.mjs "$STUCK_CASE"
  suite terminal a_test.sh "$TERMINAL_TEST" b.test.mjs "$PASSING_CASE"
  suite no_node a_test.sh "$PASSING_TEST"
  suite no_shell b.test.mjs "$PASSING_CASE"
  start_run no_shell
  suite passing_in_a_terminal a_test.sh "$PASSING_TEST" b.test.mjs "$PASSING_CASE"
  suite areas shell/first_test.sh "$PASSING_TEST" shell/second_test.sh "$PASSING_TEST" js/case.test.mjs "$PASSING_CASE" \
    js/more.test.mjs "$PASSING_CASE"
  start_run passing
  start_run areas
  start_run --in-a-terminal passing_in_a_terminal
  start_run terminal
  start_run no_node
  suite slow a_test.sh "$PASSING_TEST" b.test.mjs "$PASSING_CASE"
  start_run slow TESTS_BUDGET_MS=1
  start_run bash_fails
  start_run node_fails
  start_run stuck TESTS_TEST_TIMEOUT=1
  suite tmux a_test.sh "$TMUX_TEST" b.test.mjs "$PASSING_CASE"
  mkfifo "$SUITES/tmux/server_end"
  start_run tmux TESTS_TEST_TIMEOUT=1
  suite terminated a_test.sh "$STARTED_TMUX_TEST" b.test.mjs "$PASSING_CASE"
  mkfifo "$SUITES/terminated/server_end"
  start_run --interrupted TERM terminated
  suite stopped_with_ctrl_c a_test.sh "$STARTED_TMUX_TEST" b.test.mjs "$PASSING_CASE"
  mkfifo "$SUITES/stopped_with_ctrl_c/server_end"
  start_run --interrupted INT stopped_with_ctrl_c
  suite held a_test.sh "$HELD_TEST" b.test.mjs "$PASSING_CASE"
  suite beside a_test.sh "$PASSING_TEST" b.test.mjs "$PASSING_CASE"
  run_beside_a_held_run held keep beside TESTS_BUDGET_MS= &
  suite killed a_test.sh "$HELD_TEST" b.test.mjs "$PASSING_CASE"
  suite after_a_killed_run a_test.sh "$PASSING_TEST" b.test.mjs "$PASSING_CASE"
  run_beside_a_held_run killed kill after_a_killed_run &
  suite held_for_settings a_test.sh "$HELD_TEST" b.test.mjs "$PASSING_CASE"
  suite beside_with_settings a_test.sh "$PASSING_TEST" b.test.mjs "$PASSING_CASE"
  run_beside_a_held_run held_for_settings keep beside_with_settings TESTS_BUDGET_MS=5000 TESTS_TEST_TIMEOUT=7 &
  order_suite longest_first "$LONGEST_FIRST_TIMES"
  run_noting_starts longest_first &
  order_suite new_file "$NEW_FILE_TIMES"
  run_noting_starts new_file &
  order_suite broken_times "$BROKEN_TIMES"
  run_noting_starts broken_times &
  wait
}

# Ends each tmux server that a planted test started and a run left, by its
# socket, and removes the socket.
function tear_down_after_script() {
  local file pid socket folder
  for file in "$SUITES"/*/server; do
    read -r pid socket < "$file"
    [[ -S $socket ]] || continue
    timeout 5 tmux -S "$socket" kill-server 2> /dev/null || true
    rm -f "$socket"
  done
  folder=$(cat "$SUITES/killed/tmux_tmpdir" 2> /dev/null)
  if [[ $folder == /tmp/tests-run-tmux.* ]]; then rm -r "${folder%/*}"; fi
  return 0
}

function test_a_passing_suite_passes() {
  assert_same "0" "$(code_of passing)"
}

function test_counts_the_tests_of_each_runner() {
  assert_contains "bashunit: 2 passed, 0 failed" "$(output_of passing)"
  assert_contains "node: 1 passed, 0 failed" "$(output_of passing)"
}

function test_shows_a_line_for_each_passing_bashunit_test() {
  assert_matches "✓ a +Passes" "$(output_of passing)"
}

function test_a_node_line_shows_the_area_of_its_case() {
  assert_matches "✓ js/case +adds" "$(output_of areas)"
}

function test_pads_each_area_to_the_longest_one() {
  assert_contains "✓ js/case       adds" "$(output_of areas)"
}

function test_adds_the_node_counts_of_every_file() {
  assert_contains "node: 2 passed, 0 failed" "$(output_of areas)"
}

function test_shows_only_the_failing_part_of_each_node_report() {
  assert_not_contains "✔ adds" "$(output_of node_fails)"
}

function test_two_files_with_the_same_test_name_each_show_their_own_area() {
  assert_matches "✓ shell/first +Passes" "$(output_of areas)"
  assert_matches "✓ shell/second +Passes" "$(output_of areas)"
}

function test_shows_the_whole_name_of_a_long_test() {
  assert_matches "✓ c +Has a name that is longer than the 80 columns of a terminal that gives no size" \
    "$(output_of passing)"
}

function test_shows_the_progress_before_the_summary() {
  assert_matches "✓ a +Passes.*bashunit: 2 passed" "$(output_of passing | tr '\n' ' ')"
}

function test_colours_the_marks_in_a_terminal() {
  assert_contains $'\e[32m✓\e[0m ' "$(output_of passing_in_a_terminal)"
}

function test_dims_the_area_in_a_terminal() {
  assert_contains $'\e[2ma\e[0m  Passes' "$(output_of passing_in_a_terminal)"
}

function test_writes_plain_lines_when_the_output_is_not_a_terminal() {
  assert_not_contains $'\e' "$(output_of passing)"
}

function test_shows_a_line_for_each_passing_node_case() {
  assert_matches "✓ b +adds" "$(output_of passing)"
}

function test_gives_the_time_of_each_runner_and_of_the_whole_run() {
  assert_matches "bashunit: 2 passed, 0 failed, [0-9]+\.[0-9]{2} s" "$(output_of passing)"
  assert_matches "node: 1 passed, 0 failed, [0-9]+\.[0-9]{2} s" "$(output_of passing)"
  assert_matches "total: [0-9]+\.[0-9]{2} s" "$(output_of passing)"
}

function test_runs_each_bashunit_test_in_a_terminal_of_its_own() {
  local terminal
  terminal=$(cat "$SUITES/terminal/terminal")

  assert_matches "^ttys[0-9]+$" "$terminal"
  assert_not_same "$(ps -o tty= -p $$ | tr -d "[:space:]")" "$terminal"
}

function test_the_terminal_of_the_tests_gives_them_no_input() {
  assert_same "none" "$(cat "$SUITES/terminal/input")"
}

function test_fails_when_the_suite_has_no_bashunit_test_file() {
  assert_same "1" "$(code_of no_shell)"
  assert_contains "no bashunit test file in tests" "$(output_of no_shell)"
}

function test_fails_when_the_suite_has_no_node_test_file() {
  assert_same "1" "$(code_of no_node)"
  assert_contains "no node test file in tests" "$(output_of no_node)"
}

function test_a_run_over_its_budget_fails_and_says_so() {
  assert_same "1" "$(code_of slow)"
  assert_matches "over the budget: [0-9]+\.[0-9]{2} s is more than 0\.00 s" "$(output_of slow)"
}

function test_a_failing_bashunit_test_fails_the_run() {
  assert_same "1" "$(code_of bash_fails)"
}

function test_shows_a_line_for_a_failing_bashunit_test() {
  assert_matches "✗ a +Fails on purpose" "$(output_of bash_fails)"
}

function test_names_a_failing_bashunit_test_and_its_failure() {
  assert_contains "✗ tests/a_test.sh: Fails on purpose" "$(output_of bash_fails)"
  assert_contains "but got  'b'" "$(output_of bash_fails)"
}

function test_a_failing_node_case_fails_the_run() {
  assert_same "1" "$(code_of node_fails)"
}

function test_names_a_failing_node_case_and_its_failure() {
  assert_contains "✖ fails on purpose" "$(output_of node_fails)"
  assert_contains "'a' !== 'b'" "$(output_of node_fails)"
  assert_contains "test at tests/b.test.mjs" "$(output_of node_fails)"
}

function test_a_bashunit_test_over_the_limit_fails_with_its_name() {
  assert_contains "✗ tests/a_test.sh: Takes 5 seconds" "$(output_of stuck)"
  assert_contains "Test timed out after 1s" "$(output_of stuck)"
}

function test_a_node_case_over_the_limit_fails_with_its_name() {
  assert_contains "✖ waits a minute" "$(output_of stuck)"
  assert_contains "test timed out after 1000ms" "$(output_of stuck)"
}

function test_a_node_case_over_the_limit_does_not_hold_the_run_until_its_timer_ends() {
  local seconds
  seconds=$(sed -n 's/^node: .*, \([0-9]*\)\.[0-9]* s$/\1/p' "$SUITES/stuck/output")

  assert_less_than 30 "$seconds"
}

function test_counts_a_node_case_over_the_limit_as_failed() {
  assert_contains "node: 0 passed, 1 failed" "$(output_of stuck)"
}

function test_ends_the_tmux_server_of_a_test_over_the_limit() {
  assert_contains "Test timed out after 1s" "$(output_of tmux)"
  assert_same "ended" "$(cat "$SUITES/tmux/state")"
}

function test_term_ends_the_run() {
  assert_same "143" "$(code_of terminated)"
}

function test_ends_the_tmux_server_of_a_test_when_the_run_gets_term() {
  assert_same "ended" "$(cat "$SUITES/terminated/state")"
}

function test_ctrl_c_ends_the_run() {
  assert_same "130" "$(code_of stopped_with_ctrl_c)"
}

function test_ends_the_tmux_server_of_a_test_when_ctrl_c_stops_the_run() {
  assert_same "ended" "$(cat "$SUITES/stopped_with_ctrl_c/state")"
}

function test_ctrl_c_ends_the_test_files_of_the_run() {
  assert_same "ended" "$(cat "$SUITES/stopped_with_ctrl_c/test_state")"
}

function test_ctrl_c_leaves_no_work_folder() {
  assert_same "" "$(compgen -G "$SUITES/stopped_with_ctrl_c/tmp/tests-run.*")"
}

function test_a_run_beside_another_run_doubles_its_budget_and_its_limit() {
  assert_contains "2 runs at once: the budget is 20.00 s, and the limit for each test is 20 s" "$(output_of beside)"
}

function test_the_settings_of_a_run_beside_another_run_keep_their_values() {
  assert_contains "2 runs at once: the budget is 5.00 s, and the limit for each test is 7 s" "$(output_of beside_with_settings)"
}

function test_a_run_that_kill_ended_does_not_count_as_a_run_at_once() {
  assert_contains "total:" "$(output_of after_a_killed_run)"
  assert_not_contains "runs at once" "$(output_of after_a_killed_run)"
}

function test_starts_the_file_with_the_shortest_time_of_the_last_run_last() {
  assert_same "a" "$(tail -n 1 "$SUITES/longest_first/starts")"
}

function test_starts_a_file_with_no_time_of_the_last_run_first() {
  assert_same "a" "$(tail -n 1 "$SUITES/new_file/starts")"
}

function test_keeps_the_order_of_the_files_when_the_file_of_times_is_broken() {
  assert_same "h" "$(tail -n 1 "$SUITES/broken_times/starts")"
}

function test_a_run_with_no_file_of_times_shows_no_error() {
  assert_not_contains ".durations" "$(output_of passing)"
}

function test_saves_the_time_of_each_test_file_for_the_next_run() {
  assert_same "a_test.sh b.test.mjs c_test.sh" \
    "$(awk '$1 ~ /^[0-9]+$/ { print $2 }' "$SUITES/passing/tests/.durations" | sort | xargs)"
}

function test_a_run_with_a_failed_test_saves_its_times() {
  assert_file_exists "$SUITES/bash_fails/tests/.durations"
}

function test_a_run_that_term_stops_saves_no_times() {
  assert_file_not_exists "$SUITES/terminated/tests/.durations"
}

function test_leaves_no_folder_of_tmux_sockets() {
  local folder
  folder=$(cat "$SUITES/tmux/tmux_tmpdir")

  assert_matches "^/tmp/" "$folder"
  assert_directory_not_exists "${folder%/*}"
}

# Writes the suite $1. Each pair of arguments after it is a file name and its
# text.
suite() {
  local dir="$SUITES/$1/tests"
  shift
  mkdir -p "$dir"
  while (($# > 1)); do
    mkdir -p "$(dirname "$dir/$1")"
    printf '%s\n' "$2" > "$dir/$1"
    shift 2
  done
}

# Writes the order suite $1. It holds the bashunit files a_test.sh to h_test.sh
# and the node file z.test.mjs. Each bashunit file writes its letter to the
# FIFO started and waits on the FIFO go. $2 is the text of the file of times of
# the last run.
order_suite() {
  local name=$1 letter files=()
  for letter in a b c d e f g h; do
    files+=("${letter}_test.sh" "function test_${letter}_says_it_started_and_waits_for_go() {
  { echo ${letter} > started; read -r _; } < go
}")
  done
  suite "$name" "${files[@]}" z.test.mjs "$PASSING_CASE"
  if [[ -n $2 ]]; then printf '%s\n' "$2" > "$SUITES/$name/tests/.durations"; fi
}

# Runs tests/run on the order suite $1. It writes the letter of each bashunit
# file to the file starts as the file starts. The run starts 7 files at a time,
# so the eighth bashunit file waits for one to end. The first 7 lines come in
# any order, and the eighth names the file that starts last. When the run ends,
# it writes ended to started. So a run that starts fewer files does not hold
# this function.
run_noting_starts() {
  local line count=0 code=0
  (
    cd "$SUITES/$1" || exit
    mkfifo started go
    exec {started}<> started {go}<> go
    plant_env
    {
      timeout -s KILL "$HUNG_RUN_SECONDS" "$ROOT/tests/run" tests > output 2>&1 < /dev/null || code=$?
      echo "$code" > code
      echo ended >&"$started"
    } &
    while read -r -u "$started" line && [[ $line != ended ]]; do
      echo "$line" >> starts
      if ((++count == 7)); then printf '\n\n\n\n\n\n\n\n' >&"$go"; fi
    done
  )
}

# Runs tests/run on the suite $1 in the background, with the settings after
# it, such as TESTS_BUDGET_MS=1, and the environment of plant_env. With
# --in-a-terminal as the first argument, the output of tests/run goes to a
# terminal of its own. A run that lasts HUNG_RUN_SECONDS gets KILL, so a hung
# run cannot stop this file. With --interrupted and a signal as the first two
# arguments, the run gets that signal once its test says that it started. When
# the suite has the FIFO server_end, its planted test starts a tmux server that
# holds that FIFO. The file `state` of the suite then tells whether that server
# still runs after the run.
start_run() {
  run_suite "$@" &
}

run_suite() {
  local runner=(timeout -s KILL "$HUNG_RUN_SECONDS" "$ROOT/tests/run" tests) code=0 dir server_end
  if [[ $1 == --in-a-terminal ]]; then
    runner=(script -q /dev/null "${runner[@]}")
    shift
  elif [[ $1 == --interrupted ]]; then
    runner=(interrupt_run "$3" "$2" timeout --foreground -s KILL "$HUNG_RUN_SECONDS" "$ROOT/tests/run" tests)
    shift 2
  fi
  dir="$SUITES/$1"
  shift
  (
    cd "$dir" || exit
    plant_env "$@"
    if [[ -p server_end ]]; then
      exec {server_end}< <(timeout "$HUNG_RUN_SECONDS" cat server_end > /dev/null && echo ended)
    fi
    "${runner[@]}" > output 2>&1 < /dev/null || code=$?
    echo "$code" > code
    if [[ -p server_end ]]; then server_state "$server_end" > state; fi
  )
}

# Sets the environment of a run of tests/run in the folder of a suite. The run
# gets no variable of this bashunit run and no setting of the tests/run around
# it, as a run from a shell does. Its TMPDIR is the folder tmp of the suite, so
# it does not see the other runs. Its budget is the KILL limit, so the load of
# other suites does not fail a run that works. The settings $@ come last, so
# they can change both.
# Call it in a subshell.
plant_env() {
  local name setting
  for name in $(compgen -e); do
    [[ $name == *BASHUNIT* || $name == TESTS_* ]] && { unset "$name" 2> /dev/null || true; }
  done
  mkdir -p tmp
  export TMPDIR=$PWD/tmp TESTS_BUDGET_MS=$((HUNG_RUN_SECONDS * 1000))
  for setting in "$@"; do export "${setting?}"; done
}

# Runs tests/run on the suite $1. Its test writes to the FIFO started and then
# waits on the FIFO go. Once the test starts, KILL ends that run when $2 is
# kill. Then tests/run runs on the suite $3, with the settings after it, in the
# TMPDIR of the suite $1. At the end, this function writes to go.
run_beside_a_held_run() {
  local held=$SUITES/$1 action=$2 suite=$3 run line
  shift 3
  (
    cd "$held" || exit
    mkfifo started go
    exec {started}<> started {go}<> go
    plant_env TESTS_TEST_TIMEOUT="$HUNG_RUN_SECONDS"
    "$ROOT/tests/run" tests > output 2>&1 < /dev/null &
    run=$!
    read -r -t "$HUNG_RUN_SECONDS" -u "$started" line || true
    if [[ $action == kill ]]; then
      kill -KILL "$run"
      wait "$run" || true
    fi
    run_suite "$suite" TMPDIR="$held/tmp" "$@"
    echo >&"$go"
    wait
  )
}

# Runs the command $3... and sends the signal $2 to it when the planted test
# writes to the FIFO started. When the run ends first, the watcher sends no
# signal. Then it writes the state of the planted test to the file test_state,
# for the suite $1. The planted test waits on the FIFO go until that state
# exists, and then this function writes to go. It returns the exit status of
# the run.
#
# The command is timeout --foreground. It sends the signal to the run once, as
# Ctrl-C in a terminal does, and not to the group of the run. The signal goes
# once because tests/run guards its EXIT trap from a second TERM only.
#
# A background job ignores INT, and so does each test file that tests/run
# starts. A bash trap cannot change a signal that the shell ignored at its
# start. So genv sets the signal of the run back to its default.
interrupt_run() {
  local suite=$1 signal=$2 started go run watch line code=0
  shift 2
  mkfifo started go
  exec {started}<> started {go}<> go
  genv --default-signal="$signal" "$@" &
  run=$!
  {
    read -r -u "$started" line
    if [[ $line == started ]]; then kill -"$signal" "$run"; fi
  } &
  watch=$!
  wait "$run" || code=$?
  echo ended >&"$started"
  wait "$watch"
  planted_test_state "$suite" > test_state
  echo >&"$go"
  return "$code"
}

# Prints running or ended for the tmux server that the planted test of the
# suite in the current folder started. The server holds the FIFO server_end
# until it exits, and the fd $1 gives a line at the EOF of that FIFO. The
# command tmux kill-server returns before the server exits, so kill -0 right
# after the run can still find the server.
server_state() {
  local pid line
  read -r pid _ < server
  if [[ ! $pid =~ ^[0-9]+$ ]]; then
    echo "no server"
  elif read -r -t "$HUNG_RUN_SECONDS" -u "$1" line; then
    echo "ended"
  else
    echo "running"
  fi
}

# Prints running or ended for the planted test of the suite $1. A test that
# KILL ended stays a zombie until a parent reaps it. A zombie counts as ended.
planted_test_state() {
  local pid
  read -r pid < "$SUITES/$1/test_pid"
  if [[ $(ps -o stat= -p "$pid") == [^Z]* ]]; then
    echo "running"
  else
    echo "ended"
  fi
}

output_of() {
  cat "$SUITES/$1/output"
}

code_of() {
  cat "$SUITES/$1/code"
}
