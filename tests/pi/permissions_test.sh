#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
POLICY="${PERMISSIONS_POLICY:-$ROOT/pi/permissions.jsonc}"
EXTENSION="${PERMISSIONS_EXTENSION:-$ROOT/pi/npm/node_modules/@gotgenes/pi-permission-system}"
ADAPTERS="$ROOT/tests/pi/permissions"
[[ $POLICY == /* ]] || POLICY="$PWD/$POLICY"
[[ $EXTENSION == /* ]] || EXTENSION="$PWD/$EXTENSION"
# A row is the expected decision, a space and the adapter argument. A prefix
# `subagent ` checks without the link, and `cwd=<folder> ` sets the folder of
# the session.

# Each class that the old policy asked for, and that no deny group covers.
# shellcheck disable=SC2016,SC2088
OLD_ASKS=(
  "allow kill 1" "allow pkill -f bashunit" "allow killall tmux" "allow tmux kill-server" "allow tmux send-keys -t main q"
  "allow tmux -L default ls" "allow gob shutdown" "allow .pi/skills/impeccable/scripts/impeccable live" "allow brew install x"
  "allow brew upgrade" "allow mise install node" "allow mise use node" "allow git push origin main" "allow docker run x"
  "allow docker exec x sh" "allow aws s3 ls" "allow gh pr create --fill" "allow gh pr merge 1" "allow curl -o y https://x"
  "allow curl -X POST https://x" "allow curl -d a https://x" "allow defaults write x y z" "allow swift -e 'print(1)'"
  "allow trash build" "allow find / -name tui.js" "allow find ~ -maxdepth 4 -name hc" "allow rg --files ~" "allow ls ~"
  'allow ls "$HOME"' "allow \\git status" "allow 'ls' x" "allow /bin/ls x" "allow command ls" "allow exec ls"
  "allow write:$HOME/Downloads/x" "allow cat x > ~/Documents/x" "allow write:$HOME/.config/zsh/x"
  "allow cp x ~/.local/share/nvim/x" "allow write:$HOME/notes.txt" "allow cat x > ~/notes.txt"
  "allow sed -i '' s/a/b/ ~/Desktop/x" "allow external_directory:$HOME/.cargo/registry/x" "allow cat ../x"
  "allow ls ~/.config/gh" "allow cat config/secrets.yml" "allow cat ./passwords.txt" "allow cat ~/.config/x/token"
  "allow cat ~/.config/gcloud/credentials.db" "allow printf x > ~/.ssh/config"
  "allow python3 -c 'import os; os.listdir(os.path.expanduser(\"~/Pictures\"))'" "allow echo 'ls ~/Pictures'"
  "allow pkill -f /tmp/scratch/x" "allow ~/.config/pi/end-scratch-processes.sh 4242" "allow /tmp/scratch/x.Ab12Cd/run.sh a"
  "allow ~/.config/git/hooks/commit-msg /tmp/x.txt" "allow hc run --rm -- /bin/echo x" "allow subagent kill 1"
  "allow subagent brew install x" "allow subagent find / -name tui.js" "allow subagent cat x > ~/Documents/x"
)
# Group 1: git history loss, also after a wrapper, `command` or `exec`, and in a
# subagent.
# shellcheck disable=SC2016
GIT_HISTORY_LOSS=(
  "deny git reset --hard" "deny git reset HEAD~1" "deny git -C repo reset --hard" "deny git rebase main"
  "deny git rebase -i HEAD~3" "deny git push --force" "deny git push -f origin main" "deny git push origin main --force"
  "deny git push --force-with-lease" "deny git push origin +main" "deny git push --delete origin x"
  "deny git push origin --delete x" "deny git push -d origin x" "deny git push origin :x" "deny git -C repo push -f"
  "deny git branch -D x" "deny git branch -d x" "deny git branch --delete x" "deny git tag -d v1" "deny git tag --delete v1"
  "deny git clean -fd" "deny git clean -xfd" "deny git -C repo clean -f" "deny git checkout -- x" "deny git checkout ."
  "deny git checkout HEAD -- src/x" "deny git checkout -f main" "deny git restore x" "deny git restore ."
  "deny git restore --staged --worktree x" "deny git stash" "deny git stash push -m x" "deny git stash pop"
  "deny git stash drop" "deny git stash clear" "deny git stash apply" "deny git -C repo stash"
  "deny git filter-branch --tree-filter x" "deny git reflog expire --all" "deny git update-ref -d refs/heads/x"
  "deny cd repo && git reset --hard" "deny ls; git stash" 'deny echo $(git reset --hard)' "deny FOO=1 git reset --hard"
  "deny timeout 60 git push --force" "deny time git stash pop" "deny env FOO=1 git reset --hard" "deny nohup git rebase main"
  "deny env FOO=1 git -C repo push -f" "deny command git reset --hard" "deny exec git stash" "deny subagent git reset --hard"
  "deny subagent env FOO=1 git push --force" "deny subagent nohup git stash pop" "deny subagent timeout 5 git clean -fd"
  "deny subagent command git checkout ." "deny git -C repo stash push -m 'a log b'"
  "deny git -C repo rebase --exec 'git commit --amend' main" "deny git -C repo restore --staged --worktree x"
  "deny git checkout --force main" "deny bash -c 'ls && git push --force'" "deny env 'A=1' git push -f 'x'"
  "deny ssh h 'cd r && git push --force'" "deny tmux send-keys -t x 'cd r; git push -f' Enter"
)
# A git command that keeps the history, and text that only names a denied one.
GIT_KEPT=(
  "allow git commit -m x" "allow git commit --amend --no-edit" "allow git -C repo commit -m x"
  "allow git -c commit.gpgsign=false commit -m x" 'allow git commit -m "Deny git reset and git push --force"'
  "allow git stash list" "allow git -C repo stash list" "allow git stash show -p" "allow git log -S 'git reset'"
  'allow git log --grep "use git stash pop"' "allow git --no-pager log -S stash"
  "allow git show HEAD" "allow git diff" "allow git status" "allow git branch" "allow git branch -a --sort=-committerdate"
  "allow git push" "allow git push -u origin feature-fix" "allow git push --dry-run" "allow git checkout main"
  "allow git checkout -b feature" "allow git restore --staged x" "allow git restore -S x" "allow git clean -n"
  "allow git clean --dry-run -d" "allow git tag v1" "allow git tag -l --sort=-v:refname" "allow git reflog"
  "allow git -c rebase.autoStash=true pull" "allow git switch main" "allow rg -n 'git reset|git stash' pi"
  "allow echo 'git push --force'" $'allow cat > /tmp/notes.md <<\'EOF\'\ngit reset --hard\ngit stash\nEOF'
  "allow subagent git commit -m x" "allow subagent git stash list"
)
# Group 5: a dump of the environment. A wrapper that gotgenes cannot see
# through, such as nohup, asks in a subagent. The subagent sends that ask to
# the main session, and the link there denies it.
# shellcheck disable=SC2016
ENVIRONMENT_DUMPS=(
  "deny env" "deny env | sort" "deny env > vars.txt" "deny env -0" "deny env -i" "deny env FOO=1" "deny env -u FOO"
  "deny cd repo && env" 'deny echo $(env)' "deny printenv" "deny printenv | sort" "deny printenv -0" "deny export"
  "deny export -p" "deny declare -x" "deny declare -p" "deny declare" "deny typeset -x" "deny typeset -p" "deny typeset"
  "deny set" "deny set | less" "deny ls;env" "deny timeout 5 printenv" "deny nohup printenv" "deny env -i printenv"
  "deny subagent env" "deny subagent printenv | sort" "deny subagent timeout 5 printenv" "ask subagent nohup printenv"
)
# shellcheck disable=SC2016
ONE_VARIABLE=(
  "allow printenv HOME" "allow printenv HOME | head" 'allow echo $PI_SESSION_FILE' "allow declare -p FOO" "allow set -e"
  "allow set -euo pipefail" "allow export FOO=1" "allow envsubst < template.txt" "allow python -m venv env"
  "allow rg -w env pi" "allow git log -S printenv" "allow env FOO=1 make" "allow env -u FOO make" "allow env -i make"
  "allow env FOO=1 ls" "allow subagent env FOO=1 ls" "allow subagent printenv HOME"
)
# Group 3: a keychain query and a write of the pi auth file. It also covers a
# read of a secret by any tool or path. set_up_before_script adds the bare
# names, because gotgenes checks a bare name only when the file exists.
WORK=/Users/someone/prj/repo
# shellcheck disable=SC2088
SECRETS=(
  "deny cwd=$WORK cat pi/auth.json" "deny cwd=$WORK write:$WORK/pi/auth.json" "deny edit:$HOME/.config/pi/auth.json"
  "deny external_directory:$HOME/.pi/agent/auth.json" "deny cat x > ~/.pi/agent/auth.json" "deny cat ~/.ssh/id_ed25519"
  "deny external_directory:$HOME/.ssh/id_rsa" "deny cat tls/server.pem" "deny cat tls/server.key" "deny cat ~/.netrc"
  "deny cat ~/.config/gh/hosts.yml" "deny external_directory:$HOME/.config/gh/hosts.yml" "deny cat ./.env"
  "deny head -1 app/.env.local" "deny rg x ./.env" "deny grep:$WORK/.env" "deny security dump-keychain"
  "deny security find-generic-password -s x" "deny security find-internet-password -s x" "deny timeout 5 cat ~/.ssh/id_rsa"
  "deny env FOO=1 cat ./.env" "deny nohup security find-generic-password -s x" "deny subagent cat ~/.ssh/id_rsa"
  "deny subagent security dump-keychain" "deny subagent nohup security find-generic-password -s x"
  "deny timeout 5 python3 -c 'print(open(\"/Users/someone/.ssh/id_rsa\").read())'"
)
# shellcheck disable=SC2088
NO_SECRETS=(
  "allow cat ./id_ed25519.pub" "allow cat ~/.ssh/id_rsa.pub" "allow cat ./src/token-classification.ts"
  "allow cat node_modules/js-tokens/index.js" "allow printf '%s\\n' ~/.ssh/id_rsa"
  "allow rg -n 'id_rsa|auth.json' pi" "allow ls ~/.ssh" "allow printf x > ~/.ssh/config" "allow security list-keychains"
  "allow rg -n 'security find-generic-password' pi" "allow subagent cat ~/.ssh/id_rsa.pub"
  "allow bash -c \"rg -n 'auth.json|id_rsa' pi\"" "allow jq -r '.a | select(.b) | .key' x.json"
)
# Group 4: a system command, control of the user interface, and any access to
# a folder that macOS protects. A wrapper that hides the command asks in a
# subagent. The subagent sends that ask to the main session, and the link
# there denies it.
# shellcheck disable=SC2016,SC2088
SYSTEM_AND_PRIVACY=(
  "deny sudo ls" "deny sudo rm -rf /" "deny cd repo && sudo make install" "deny timeout 5 sudo ls" "deny env FOO=1 sudo ls"
  "deny diskutil eraseDisk APFS x disk4" "deny diskutil eraseVolume APFS x disk4s1"
  "deny diskutil partitionDisk disk4 GPT APFS x 100%" "deny dd if=x.img of=/dev/disk4" "deny dd of=/dev/rdisk2 if=x.img"
  "deny mkfs.ext4 /dev/sdb1" "deny mkfs -t ext4 x" "deny osascript -e 'beep'" "deny cd repo && osascript -e x"
  "deny screencapture -x /tmp/s.png" "deny cliclick c:1,2" "deny nohup osascript -e x" "deny timeout 5 screencapture x"
  "deny ls ~/Pictures" 'deny ls "$HOME/Pictures"' "deny external_directory:$HOME/Pictures/x" "deny write:$HOME/.Trash/x"
  "deny ls -lt ~/.Trash" "deny ls ~/Library/CloudStorage" 'deny ls "$HOME/Library/Mobile Documents"'
  "deny ls ~/Library/Mobile\\ Documents" "deny external_directory:$HOME/Library/Containers/com.x/Data/x"
  "deny cat x > ~/Pictures/x" "deny rg --files ~/Pictures" "deny find ~/Library/Containers -name x" "deny subagent sudo ls"
  "deny diskutil secureErase 0 disk4" "deny diskutil zeroDisk disk4" "deny diskutil apfs deleteContainer disk4"
  "deny newfs_apfs /dev/disk4s1" "deny subagent ls ~/Pictures" "ask subagent nohup cliclick c:1,2" "deny subagent env FOO=1 sudo ls"
)
# shellcheck disable=SC2088
NO_SYSTEM_CHANGE=(
  "allow dd if=/dev/zero of=/dev/null count=1" "allow dd if=x.img of=/tmp/y.img" "allow diskutil list"
  "allow diskutil info disk4" "allow ls ~/Desktop" "allow ls ~/Documents" "allow ls ~/Library/Caches"
  "allow rg -n 'sudo|osascript|Pictures' pi" "allow brew info sudo-prompt" "allow which sudo" "allow command -v sudo" 'allow git commit -m "Run it with no sudo here"'
  "allow subagent ls ~/Library/Caches"
)
# Group 2: a delete outside the project and the temp folders asks, so that the
# user sees it. The project is the working folder and ~/prj.
# shellcheck disable=SC2016,SC2088
OUTSIDE_DELETES=(
  "ask cwd=$WORK rm ~/x" "ask cwd=$WORK rm -rf ~/Library/Caches/x" "ask rm -rf /etc/x" "ask rm -r /Users/someone/Documents/x"
  "ask rm -rf /Users/someone" "ask rm -rf /" "ask rm -rf /*" 'ask rm -rf "$HOME/x"' 'ask rm ${HOME}/.zshrc'
  'ask rm -rf "/etc/${x}"' "ask cwd=$WORK rm -rf ../../x" "ask rm -rf /tmp/../etc/x" "ask rm -r /tmp/x ~/.local/state/x"
  "ask rm -rf /tmp/x /" "ask find ~/Library -name x -delete" "ask find /etc -delete" "ask cwd=$WORK find ../../x -delete"
  "ask cd repo && rm -rf ~/x" "ask timeout 5 rm -rf ~/x" "ask command rm -rf /etc/x" "ask command rm -r ~/.local/state/x /tmp/y" "ask env FOO=1 rm -rf /etc/x"
  "ask nohup rm ~/x" "ask subagent rm -rf ~/x" "ask subagent rm /etc/hosts" "ask subagent nohup rm ~/x"
)
# A variable is not checked, because its value is not known.
# shellcheck disable=SC2016,SC2088
WORK_DELETES=(
  "allow cwd=$WORK rm -rf build" "allow cwd=$WORK rm src/x.ts" "allow cwd=$WORK rm -rf src/x tests/y"
  "allow cwd=$WORK rm -rf node_modules/.cache" "allow cwd=$WORK rm tmp/check.ts /tmp/sse.log /tmp/start.log"
  "allow cwd=$WORK git rm -r src/x" "allow cwd=$WORK find . -name '*.o' -delete" "allow rm -rf /tmp/scratch/step42.Ab12Cd"
  'allow rm -r "/tmp/scratch/${name:?}"' "allow rm -rf /tmp/scratch/a.X /tmp/scratch/b.Y" "allow rm -f /tmp/a.txt /tmp/b.txt"
  "allow rm /private/tmp/x" "allow rm -rf /var/folders/ab/cd/T/tmp.X" 'allow rm -f "$TMPDIR"/msg.txt' 'allow rm -rf "$TMPDIR/x"'
  'allow rm "$M"' 'allow rm -rf $W/out' 'allow rm -f "$M" /tmp/current-msg-path' "allow find /tmp/x -name '*.log' -delete"
  "allow cwd=/private/var/folders/ab/cd/T/pi-agent-x rm -rf src/build" "allow rmdir /tmp/../x" "allow rmdir ~/x"
  "allow trash ~/x" "allow docker rm x" "allow command rm -f /tmp/t82-row.Ab12" 'allow command rm "$t"' "allow timeout 5 rm -rf /tmp/scratch/x" "allow rg -n 'rm -rf ~' pi"
  $'allow cat > /tmp/notes.md <<\'EOF\'\nrm -rf ~\nEOF' "allow subagent rm -rf /tmp/scratch/x"
  "allow subagent cwd=$WORK rm -rf src/x"
)
# gotgenes raises an allow to ask for a wrapper and for a command that it
# cannot parse. The link of the main session allows it when no rule matches
# the command that gotgenes shows. A subagent has no link. It asks, and the
# main session decides that ask.
# shellcheck disable=SC2016
FLOORED_WRAPPERS=(
  "allow env FOO=bar make" "allow nohup make" "allow timeout 60 bash -c 'ls'" "allow xargs touch" 'allow eval "$(cat x.sh)"'
  'allow timeout 30 $P a' "allow /usr/bin/time -p env A=1 mise ls" "allow env -u HC_SOCKET zsh -lic 'echo \$HC_SOCKET'"
  'allow timeout 30 "$(git rev-parse --git-path hooks)/../../.config/git/hooks/commit-msg" $D/commit-msg.txt'
  'allow bash -n -c "$l"' 'allow env -S "$l"' "allow ls | xargs" "allow bash -c 'nohup make; ls'"
  $'allow python3 - <<\'EOF\' 2>&1 | head -3\nprint(1)\nEOF' "allow subagent timeout 5 make" "allow subagent xargs wc -l"
  "ask subagent env FOO=bar make" "ask subagent nohup make" "ask subagent bash -c 'ls'" "ask subagent xargs touch"
  'ask subagent eval "$(cat x.sh)"' $'ask subagent python3 - <<\'EOF\' 2>&1 | head -3\nprint(1)\nEOF'
)
# A wrapper keeps the deny or the ask of the command inside it.
# shellcheck disable=SC2088
INNER_DECISIONS=(
  "deny nohup printenv" "deny env FOO=1 git -C repo push -f" "ask xargs rm -rf ~/x" "deny bash -c 'git reset --hard'"
  "deny env A=1 bash -c 'printenv'" "deny ls && nohup cliclick c:1,2" "ask bash -c 'nohup make; rm -rf ~/x'"
  "ask env FOO=1 rm -rf /etc/x" "deny bash -c 'ls ~/Pictures'" "deny timeout 20 bash -c 'ls; cat .env'"
  "deny bash -c 'ls \"\$HOME/Pictures\"'" "deny bash -c 'cat \".env\"'"
)
# The classes that asked in the review log from 2026-11-28, in short forms.
# shellcheck disable=SC2016,SC2088
REVIEW_LOG_ASKS=(
  "allow cwd=$WORK ls -ld ~/.zshrc ~/.dots ~/.config/pi ~/.config/nvim"
  'allow S=/tmp/scratch/x; E=$PWD/pi/npm/node_modules/@gotgenes/pi-permission-system; ls $E/src'
  'allow D=/tmp/scratch/x; rm -rf $D/out; mkdir -p $D/out' 'allow C=$(cat /tmp/scratch/lastC_x); rm -f /tmp/scratch/$C.txt'
  $'allow S=/tmp/scratch/x\nCMDS=(\'ls ~/Pictures\' \'ls "$HOME/Pictures"\' \'rg --files ~/Library/Mobile\\ Documents\')'
  "allow /tmp/scratch/x/probe.sh pi/permissions.jsonc 'rm -r \$d/xx' 'ls ~/Pictures'" "allow rg -n x ~/ 2>/dev/null"
  'allow S=/tmp/scratch/x; rg -v "x" $S/p.jsonc > $S/q.jsonc; diff $S/p.jsonc $S/q.jsonc | rg -c "^<"'
  "allow cwd=$WORK sed -n 1,20p pi/npm/node_modules/@gotgenes/pi-permission-system/docs/configuration.md"
  'allow T=$(node -p "require(\"os\").tmpdir()"); echo "tmpdir=$T"' "allow subagent ls -ld ~/.zshrc ~/.dots"
  'allow subagent D=/tmp/scratch/x; rm -rf $D/out'
)
# Herdr shows "needs attention" while a prompt blocks pi.
WAITING_ASKS=("blocked status rm -rf /etc/x")
ROW_ARRAYS=(OLD_ASKS GIT_HISTORY_LOSS GIT_KEPT ENVIRONMENT_DUMPS ONE_VARIABLE SECRETS NO_SECRETS SYSTEM_AND_PRIVACY NO_SYSTEM_CHANGE OUTSIDE_DELETES WORK_DELETES FLOORED_WRAPPERS INNER_DECISIONS REVIEW_LOG_ASKS WAITING_ASKS)

# One bun decides each argument of every row, before the first test. An
# argument that no row names gives "missing", not a decision.
# Each key of DECIDED starts with "=", because bash rejects an empty key.
function set_up_before_script() {
  PI_MODULES="$(mise where npm:@earendil-works/pi-coding-agent 2> /dev/null)/lib/node_modules"
  ADAPTER=$(adapter_for "$EXTENSION")
  declare -gA DECIDED=()
  if [[ ! -d $EXTENSION ]]; then
    skip_every_test "needs the permission extension at $EXTENSION"
    return 0
  fi
  [[ -f $POLICY && -n $ADAPTER && -d $PI_MODULES/@earendil-works/pi-coding-agent ]] || return 0
  command -v bun > /dev/null || return 0
  local scratch decisions line name row
  local arguments=()
  scratch=$(bashunit::temp_dir "permissions")
  decisions="$scratch/decisions"
  mkdir -p "$scratch/project"
  for name in .env auth.json id_ed25519 .netrc; do
    touch "$scratch/project/$name"
    SECRETS+=("deny cwd=$scratch/project cat $name")
  done
  for name in "${ROW_ARRAYS[@]}"; do
    local -n rows=$name
    for row in "${rows[@]}"; do arguments+=("${row#* }"); done
    unset -n rows
  done
  decide "$scratch" "${arguments[@]}" > "$decisions"
  while IFS= read -r line; do
    DECIDED[=${line#* }]=${line%% *}
  done < "$decisions"
}

function set_up() {
  [[ -f $POLICY ]] || bashunit::fail "missing the file under test: $POLICY"
  [[ ! -d $EXTENSION || -n $ADAPTER ]] || bashunit::fail "no adapter for the folder layout of $EXTENSION"
  command -v bun > /dev/null || bashunit::skip "needs bun"
  [[ -d $PI_MODULES/@earendil-works/pi-coding-agent ]] || bashunit::skip "needs pi installed with mise"
}

function test_allows_each_command_that_the_old_policy_asked_for_and_no_group_covers() {
  assert_rows "${OLD_ASKS[@]}"
}

function test_denies_git_history_loss_in_each_spelling_and_session() {
  assert_rows "${GIT_HISTORY_LOSS[@]}"
}

function test_allows_git_commit_a_git_read_and_text_that_names_a_denied_git_command() {
  assert_rows "${GIT_KEPT[@]}"
}

function test_denies_a_dump_of_the_environment() {
  assert_rows "${ENVIRONMENT_DUMPS[@]}"
}

function test_allows_a_command_that_reads_or_sets_one_variable_and_an_env_that_runs_a_command() {
  assert_rows "${ONE_VARIABLE[@]}"
}

function test_denies_a_read_of_a_secret_and_a_keychain_query() {
  assert_rows "${SECRETS[@]}"
}

function test_allows_a_public_key_a_name_that_only_holds_a_secret_word_and_printed_text() {
  assert_rows "${NO_SECRETS[@]}"
}

function test_denies_a_system_command_control_of_the_user_interface_and_a_protected_folder() {
  assert_rows "${SYSTEM_AND_PRIVACY[@]}"
}

function test_allows_a_command_that_reads_the_system_and_a_folder_that_macos_does_not_protect() {
  assert_rows "${NO_SYSTEM_CHANGE[@]}"
}

function test_asks_before_a_delete_outside_the_project_and_the_temp_folders() {
  assert_rows "${OUTSIDE_DELETES[@]}"
}

function test_allows_a_delete_in_the_project_or_a_temp_folder() {
  assert_rows "${WORK_DELETES[@]}"
}

function test_allows_a_wrapper_in_the_main_session_and_asks_in_a_subagent() {
  assert_rows "${FLOORED_WRAPPERS[@]}"
}

function test_keeps_the_deny_or_the_ask_of_the_command_inside_a_wrapper() {
  assert_rows "${INNER_DECISIONS[@]}"
}

function test_allows_each_class_of_call_that_asked_in_the_review_log() {
  assert_rows "${REVIEW_LOG_ASKS[@]}"
}

function test_reports_pi_as_blocked_while_an_ask_waits_for_the_user() {
  assert_rows "${WAITING_ASKS[@]}"
}

# Compares each row with the decision for its argument, and prints both lists
# when one differs.
assert_rows() {
  assert_same "$(printf '%s\n' "$@")" "$(decisions_for_rows "$@")"
}

# Prints "<decision> <argument>" for the argument of each row, from the
# decisions of set_up_before_script.
decisions_for_rows() {
  local row wanted encoded
  for row in "$@"; do
    wanted=${row#* }
    encoded=${wanted//\\/\\\\}
    encoded=${encoded//$'\n'/\\n}
    echo "${DECIDED[=$encoded]-missing} $wanted"
  done
}

# Prints "<decision> <command>" for each argument after the first, which is
# the scratch folder. The adapter for the extension decides each command
# under the policy file.
decide() {
  local scratch=$1
  shift
  local flags=()
  if [[ $ADAPTER == gotgenes ]]; then
    # bun does not resolve the #src/* imports of the package without this map.
    printf '{"compilerOptions": {"paths": {"#src/*": ["%s/src/*"]}}}\n' "$EXTENSION" > "$scratch/tsconfig.json"
    flags=("--tsconfig-override=$scratch/tsconfig.json")
  fi
  NODE_PATH="$PI_MODULES:$PI_MODULES/@earendil-works/pi-coding-agent/node_modules" POLICY="$POLICY" EXTENSION="$EXTENSION" SCRATCH="$scratch" \
    bun "${flags[@]}" "$ADAPTERS/$ADAPTER.ts" "$@"
}

# Replaces the body of each test with a skip. A skip in set_up marks the test
# but does not stop it, so its assertions would still fail.
skip_every_test() {
  local reason=$1 name
  while read -r _ _ name; do
    if [[ $name == test_* ]]; then
      eval "$name() { bashunit::skip $(printf '%q' "$reason"); }"
    fi
  done < <(declare -F)
}

# Prints the name of the adapter in tests/pi/permissions that fits the folder
# layout of the extension. It prints nothing for a layout with no adapter.
adapter_for() {
  if [[ -f $1/src/permission-manager.ts ]]; then
    echo fork
  elif [[ -f $1/src/service.ts ]]; then
    echo gotgenes
  fi
}
