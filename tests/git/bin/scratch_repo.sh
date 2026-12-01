#!/bin/bash

BIN="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)/git/bin"

# Builds a template repo called $1 once for the test file, then runs the
# steps in the rest of the arguments in it. A copy costs less than a new
# repo and the GitButler setup.
build_template() {
  TEMPLATES=${TEMPLATES:-$(bashunit::temp_dir "but-templates")}
  scratch_paths "$TEMPLATES/$1"
  shift
  new_scratch_repo
  "$@"
}

# Copies the template $1 to the scratch folder of this test.
use_template() {
  scratch_paths "$(bashunit::temp_dir "but-repo")"
  cp -R "$TEMPLATES/$1/." "$SCRATCH/"
  git -C "$REPO" remote set-url origin "$ORIGIN"
}

scratch_paths() {
  SCRATCH=$1
  REPO="$SCRATCH/repo"
  ORIGIN="$SCRATCH/origin.git"
}

# Makes a clone of a bare origin, with one commit on main. The clone and its
# HOME live in the scratch folder, so git and but read no config of the user.
new_scratch_repo() {
  mkdir -p "$SCRATCH/home"
  printf '[user]\nname = T\nemail = t@e\n[init]\ndefaultBranch = main\n' > "$SCRATCH/home/.gitconfig"
  git init -q --bare "$ORIGIN"
  git clone -q "$ORIGIN" "$REPO" 2> /dev/null
  in_repo git commit -q --allow-empty -m init
  in_repo git push -q origin main
}

# Runs a command in the clone, with the scratch HOME.
in_repo() {
  (cd "$REPO" && HOME="$SCRATCH/home" GIT_CONFIG_GLOBAL="$SCRATCH/home/.gitconfig" GIT_CONFIG_NOSYSTEM=1 "$@" < /dev/null)
}

# Commits a new file $2 on the lane $1. The first lane makes the clone a
# GitButler repo, with origin/main as the target.
add_lane() {
  echo "$2" > "$REPO/$2"
  in_repo but commit -b "$1" -m "add $2" "$2" > /dev/null 2>&1
}

# Makes trunk at main the target, as the first run of but-sync does.
use_trunk() {
  in_repo git branch trunk main
  in_repo but config target trunk > /dev/null 2>&1
}

# Pushes a commit to origin from a second clone, as another machine does.
push_from_elsewhere() {
  local other="$SCRATCH/elsewhere"
  [[ -d $other ]] || git clone -q "$ORIGIN" "$other" 2> /dev/null
  HOME="$SCRATCH/home" GIT_CONFIG_GLOBAL="$SCRATCH/home/.gitconfig" \
    git -C "$other" commit -q --allow-empty -m "$1" < /dev/null
  git -C "$other" push -q origin main < /dev/null
}

# Lands the lane $1 into trunk and main, as but-land does, with no push.
land_by_hand() {
  in_repo but merge "$1" > /dev/null 2>&1
  in_repo git fetch -q . trunk:main
}

origin_sha() {
  git --git-dir="$ORIGIN" rev-parse main
}

has_branch() {
  in_repo git show-ref --quiet --verify "refs/heads/$1" && echo "$1" || echo "no $1"
}

target() {
  in_repo but config target --json 2> /dev/null | jq -r .branch
}

sha() {
  in_repo git rev-parse "$1"
}
