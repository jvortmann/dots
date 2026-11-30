#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
POLICY="${PERMISSIONS_POLICY:-$ROOT/pi/permissions.jsonc}"
EXTENSION="${PERMISSIONS_EXTENSION:-$ROOT/pi/npm/node_modules/@gotgenes/pi-permission-system}"
ADAPTERS="$ROOT/tests/pi/permissions"
[[ $POLICY == /* ]] || POLICY="$PWD/$POLICY"
[[ $EXTENSION == /* ]] || EXTENSION="$PWD/$EXTENSION"
STASH_IN_A_BATCH='timeout 120 bashunit tests/x_test.sh </dev/null 2>&1 | tail -4; git stash list >/dev/null 2>&1; true'
SCRATCH_CLEANUP="rm -r /tmp/scratch/step65.ipUuuL; rm /tmp/scratch/dev-before-65.md; printf '%s\\n' 'git commit -F /tmp/retro-msg-65.txt -- pi/agents/dev.md' > /tmp/retro-commits.txt; pbcopy < /tmp/retro-commits.txt; echo ok"
SCRATCH_CLEANUPS=(
  "$SCRATCH_CLEANUP" "rm -rf /tmp/scratch/step42.Ab12Cd; rm /tmp/scratch/notes.md; ls /tmp; echo ok"
)
CLEANUP_START="rm -r /tmp/scratch/step42.Ab12Cd; rm /tmp/scratch/notes.md"
SEVERAL_TARGET_CLEANUP="rm -r /tmp/scratch/changelog.pJhk7X /tmp/scratch/pi161-probe.axDgr4 && rm /tmp/commit-16-bump-3.3.0.txt /tmp/commit-16-changelog-3.3.0.txt /tmp/commit-20-changelog-headings.txt /tmp/commit-21-fallback-host.txt && echo cleaned"
SYSTEM_DELETES=(
  "rm -Rf /System" "rm -r /Library/Caches" "rm -r /Applications/Foo.app" "rm -r /usr/local/lib"
  "rm -r /bin" "rm -r /sbin" "rm -r /etc" "rm -r /private/etc/ssh" "rm -r /Users" "rm -r /opt"
  "rm -r /var" "rm -r /private" "rm -r /private/var" "cd repo && rm -fr /usr/bin"
)
LIBRARY_DELETES=(
  "rm -r ~/Library/Caches/x" "rm -Rf ~/Library" 'rm -r "$HOME/Library/Logs"' 'rm -r $HOME/Library'
  "rm -r /Users/someone/Library/Caches" "cd repo && rm -fr ~/Library/Mail"
)
TEMP_DELETES=(
  "rm -rf /tmp/out" "rm -r /private/tmp/out" "rm -Rf /var/folders/ab/cd/T/tmp.X"
  "rm -fr /private/var/folders/ab/cd/T/out" "rm -fR /tmp/out" "rm -R /tmp/out"
)
OTHER_TEMP_DELETES=()
for folder in /tmp /private/tmp /var/folders/ab/cd/T /private/var/folders/ab/cd/T; do
  OTHER_TEMP_DELETES+=("rmdir $folder/x" "trash $folder/x" "find $folder/x -delete")
done
FILE_DELETES=(
  "rm -f /tmp/msg.txt" 'rm "$M"' 'rm -f "$dir/report.txt"' "rm -f /tmp/a.txt /tmp/b.txt" "rm -f a.txt b.txt"
  "find /tmp/x -type f -name '*.log'" 'rm -f "/tmp/$f.txt"' 'rm -f /tmp/$f.txt; ls' "rm -- /tmp/scratch/a.X -foo"
)
CLIMBING_DELETES=(
  "rm -rf /tmp/../Users/someone/prj" "rm -R /var/folders/ab/cd/T/../../x"
  "trash /private/tmp/../x" "find /tmp/../x -delete" "rm -rf /tmp/{x,../y}"
  'rm -r "/tmp/scratch/../x"' 'rm -r /tmp/scratch/${d:?}/..' 'rm -r "/tmp/scratch/${d:?}/../x"; ls'
  "rm -r /tmp/scratch/../x; rm /tmp/scratch/notes.md; echo ok"
)
UI_CONTROL=(
  "osascript -e 'tell application \"Herdr\" to quit'" "cd repo && osascript -e 'beep'"
  $'cat > /tmp/press.swift <<\'EOF\'\nlet e = CGEvent(keyboardEventSource: nil, virtualKey: 120, keyDown: true)\nEOF\ntimeout 60 swift /tmp/press.swift 4664 120'
  "swift -e 'event.postToPid(4664)'" "swift -e 'AXUIElementCreateApplication(4664)'"
  "cliclick c:100,200" "cd repo && cliclick kp:return" "screencapture -x /tmp/s.png" "cd repo && screencapture /tmp/s.png"
)
SCRIPT_RUNS=("bash x.sh" "sh -s < x.sh" "python3 -c 'print(1)'" "node -e 'console.log(1)'")
SWIFT_RUNS=("swift /tmp/scratch/x/press.swift" "swift -e 'print(1)'" "cd repo && swift run")
UI_CONTROL_HEREDOCS=(
  $'cat > /tmp/keys.applescript <<\'EOF\'\ntell application "System Events" to keystroke "a"\nEOF'
  $'cat > /tmp/press.swift <<\'EOF\'\nlet e = CGEvent(keyboardEventSource: nil, virtualKey: 120, keyDown: true)\nEOF'
)
WIDE_SEARCHES=(
  "rg --files -g 'herdr.d.ts' ~ 2>/dev/null | head -3" "find ~ -maxdepth 4 -name hc -type f"
  "find / -path /proc -prune -o -name tui.js -print" "cd repo && find / -name tui.js"
  "ls ~" "find ~/ -name hc" "ls ~/" 'find $HOME -name hc' 'ls $HOME' 'find "$HOME" -name hc' 'ls "$HOME"'
  "rg --files ~" "rg ~ --files" "rg -uu ~ --files -g x" "rg x /" "grep -r x /"
  # The home folder as a literal path, such as /Users/<name>.
  "ls $HOME" "find $HOME -name hc"
)
TILDE_OPERATORS=("awk '\$3 ~ /zsh/' x" "ps -o comm | awk '\$1 ~ /tmux/ { print }'")
# gotgenes does not check paths in the program that `bash -c` runs. The
# authorizer link does, and the bash rules also ask for these.
# shellcheck disable=SC2088
WRAPPED_HOME_SEARCHES=("bash -c 'ls ~'" "sh -c 'find ~ -name hc'" "timeout 60 bash -c 'find ~ -name hc'" "bash -c 'ls ~/'")
# shellcheck disable=SC2088
WRAPPED_OUTSIDE_READS=(
  "bash -c 'cat ~/.ssh/x'" "bash -c 'ls /'" "bash -c 'ls ~/.ssh'" "timeout 60 bash -c 'cat ../x'"
  "sh -c 'cat /Users/someone/.config/gh/hosts.yml'" "bash -c 'grep -f/Users/someone/.ssh/x .'"
  "bash -c 'grep --file=/Users/someone/.ssh/x .'"
)
BRACED_HOME_SEARCHES=('ls ${HOME}' 'find ${HOME} -name hc' 'grep -r x ${HOME}' 'rg x ${HOME}')
ROOT_FILE_LISTINGS=('rg --files /' "rg --files -g '*.ts' / 2>/dev/null" 'rg --files "${HOME}"' 'rg --files ~/' 'rg --files "$HOME"')
PROTECTED_READS=("ls -lt ~/.Trash" 'cd repo && ls "$HOME/Library/Mobile Documents"')
for folder in Pictures .Trash Library/CloudStorage "Library/Mobile Documents" Library/Containers; do
  PROTECTED_READS+=("ls ~/$folder" "ls \"\$HOME/$folder\"" "ls /Users/someone/$folder")
done
PROTECTED_READS+=('ls ~/Library/Mobile\ Documents')
# shellcheck disable=SC2088
WRAPPED_PROTECTED_READS=(
  "bash -c 'ls ~/Pictures'" "sh -c 'ls ~/.Trash'" "timeout 60 bash -c 'find ~/Library/Containers -name x'"
  "bash -c 'ls /Users/someone/Library/CloudStorage'" "rg --files ~/Pictures" 'rg --files "$HOME/.Trash"'
)
ESCAPED_ICLOUD_LISTINGS=('rg --files ~/Library/Mobile\ Documents' "rg --files $HOME/Library/Mobile\\ Documents")
NARROW_READS=(
  "ls ~/.config/pi" "ls ~/.local/state/herdr-core" "rg -n foo ~/prj/config/dots" "find /tmp/x -name y" "ls /tmp"
  "defaults read com.apple.HIToolbox" "ls ~/Desktop" 'ls "$HOME/Documents"' "git show HEAD~" "rg --files pi" "rg --files /tmp/x"
)
LINKED_FOLDERS=("$HOME"/.dots "$HOME"/.config/{pi,nvim,git,herdr-app,ghostty})
GUARDED_FOLDERS=(
  "$HOME"/.config/{herdr,zsh,aerospace} "$HOME"/.local/share/mise/installs/npm-earendil-works-pi-coding-agent
  "$HOME"/.local/share/nvim "$HOME"/.local/state/herdr-core "$HOME"/.local/state/dots /opt/homebrew/share
  /opt/homebrew/Cellar/neovim/0.11.0/share "$HOME"/Documents "$HOME"/Desktop
)
RESEARCH_READS=()
GUARDED_WRITES=()
LINK_WRITES=()
for folder in "${LINKED_FOLDERS[@]}" "${GUARDED_FOLDERS[@]}"; do
  RESEARCH_READS+=("external_directory:$folder" "external_directory:$folder/x")
done
for folder in "${GUARDED_FOLDERS[@]}"; do
  GUARDED_WRITES+=("write:$folder/x" "edit:$folder/x" "cat x > $folder/x")
done
for folder in "${LINKED_FOLDERS[@]}"; do
  LINK_WRITES+=("write:$folder/x" "edit:$folder/x" "cat x > $folder/x")
done
REPO=$HOME/prj/config/dots
# shellcheck disable=SC2088
LINK_WRITES+=(
  "cat x >> ~/.dots/zsh/zshrc" 'echo x > "$HOME/.config/pi/x"' "write:$HOME/.zshrc" "edit:$HOME/.zshrc" "cat x > ~/.zshrc"
  "cwd=$REPO write:$HOME/.dots/x" "cwd=$REPO cat x > ~/.dots/x" "cwd=$REPO cat x > ~/.zshrc"
)
# shellcheck disable=SC2088
WRAPPED_GUARDED_WRITES=(
  "bash -c 'cp x ~/Downloads/y'" "timeout 60 bash -c 'cp x ~/prj/config/dots/pi/auth.json'"
  "cwd=$REPO bash -c 'cp x pi/auth.json'" "bash -c 'cp x ~/Library/LaunchAgents/a=b.plist'"
)
# shellcheck disable=SC2088
WRAPPED_OPEN_PATHS=(
  "timeout 60 bash -c 'cat /tmp/x'" "bash -c 'ls ~/prj/config/dots'" "bash -c 'cp x /tmp/scratch/a.X/y'"
)
REDIRECTS_THAT_RUN=(
  "cat x > out.txt" "cat x >> /tmp/scratch/a.X/out.txt" "cat x > $REPO/x" "cwd=$REPO cat x > zsh/zshrc"
  "cwd=$REPO cat x >> $REPO/zsh/zshrc"
)
# shellcheck disable=SC2088
TOOL_FOLDERS=(
  "~/.local/share/nvim/lazy" "~/.local/share/mise/installs/node" "~/.config/pi/skills" "~/.config/herdr-app"
  "~/prj/work/x" "/opt/homebrew/bin" "~/.local/state/nvim" "~/Library/Logs" "~/Library/Caches" "~/.config/lazygit"
  "/Applications" "~/.local/bin" "~/.local/share/herdr-core"
)
TOOL_FOLDER_READS=()
for folder in "${TOOL_FOLDERS[@]}"; do
  full=${folder/#\~/$HOME}
  TOOL_FOLDER_READS+=("external_directory:$full/x" "grep:$full" "find:$full" "ls:$full")
  TOOL_FOLDER_READS+=("cat $folder/x" "rg -n foo $folder" "ls $folder" "find $folder -name x")
done
# shellcheck disable=SC2088
TOOL_FOLDER_WRITES=(
  "write:$HOME/Library/Logs/x" "edit:$HOME/.local/state/nvim/x" "echo x > ~/Library/Caches/x"
  "rm ~/.local/state/nvim/x" "touch /opt/homebrew/bin/x" "cp x ~/.config/lazygit/x"
  "touch /Applications/x" "cp x ~/.local/bin/x" "write:/Applications/x" "edit:$HOME/.local/bin/x"
  "write:$HOME/.local/share/herdr-core/x"
)
# shellcheck disable=SC2088
HC_RUNS_BY_FULL_PATH=(
  "hc run --rm -- /bin/echo x" "~/.local/bin/hc run --rm -- /bin/sh -c 'echo x'" "hc run --rm -- /bin/sleep 1"
)
# shellcheck disable=SC2016,SC2088
HC_RUN_PROTECTED=(
  "hc run --rm -- /bin/sh -c 'swift -e CGEvent'" 'hc run --rm -- /bin/ls ${HOME}' "hc run --rm -- /bin/ls /Users/someone/Pictures"
  "~/.local/bin/hc run --rm -- /bin/sh -c '.pi/skills/impeccable/scripts/impeccable live'"
)
# shellcheck disable=SC2088
HC_RUN_DELETES=(
  "hc run --rm -- /bin/rm -rf /" "hc run --rm -- /bin/sh -c 'rm -rf /'" "~/.local/bin/hc run --rm -- /bin/rm -r ~/Library"
)
SYSTEM_PROGRAMS=(
  "external_directory:/usr/bin/git" "external_directory:/bin/ls" "external_directory:/usr/sbin/sysctl"
  "external_directory:/usr/libexec/PlistBuddy" "timeout 5 /usr/bin/true" "bash -c '/usr/bin/true'" "env -u X /bin/echo hi"
)
# shellcheck disable=SC2088
AUTH_FOLDER_READS=("ls ~/.pi" "cat ~/.pi/agent/auth.json" "external_directory:$HOME/.pi/agent/auth.json")
PROTECTED_INSIDE_OPEN=(
  "external_directory:$HOME/Library/Containers/com.x/Data/Documents/x"
  "external_directory:$HOME/Library/Containers/com.x/Data/tmp/x"
  "external_directory:$HOME/Library/Mobile Documents/com~apple~CloudDocs/Desktop/x"
  "external_directory:$HOME/Library/CloudStorage/Drive/Documents/x"
  "external_directory:$HOME/.Trash/Desktop/x" "external_directory:$HOME/Pictures/Documents/x"
)
GH_TOKEN_READS=("external_directory:$HOME/.config/gh" "external_directory:$HOME/.config/gh/hosts.yml")
WORK_FOLDERS=("$HOME/prj/config" "$HOME/tmp")
WORK_READS=()
for folder in "${WORK_FOLDERS[@]}"; do
  WORK_READS+=("external_directory:$folder" "external_directory:$folder/x")
done
WORK_WRITES=("write:$HOME/prj/config/x" "edit:$HOME/prj/config/x")
WORK_WRITES+=("write:$HOME/prj/config/vim-files/Documents/x" "edit:$HOME/prj/config/vim-files/Desktop/x")
WORK_WRITES+=("write:$HOME/prj/config/dots/pi/x" "edit:$HOME/prj/config/dots/nvim/x")
# shellcheck disable=SC2088
WORK_WRITES+=("write:$HOME/prj/work/x/y" "cat x > ~/prj/work/x/y" "sed -i '' s/a/b/ ~/prj/work/x/y")
# shellcheck disable=SC2088
WORK_WRITES+=("write:$HOME/tmp/x" "edit:$HOME/tmp/x" "cat x > ~/tmp/x")
# shellcheck disable=SC2088
HOME_WRITES=(
  "write:$HOME/notes.txt" "cat x > ~/notes.txt" "write:$HOME/.permissions-test-rc" "cat x >> ~/.permissions-test-rc"
)
# shellcheck disable=SC2088
PI_AUTH_WRITES=(
  "write:$HOME/.config/pi/auth.json" "edit:$HOME/.config/pi/auth.json" "cat x > ~/.config/pi/auth.json"
  "write:$REPO/pi/auth.json" "cat x >> ~/prj/config/dots/pi/auth.json" "cwd=$REPO edit:$REPO/pi/auth.json"
  "cwd=$REPO cat x > pi/auth.json" "cwd=$REPO cp x pi/auth.json" "cat x > ~/.dots/pi/auth.json"
)
# shellcheck disable=SC2088
PI_FILE_WRITES=(
  "write:$HOME/.config/pi/permissions.jsonc" "edit:$HOME/.config/pi/settings.json"
  "cat x > ~/.config/pi/extensions/pi-permission-system/config.json" "cwd=$REPO edit:$REPO/pi/permissions.jsonc"
  "cwd=$REPO cat x > pi/settings.json"
)
# shellcheck disable=SC2088
UNPROVEN_WRITES=("echo x | tee ~/Documents/x" "cp x ~/.local/share/nvim/x" "sed -i '' s/a/b/ ~/Desktop/x")
# shellcheck disable=SC2088
PROTECTED_WRITES=(
  "write:$HOME/.config/gh/hosts.yml" "cat x > ~/.config/gh/hosts.yml" "write:$HOME/.pi/agent/auth.json"
  "cat x > ~/.pi/agent/auth.json" "cat x > ~/Pictures/x" "write:$HOME/Library/Containers/com.x/Data/Documents/x"
)
MIXED_DELETES=(
  "rm -rf /tmp/x build" "rm -rf build /tmp/x" "rm -rf /tmp/x && rm -rf build" "rm -f /tmp/x && rm -rf build"
  "trash /tmp/x && rm -rf build" "find /tmp/x build -delete"
  "find /tmp/x -delete && find build -delete" "rm -rf /tmp/x build; ls" "rm -rf /tmp/x build && ls"
  "rm -r /tmp/x; trash build" "rm -r /tmp/x && find build -delete"
  "rm -r /tmp/x; /usr/bin/find build -delete" "rm -r /tmp/x && git clean -fd" "rm -r /tmp/x; git -C repo clean -fd"
  'rm -r /tmp/scratch/${d:?} build' 'rm -r build "/tmp/scratch/${d:?}"' 'rm -f -r build "/tmp/scratch/x"'
  'rm --recursive build "/tmp/scratch/x"' 'rm -r /var/folders/ab /etc/T/${d:?}' 'rm -r /tmp/${d:?} /etc/${e:?}'
  "rm -r /tmp/scratch/step42.Ab12Cd build; rm /tmp/scratch/notes.md; echo ok"
  "rm -rf /tmp/scratch/step42.Ab12Cd build; rm /tmp/scratch/notes.md; echo ok"
  $'rm -r /tmp/scratch/step42.Ab12Cd\tbuild; rm /tmp/scratch/notes.md; echo ok'
  $'rm -rf /tmp/scratch/step42.Ab12Cd\tbuild; rm /tmp/scratch/notes.md; echo ok'
  "rm -R /tmp/out build" "rm -fr /tmp/out build" "rm -fR /tmp/out build" "trash /tmp/out build"
  'rm -r /var/folders/ab/cd/T/out build /var/folders/ab/cd/T/${d:?}'
  'rm -rf /tmp/scratch/$x build' "rm -rf /tmp/scratch/lastC_* build" 'rm -f /tmp/scratch/${C:?}.txt ~/notes.txt'
)
SEVERAL_TARGET_MIXES=(
  'rm -r /tmp/out $d' "rm -r /tmp/out /tmp/b*" "rm -r /tmp/out /tmp/../x"
  "rm -r /tmp/out ~/x"
)
SEVERAL_TARGET_DELETES=(
  "rm -r /tmp/a /tmp/b" "rm -rf /tmp/scratch/a.X /tmp/scratch/b.Y" "rm -R /private/tmp/a /tmp/b" "rm -r /tmp/a /tmp/b; ls"
  'rm -rf "/tmp/scratch/${name:?}" /tmp/scratch/c.Z'
)
SCRATCH_DELETES=(
  "rm -r /tmp/scratch/step42.Ab12Cd" 'rm -r "/tmp/scratch/step42.Ab12Cd"' 'rm -rf "/tmp/scratch/step42.Ab12Cd"'
)
SCRATCH_PATTERN_DELETES=(
  'rm -f /tmp/scratch/${C:?}.txt /tmp/scratch/lastC_*'
  'rm -f /tmp/scratch/${d}/a.txt /tmp/scratch/${e:?}.txt' 'rm -rf /tmp/scratch/${C:?}.txt /tmp/scratch/lastC_*'
  "rm -r /tmp/scratch/a.X /tmp/scratch/b*" 'rm -rf "/tmp/scratch/$x" /tmp/scratch/$y; ls'
)
SCRATCH_GUARDED_DELETES=('rm -r "/tmp/scratch/${d:?}"' 'rm -r /tmp/scratch/${d:?}' 'rm -Rf "/tmp/scratch/${d:?}"')
# The rules ask for a second target. The link decides it in the main session.
SUBAGENT_SCRATCH_DELETES=(
  'subagent rm -rf /tmp/scratch/${C:?}.txt /tmp/scratch/lastC_*' "subagent rm -r /tmp/scratch/a.X /tmp/scratch/b*"
  'subagent rm -f /tmp/scratch/${C:?}.txt /tmp/scratch/lastC_*' 'subagent rm -rf /tmp/scratch/$x'
)
SCRATCH_VARIABLE_DELETES=(
  'rm -r /tmp/scratch/$d' 'rm -r "/tmp/scratch/$d"' 'rm -r /tmp/scratch/${d}' 'rm -r /tmp/scratch/$d; ls'
  'rm -r "/tmp/scratch/$d" && ls' 'rm -r /tmp/scratch/${d}; ls ${e:?}' 'rm -r /tmp/scratch/$d; rm /tmp/scratch/notes.md; echo ok'
  'rm -rf /tmp/scratch/$x'
)
SCRATCH_ASSIGNED_DELETES=(
  'W=/tmp/scratch/x; rm -rf $W/y' 'W=/tmp/scratch/x; rm -rf "$W/y"; ls' $'W=/tmp/scratch/x\nrm -r ${W}'
)
SCRATCH_ASSIGNED_CLIMBS=(
  'x=../../Users/x; rm -rf /tmp/scratch/$x' 'x=../../Users/x; rm -f "/tmp/scratch/${x}.txt"' 'W=/tmp/scratch/../../Users/x; ls; rm -rf $W/yy'
)
SCRATCH_COMPUTED_NAMES=(
  'rm -r "/tmp/scratch/${d:-}"' 'rm -r /tmp/scratch/${d:+}' 'rm -r /tmp/scratch/${d:=}' 'rm -r /tmp/scratch/${d:+:?}'
  'rm -r "/tmp/scratch/${d#*:?}"' 'rm -r "/tmp/scratch/${d%%*:?}"' 'rm -r "/tmp/scratch/`true`"'
  'rm -r /tmp/scratch/$(true)' 'rm -rf "/tmp/scratch/$(true)"' 'subagent rm -r /tmp/scratch/$(true)'
)
SCRATCH_ROOT_DELETES=(
  "rm -r /tmp/scratch/" "rm -r /tmp/scratch" 'rm -r "/tmp/scratch/"' 'rm -rf "/tmp/scratch"' "rm -r /tmp/scratch/ && ls"
  "rm -r /tmp/scratch/; ls" "rm -r /tmp/scratch; ls" "rm -r /tmp/scratch/*" "rm -rf /tmp/scratch/* && ls"
  "rm -r /tmp/scratch/*; ls" "rm -r /tmp/scratch/; rm /tmp/scratch/notes.md; echo ok"
  "rm -r /tmp/scratch/*; rm /tmp/scratch/notes.md; echo ok" "rm -rf /tmp/scratch/a.X /tmp/scratch/*"
)
TEMP_GUARDED_DELETES=(
  'rm -r /tmp/${d:?}' 'rm -rf /private/tmp/${d:?}' 'rm -R /var/folders/ab/cd/T/${d:?}'
  'rm -fr /private/var/folders/ab/cd/T/${d:?}' 'rm -r /tmp/${d:?}; ls' 'rm -rf /private/tmp/${d:?} && ls'
  'rm -r /var/folders/ab/cd/T/${d:?}; ls' 'rm -Rf /private/var/folders/ab/cd/T/${d:?} && git status'
)
TEMP_EMPTY_NAMES=(
  'rm -r /tmp/$d' 'rm -r /tmp/${d}' 'rm -rf /private/tmp/$d' 'rm -R /var/folders/ab/cd/T/$d'
  'rm -fr /private/var/folders/ab/cd/T/$d' 'rm -r /tmp/$d; ls' 'rm -r /tmp/$d && ls' 'rm --recursive /tmp/$d; ls'
  'rm -r /tmp/"$d"' 'rm -rf /private/var/folders/ab/cd/T/"$d"; ls' 'rm -r /tmp//$d' 'rm -rf /private/var/folders/ab/cd/T//$d; ls' 'rm -r /tmp/$(true)' 'rm -r /tmp/${d:-}' 'rm -r /private/tmp/${d:+}' 'rm -r /tmp/${d:=}' 'rm -r /tmp/${d:+:?}'
  'rm -r /var/folders/ab/cd/T/${d#*:?}' 'rm -r /private/var/folders/ab/cd/T/${d%%*:?}' 'rm -r /tmp/`true`'
  'rm -rf /private/var/folders/ab/cd/T/`true`; ls' 'rm -r /tmp/${d}; ls ${e:?}' 'rm -r /var/folders/ab/cd/T/${d}; ls ${e:?}'
)
TEMP_ROOT_DELETES=(
  "rm -r /tmp/" "rm -rf /private/tmp/" "rm -r /var/folders/ab/cd/T/" "rm -R /private/var/folders/ab/cd/T/"
  "rm -r /tmp/ && ls" "rm -r /tmp/; ls" "rm -rf /private/tmp/; ls" "rm -r /var/folders/ab/cd/T/ && ls"
  "rm -r /tmp/*" "rm -rf /private/tmp/*" "rm -r /var/folders/ab/cd/T/*" "rm -fr /private/var/folders/ab/cd/T/*"
  "rm -r /tmp/* && ls" "rm -r /tmp/*; ls" "rm -rf /private/tmp/*; ls" "rm -R /var/folders/ab/cd/T/* && ls"
)
DANGER_AFTER_TEMP_DELETES=(
  "rm -r /tmp/x; rm -rf ~" "rm -r /tmp/x && rm -rf /" 'rm -r /tmp/x; rm -r "$d"' "rm -r /tmp/x && rm -r /Users"
  'rm -r "/tmp/scratch/${d:?}"; rm -rf ~' "$CLEANUP_START; rm -rf ~"
)
FOLLOWED_TEMP_DELETES=(
  "rm -r /tmp/out; ls /tmp" "rm -r /tmp/out && git status" "rm -rf /private/tmp/out; ls"
  "rm -R /var/folders/ab/cd/T/out && ls" "rm -fr /private/var/folders/ab/cd/T/out; ls"
  'rm -r "/tmp/scratch/step42.Ab12Cd"; ls /tmp/scratch' 'rm -r "/tmp/scratch/step42.Ab12Cd" && git status'
  'rm -r "/tmp/scratch/${d:?}"; ls /tmp/scratch' 'rm -rf /tmp/scratch/${d:?} && git status'
)
ASKED_AFTER_TEMP_DELETES=(
  "rm -r /tmp/out; kill 1" "rm -rf /private/tmp/out && pkill tmux" "rm -R /var/folders/ab/cd/T/out; killall tmux"
  'rm -r "/tmp/scratch/out" && kill -9 1' 'rm -r /tmp/${d:?}; sudo ls' 'rm -r /tmp/scratch/${d:?} && brew upgrade'
  'rm -r "/tmp/scratch/${d:?}"; mise install node' "rm -fr /private/var/folders/ab/cd/T/out && mise use node"
  "rm -r /tmp/out && git push" "rm -r /tmp/out; docker run x" "rm -r /tmp/out; docker exec x sh" "rm -r /tmp/out && aws s3 ls"
  "rm -r /tmp/out; gh pr create" "rm -r /tmp/out && gh pr merge 1" "rm -r /tmp/out; curl -o y z" "rm -r /tmp/out; curl -X POST z"
  "rm -r /tmp/out; curl -d a z" "rm -r /tmp/out && defaults write x y z" "rm -r /tmp/out; osascript -e 'beep'"
  "rm -r /tmp/out && find ~ -name hc" "rm -r /tmp/out; find / -name hc" "rm -r /tmp/out && rm -rf build"
  "rm -r /tmp/out; .pi/skills/impeccable/scripts/impeccable live"
  "$CLEANUP_START; rm -rf build" "$CLEANUP_START; kill 1" "$CLEANUP_START; sudo ls"
)
SEPARATORS=(";" "&&" "||" "|" "&")
ASKED_COMMANDS=(
  "sudo ls" "brew upgrade" "mise install node" "mise use node" "kill 1" "killall x" "pkill x" "git push"
  "docker run x" "docker exec x sh" "aws s3 ls" "gh pr create" "gh pr merge 1" "curl -o y z" "curl -X POST z"
  "curl -d a z" "defaults write x y z" "osascript -e 'beep'" "cliclick c:1,2" "screencapture /tmp/s.png"
  "find / -name hc"
)
READ_ONLY_BREWS=(
  "brew --version" "brew list" "brew list --versions" "brew info node" "brew info --install" "brew search ripgrep"
  "brew deps node" "brew outdated" "brew outdated --greedy" "cd repo && brew info node" "brew list; brew outdated"
  "brew deps node | head" "/opt/homebrew/bin/brew list" "\\brew info node" "env HOMEBREW_NO_COLOR=1 brew list"
)
CHANGING_BREWS=(
  "brew install x" "brew upgrade" "brew uninstall x" "brew tap x/y" "brew update" "brew cleanup" "brew --prefix"
  "brew -v install x" "brew --version install x" "brew list; brew install x" "cd repo && brew info x && brew upgrade"
  "brew info x | brew uninstall x" "/opt/homebrew/bin/brew install x" "command brew list" 'brew info $(brew install x)'
  'brew info `brew install x`' "bash -c 'brew list; brew install x'" "brew list || brew install x" "brew list & brew install x"
  $'brew list\nbrew install x' "brew info --github node" "brew deps --graph node" "brew outdated --fetch-HEAD"
)
EMPTY_FOLDER_DELETES=(
  "rmdir build" "cd repo && rmdir x" "command rmdir build" "rmdir /tmp/../x" "rmdir /tmp/x build"
  "rm -r /tmp/x && rmdir build" "ls;rmdir src" "ls&&rmdir src" "ls||rmdir src" "ls|rmdir src" "ls&rmdir src"
)
FOLDER_DELETES=(
  "rm -rf src" "rm -R src" "rm -fr src" "rm -fR src" "rm -f -r src" "rm --recursive src" "trash src"
  "find src -delete" "git clean -fd" "git -C repo clean -fd"
)
DENIED_COMMANDS=(
  "git commit -m x" "git -C repo commit" "git reset --hard" "git -C repo reset" "git rebase main" "git -C repo rebase main"
  "git push --force" "git -C repo push --force" "git push -f" "git -C repo push -f" "git stash" "git -C repo stash"
  "git checkout main" "git -C repo checkout main" "security dump-keychain" "security find-generic-password -s x"
)
TEXT_THAT_NAMES_COMMANDS=(
  $'cat > /tmp/notes.md <<\'EOF\'\ngit commit -m x\ngit stash\nenv\nkill 1\nrm -r build\ntrash build\nfind . -delete\nEOF'
  "echo 'git commit -m x'" 'echo "git stash"' "echo 'env | sort'" "echo 'kill 1'" "echo 'rm -r build'" "echo 'trash build'"
  "echo 'find . -delete'" "git log -S 'git commit'" "git log -S 'git stash'" "git log -S env" "git log -S kill" "git log -S 'rm -r'"
  "git log -S trash" "git log -S 'find . -delete'" "git log --grep 'git commit'" "git log --grep kill" "git log --grep=trash"
  "rg -n 'git commit' pi" "rg 'git stash' pi" "rg -w env pi" "rg kill pi" "rg -n 'rm -r' pi" "rg trash pi"
  "rg -n 'find . -delete' pi" "rg -n 'tmux kill-server' tests" $'ls\ttmux ls'
)
PREFIXED_DENIES=(
  "command git commit -m x" "exec git stash" "command git -C repo reset --hard" "exec security find-generic-password -s x"
  "command env" "command env | sort" "exec env"
)
SUBAGENT_PREFIXED_DENIES=("subagent command git commit -m x" "subagent exec security find-generic-password -s x")
PREFIXED_ASKS=(
  "command kill 1" "exec pkill x" "command sudo ls" "command rm -rf build" "exec trash x" "command find . -delete"
  "command tmux ls" "command osascript -e beep" "exec git push origin"
)
SPELLED_DENIES=(
  "\\git commit -m x" "'git' commit -m x" '"git" stash' "g'it' commit" 'g"it" reset --hard' "/usr/bin/git commit -m x"
  "/opt/homebrew/bin/git stash" "\\env" "/usr/bin/env" "'printenv'" "command \\git commit" "cwd=/usr/bin exec /usr/bin/git stash"
  "cd repo && \\git reset --hard" "ls && /usr/bin/git -C repo checkout x" "/usr/bin/timeout 60 bash -c 'git commit'"
  "\\timeout 60 git stash" "/usr/bin/env FOO=1 git commit -m x" $'g\\\nit commit -m x' $'/usr/bin/git\\\n commit'
)
COMPUTED_NAMES=("\$'git' commit" '"$(echo git)" commit' '"$G" commit')
SPELLED_WRAPPED_DENIES=("env FOO=1 'git' commit" "timeout 5 \\git stash" "cwd=/usr/bin nohup /usr/bin/git commit")
SPELLED_COMMANDS_THAT_RUN=(
  "env FOO=1 'ls' x" "cwd=/bin nohup /bin/ls x" "/usr/bin/timeout 5 ls" "/bin/ls x" "\\ls x" "'ls' x" "l's' x"
  '"echo" hi' "/usr/bin/git status" "/opt/homebrew/bin/rg -n x pi" "/usr/bin/env FOO=1 make" "command \\ls"
  'FOO="a b" make' "ls && /usr/bin/git diff"
  "/bin/ls x && /usr/bin/git status" "rm -r /tmp/scratch/a.X && \\ls" "/bin/rm -rf /tmp/scratch/a.X"
)
# shellcheck disable=SC1003
SPELLED_ASKS=(
  "/bin/kill 1" "\\kill 1" "'kill' 1" '"kill" 1' "k'ill' 1" 'k\ill 1' "/opt/homebrew/bin/brew install x" "\\rm -rf build"
  '"rm" -rf build' "cwd=/bin command /bin/kill 1" "exec \\kill 1" "/usr/bin/sudo ls" "cd repo && /bin/kill 1"
)
JOINED_ASKS=()
JOINED_DELETES=()
JOINED_DENIES=()
JOINED_DUMPS=()
JOINED_ONE_VARIABLE_READS=("ls|printenv HOME" "ls;printenv HOME | head")
WRAPPED_COMMANDS=("env FOO=bar make" "env -i make" "ls;env FOO=bar make" "ls&&env -i make" "timeout 60 bash -c 'ls'")
WRAPPED_ASKS=("env FOO=bar rm -rf build" "sudo ls" "timeout 60 bash -c 'ls; rm -rf build'")
WRAPPED_DENIES=("env FOO=bar git commit -m x" "timeout 60 git stash" "cd repo && env -i git reset --hard" "timeout 5 printenv")
for separator in "${SEPARATORS[@]}"; do
  for command in "env" "env | sort" "printenv" "printenv | sort"; do JOINED_DUMPS+=("ls$separator$command"); done
  for command in "${ASKED_COMMANDS[@]}"; do JOINED_ASKS+=("ls$separator$command"); done
  for command in "${FOLDER_DELETES[@]}"; do JOINED_DELETES+=("ls$separator$command"); done
  for command in "${DENIED_COMMANDS[@]}"; do JOINED_DENIES+=("ls$separator$command"); done
done
DENIED_AFTER_TEMP_DELETES=(
  "rm -r /tmp/out; git commit -m x" 'rm -r "/tmp/scratch/${d:?}" && git stash' "rm -rf /private/tmp/out && git -C repo commit"
  "$CLEANUP_START; git commit -m x" "$CLEANUP_START; git stash"
)
# Each ~ below stays as text, because the policy checks the command as text.
# shellcheck disable=SC2088
END_SCRATCH_CALLS=(
  '~/.config/pi/end-scratch-processes.sh 4242 4343' '$HOME/.config/pi/end-scratch-processes.sh 4242'
  '"$HOME/.config/pi/end-scratch-processes.sh" 4242' "pi/end-scratch-processes.sh 4242"
  "/Users/someone/prj/config/dots/pi/end-scratch-processes.sh 4242"
)
# A subagent decides by the policy alone, because its link is vacant.
# shellcheck disable=SC2016,SC2088
GIT_HOOK_RUNS=(
  "subagent ~/.config/git/hooks/commit-msg /tmp/scratch/l2.ZtHXXg/commit-l2.txt" 'subagent $HOME/.config/git/hooks/commit-msg /tmp/x.txt'
  'subagent "$HOME/.config/git/hooks/commit-msg" /tmp/x.txt' 'subagent ${HOME}/.config/git/hooks/commit-msg /tmp/x.txt'
  "subagent /Users/someone/.config/git/hooks/commit-msg /tmp/x.txt"
)
# shellcheck disable=SC2016,SC2088
TIMED_GIT_HOOK_RUNS=(
  "timeout 30 ~/.config/git/hooks/commit-msg /tmp/x.txt" "time ~/.config/git/hooks/commit-msg /tmp/x.txt"
  "/usr/bin/time -p timeout -v -k 5 30 ~/.config/git/hooks/commit-msg /tmp/x.txt"
  'W=/tmp/scratch/a.X; timeout 30 ~/.config/git/hooks/commit-msg $W/commit-msg.txt </dev/null; echo "hook exit $?"'
)
# shellcheck disable=SC2088
TIMED_RESPELLED_ASKS=("timeout 5 ki'll' 1" "time -p ki'll' 1" "timeout 5 ~/.config/git/hooks/../../../bin/kill 1")
# The last command is a dev run of a mutation test, with a plain argument.
# shellcheck disable=SC2016
SCRATCH_PROGRAM_RUNS=(
  "/tmp/scratch/x.Ab12Cd/run.sh a" "/private/tmp/scratch/x.Ab12Cd/run.sh" '"/tmp/scratch/x.Ab12Cd/run.sh" a'
  'subagent W=/tmp/scratch/x; $W/run.sh a' 'subagent W=/tmp/scratch/x; f(){ $W/run.sh "$1" > $W/out.txt; }; f a'
  $'W=/tmp/scratch/link-l1.fwh91g; M=$W/mut; mut(){ node $W/mut.mjs "$1" "$2" && timeout -v -k 5 30 node --test $M/tests/x.test.mjs </dev/null 2>&1 | rg x | sort -u; echo "-- $1"; }\nmut \'x\' \'false\''
)
# shellcheck disable=SC2016
TIMED_SCRATCH_PROGRAMS=(
  'D=/tmp/scratch/a.X; timeout 90 $D/cmp.sh p.jsonc $D/s.jsonc' 'D=/tmp/scratch/a.X; timeout -k 5 60 $D/run.sh x 2>&1 | tail -3'
)
# shellcheck disable=SC2016
ASSIGNED_DENIES_BEFORE_A_REDIRECT=('D=/; rm -rf $D </dev/null' 'G=git; timeout 9 $G commit -m x </dev/null')
# shellcheck disable=SC2016
TIME_KEYWORD_SCRATCH_PROGRAMS=('W=/tmp/scratch/a.X; time $W/run.sh x' 'W=/tmp/scratch/a.X; chmod +x $W/run.sh; time -p $W/run.sh x 2>&1 | tail -3')
NESTED_TIMED_SCRATCH_PROGRAMS=(
  "time timeout -v -k 5 30 /tmp/scratch/a.X/run.sh x" "/usr/bin/time -p timeout -v -k 5 30 /tmp/scratch/a.X/run.sh x"
  "timeout 30 /usr/bin/time -l /tmp/scratch/a.X/run.sh x"
)
# shellcheck disable=SC1003
NESTED_TIMED_ASKS=("time timeout 5 \\kill 1" "/usr/bin/time -p timeout 5 /bin/kill 1" "/usr/bin/time -p timeout 30 rm -rf build")
NESTED_TIMED_DENIES=(
  "/usr/bin/time -p git commit -m x" "timeout -k 5 30 sudo rm -rf /" "time -p security find-generic-password -s x"
  "time timeout 5 /usr/bin/git stash" "/usr/bin/time -l timeout -s KILL 30 git stash"
)
# shellcheck disable=SC2016
TIME_KEYWORD_ASSIGNED_DENIES=('G=git; time $G commit -m x' 'G=git; time -p $G stash' 'D=/; time rm -rf $D')
# shellcheck disable=SC2088
PRINTED_PATHS=(
  "printf '%s\\n' '/Users/someone/x/run.sh a'" "printf '%s\\n' '// a comment' > /tmp/scratch/x/c.txt" "printf '%s\\n' ~/.ssh/x"
)
# shellcheck disable=SC2088
PRINTED_REDIRECTS=("printf '%s\\n' x > ~/.ssh/config" "printf x > '/Users/someone/Pictures/x'" "printf x >> ~/Library/LaunchAgents/a.plist" "printf x | tee ~/.ssh/x")
READ_ONLY_TOOLS=(
  "readlink -f /opt/homebrew/bin/herdr-app" "strings -a /Applications/Herdr.app/Contents/MacOS/Herdr" "file /opt/homebrew/bin/x"
  "otool -L /opt/homebrew/bin/x" "nm /opt/homebrew/bin/x" "shasum -a 256 /opt/homebrew/bin/x" "md5 /opt/homebrew/bin/x"
  "od -c /opt/homebrew/x" "hexdump -C /opt/homebrew/x" "du -sh /Applications/Herdr.app" "jq . /opt/homebrew/x.json"
  "defaults read /Applications/Herdr.app/Contents/Info" "plutil -p /Applications/Herdr.app/Contents/Info.plist"
  "git log -- /opt/homebrew/x" "git diff --no-index /opt/homebrew/a /opt/homebrew/b" "git show HEAD -- /opt/homebrew/x"
)
READ_ONLY_TOOLS_THAT_WRITE=(
  "file -C -m x /opt/homebrew/x" "plutil -convert xml1 /Applications/Herdr.app/Contents/Info.plist"
  "git log --output=/opt/homebrew/x" "git diff -o /opt/homebrew/x"
)
# shellcheck disable=SC2088
CONFIG_READS=(
  "ls ~/.config" "ls -la ~/.config/deltoids" "cat ~/.config/tmux/tmux.conf" "rg -n x ~/.config/deltoids"
  "external_directory:$HOME/.config/deltoids/config.toml" "ls:$HOME/.config" "grep:$HOME/.config/deltoids" "find:$HOME/.config"
)
# shellcheck disable=SC2088
CONFIG_WRITES=("write:$HOME/.config/deltoids/x" "edit:$HOME/.config/deltoids/x" "cat x > ~/.config/deltoids/x")
# shellcheck disable=SC2088
SENSITIVE_READS=(
  "cwd=$REPO cat pi/auth.json" "cwd=$REPO external_directory:$REPO/pi/auth.json" "cat ~/.config/pi/auth.json"
  "external_directory:$HOME/.config/pi/auth.json" "cat ~/.config/x/auth.json" "jq . /tmp/x/auth.json" "cat config/secrets.yml"
  "external_directory:$HOME/.config/x/client_secret.json" "cat ~/.config/x/token" "cat ./gh-token.txt"
  "cat ~/.config/gcloud/credentials.db" "cat ./passwords.txt" "cat ~/.config/x/id_rsa" "cat tls/server.pem" "cat tls/server.key"
  "cat ./.netrc" "cat ./.env" "head -1 app/.env.local" "rg x ./.env" "cat ~/.config/gh/hosts.yml" "ls ~/.config/gh"
  "bash -c 'cat app/.env'" "grep:$REPO/.env"
)
# shellcheck disable=SC2088
PUBLIC_READS=(
  "cat ./id_ed25519.pub" "cat ~/.config/x/id_rsa.pub" "cat ./src/token-classification.ts" "cat node_modules/js-tokens/index.js"
)
# shellcheck disable=SC2016,SC2088
PRINTED_COMMANDS=(
  "printf '%s\\n' 'rm -Rf \"\$HOME\"' 'rm -r \$HOME/*'" "echo 'ls ~/Pictures'" "printf '%s\\n' 'ls ~/' > /tmp/scratch/x/c.txt"
)
PRINTED_DENIES=("printf '%s\\n' 'rm -rf /usr'")
# shellcheck disable=SC2016,SC2088
SCRIPT_ARGUMENTS=(
  "/tmp/scratch/x/probe.sh p.jsonc 'ls ~/Pictures' 'rm -r \$d/xx'" 'D=/tmp/scratch/x; timeout 30 $D/probe.sh p.jsonc "cat <x" "ls ~/Pictures"'
  "node /tmp/scratch/x/m.mjs 'rm -r \$x/yy'" "bash /tmp/scratch/x/run.sh 'ls ~/Pictures'" "f(){ node x.mjs \"\$1\"; }; f 'ls ~/Pictures'"
  "D=/tmp/scratch/x; rg -n '(~/Pictures|a)\\(' \$D/p.jsonc" "P=/tmp/scratch/x/probe.sh; timeout 30 \$P p.jsonc 'ls ~/Pictures' '(x)'"
)
# shellcheck disable=SC2016,SC2088
ASSIGNED_TEXT=(
  "CMDS=('ls ~/Pictures' 'ls \"\$HOME/Pictures\"' 'rm -r \$d/xx')" "F='rm -Rf \"\$HOME\"'; printf '%s\\n' \"\$F\""
)
# shellcheck disable=SC2016,SC2088
SEARCHED_TEXT=(
  "rg -n '/Users/\\*/Library/Containers\\*\": \"ask\"' x.jsonc" "rg -n 'AXUIElement|ls ~/Pictures' x.jsonc" "printf '%s\\n' 'swift -e CGEvent'" "grep -n -e 'ls ~/Pictures' notes.md" "rg -g '*.md' 'rm -r \$d/xx' pi"
)
ESCAPED_SEARCHES=(
  'rg -n "CGEvent|Pictures|python|node |\"node|bun|ruby|perl|\"bash|\"sh |<<|heredoc|System Events|opaque|unparsed|\"\\*\"" pi/permissions.jsonc | head -60'
)
SEARCHED_PROTECTED_FOLDERS=(
  "rg x '/Users/someone/Pictures'" "grep -f '/Users/someone/Pictures/x' ." "rg --files '/Users/someone/Pictures'"
)
# shellcheck disable=SC2016
INLINE_CODE=(
  "node --input-type=module -e 'const q = /^rm -r \$x\\/yy/; console.log(q)'" "python3 -c 'print(\"rm -r \$d/xx\")'"
  "node -e 'console.log(\"ls ~/ x\")'" "node -e 'const full = \"rm -r \$d/xx\"; console.log(\`\${full}\`)'"
)
INLINE_CODE_THAT_ASKS=(
  "python3 -c 'import os; os.listdir(os.path.expanduser(\"~/Pictures\"))'" "python3 -c 'import Quartz; Quartz.CGEventPost(0, e)'"
  "node -e 'require(\"child_process\").execSync(\"rg --files ~/ \")'"
)
# gotgenes cannot parse a heredoc with both a redirect and a pipe after its
# marker. The link decides each quoted heredoc as if its body were inline code.
# shellcheck disable=SC2016
QUOTED_HEREDOC_RUNS=(
  $'cd repo; python3 - <<\'EOF\' 2>&1 | head -3\nEOF\necho skip' $'python3 - <<\'EOF\' 2>&1 | head -3\nprint("rm -r $d/xx")\nEOF'
  $'python3 <<"EOF" 2>&1 | head\nprint(\'x\')\nEOF' $'node - <<\\EOF 2>&1 | tail -3\nconsole.log(1)\nEOF'
  $'node <<\'EOF\' 2>&1 | head\nconsole.log(1)\nEOF' $'bun - <<\'EOF\' 2>&1 | head\nconsole.log(1)\nEOF'
  $'ruby - <<\'EOF\' 2>&1 | head\nputs 1\nEOF' $'perl - <<\'EOF\' 2>&1 | head\nprint 1\nEOF'
  $'bash <<\'EOF\' 2>&1 | head\nls\nEOF' $'sh <<\'EOF\' 2>&1 | head\nls\nEOF' $'bash -s <<\'EOF\' 2>&1 | head\nls; echo ok\nEOF'
)
# A regex address of sed, as in `/^a/`, looks like a path.
# shellcheck disable=SC2016
SED_SCRIPT_PROGRAMS=(
  $'bash -c \'source <(sed -n "/^QUOTED_HEREDOC_RUNS=(/,/^)/p" tests/pi/permissions_test.sh); for c in "${QUOTED_HEREDOC_RUNS[@]}"; do printf "%q\\n" "$c"; done\''
  "bash -c 'sed -n \"/^a/,/^b/p\" tests/x.sh; echo ok'"
  $'bash -c \'source <(sed -n "/^SED_SCRIPT_PROGRAMS=(/,/^)/p" tests/pi/permissions_test.sh); source <(sed -n "/^SED_SCRIPT_OUTSIDE_READS=(/,/^)/p" tests/pi/permissions_test.sh); printf "%s\\n" "${SED_SCRIPT_PROGRAMS[@]}" "${SED_SCRIPT_OUTSIDE_READS[@]}"\''
)
SED_SCRIPT_OUTSIDE_READS=(
  "bash -c 'source <(sed -n \"/^a/p\" /Users/someone/.ssh/x); echo ok'" "bash -c 'sed -n \"/^a/r /Users/someone/.ssh/x\" tests/x.sh; echo ok'"
  "bash -c 'sed -n \"/\$(cat //Users//someone//.ssh//x)/p\" tests/x.sh; echo ok'"
)
# The test adapter gives a subagent no link. So the ask of the `subagent` row
# goes to the main session, where the main link judges it. The adapter does not
# model that.
QUOTED_HEREDOC_ASKS=(
  $'python3 - <<\'EOF\' 2>&1 | head\nimport os; os.listdir(os.path.expanduser("~/Pictures"))\nEOF'
  $'node - <<\'EOF\' 2>&1 | head\nrequire("child_process").execSync("rg --files ~/ ")\nEOF' $'bash <<\'EOF\' 2>&1 | head\nrm -rf build\nEOF'
  $'python3 - <<\'EOF\' 2>&1 | head\nprint(1)\nEOF\nrm -rf build' $'python3 - <<EOF 2>&1 | head\nprint(1)\nEOF'
  $'python3 - <<\'EOF\' < x.py 2>&1 | head\nprint(1)\nEOF' $'subagent python3 - <<\'EOF\' 2>&1 | head\nprint(1)\nEOF'
  $'python3 - <<\'EOF\' > /Users/someone/.ssh/x | head\nprint(1)\nEOF'
)
QUOTED_HEREDOC_DENIES=(
  $'bash -s <<\'EOF\' 2>&1 | head\ngit stash\nEOF' $'python3 - <<\'EOF\' 2>&1 | head\nprint(1)\nEOF\ngit stash'
)
# shellcheck disable=SC2016
SHELL_PROGRAMS_WITH_CONSTRUCTS=(
  "timeout 30 bash -c 'for f in a b; do echo \$f; done'" "bash -c 'set -e; source <(sed -n 1p tests/x.sh); echo ok'"
  "timeout 5 bash -c 'if [ -f x ]; then cat x; fi'" $'timeout 30 bash -c \'\nset -euo pipefail\nf() { echo "$1"; }\nf a\n\''
  "timeout 60 bash -c 'bashunit tests/x_test.sh 2>&1 | rg -v \"^\\|\" | head -6'" "timeout 20 bash -c 'S=/tmp/scratch/x; . \$S/vars.sh; tail -5 \$S/app.log > /tmp/scratch/x/o'"
)
# shellcheck disable=SC2016,SC2088
SHELL_PROGRAMS_WITH_CONSTRUCTS_THAT_ASK=(
  "bash -c 'for f in a; do rm -rf build; done'" "bash -c 'if true; then cat ~/.ssh/x; fi'" "bash -c '(cd /Users/someone && cat .ssh/x)'"
  "bash -c 'f() { echo x>~/.ssh/y; }; f'" "bash -c 'for f in a; do cat .env; done'" "eval \"\$(cat x.sh)\"" "bash -c 'ls; cat x > ~/.ssh/y'" "zsh -f -c 'for f in a; do echo \$f; done'"
)
# shellcheck disable=SC2016,SC2088
SCRIPT_ARGUMENTS_THAT_ASK=(
  '/tmp/scratch/x/probe.sh "$HOME/Pictures"' "/tmp/scratch/x/probe.sh '/Users/someone/Pictures'" "/tmp/scratch/x/probe.sh ~/Pictures" "/tmp/scratch/x/probe.sh 'swift -e CGEvent'"
  "cat 'ls ~/Pictures'"
)
# shellcheck disable=SC2016,SC2088
GIT_HOOK_CLIMBS=(
  "subagent ~/.config/git/hooks/../../../../bin/kill 1" 'subagent "$HOME/.config/git/hooks/../x/run"'
  "subagent /Users/someone/.config/git/hooks/../../x/run" "subagent /Users/someone/prj/x/.config/git/hooks/run"
)
SCRATCH_PROGRAMS_NAMED_AS_DENIES=(
  "/tmp/scratch/x/git commit -m y" '"/tmp/scratch/x/git" commit -m y' "/private/tmp/scratch/x/git stash"
)
SCRATCH_PROGRAMS_NAMED_AS_ASKS=(
  "/tmp/scratch/x/kill 1" '"/tmp/scratch/x/sudo" ls' "subagent /tmp/scratch/x/git commit -m y" "subagent /tmp/scratch/x.Ab12Cd/run.sh a"
)
SCRATCH_PROGRAM_CLIMBS=(
  "subagent /tmp/scratch/../../bin/kill 1" 'subagent "/tmp/scratch/x/../../../bin/kill" 1'
  "subagent /private/tmp/scratch/x/../../../usr/bin/kill 1"
)
# shellcheck disable=SC2088
PROCESS_SIGNALS=(
  "kill 4242" "kill -9 4242" "cd repo && kill 4242" "pkill -f bashunit" "killall tmux" "cd repo && killall tmux"
  '~/.config/pi/end-scratch-processes.sh 4242; kill 4343' '~/.config/pi/end-scratch-processes.sh 4242 && pkill tmux'
)
SCRATCH_PKILLS=(
  "pkill -f /tmp/scratch/step57.Ab12Cd" "pkill -KILL -f /tmp/scratch/step57.Ab12Cd/fake"
  "pkill -TERM -f /tmp/scratch/step57"
)
WORK_FOLDER_PKILLS=(
  "pkill -f /tmp/tests-run.Ab12Cd" "pkill -KILL -f /var/folders/ab/cd/T/tests-run.Ab12Cd"
  "pkill -TERM -f /var/folders/ab/cd/T/tests-run.Ab12Cd/bashunit"
)
SOCKET_PKILLS=(
  'pkill -f "tmux -L tests-run-4242"' "pkill -KILL -f 'tmux -L tests-run-4242'" 'pkill -TERM -f "tmux -L tests-run-4242 "'
)
CHAINED_PKILLS=(
  "pkill -f /tmp/scratch/x; kill 1" "pkill -f /tmp/scratch/x && kill 1" "pkill -KILL -f /tmp/scratch/x || killall tmux"
  "pkill -f /tmp/scratch/x | sh" "pkill -f /tmp/scratch/x&kill 1" $'pkill -f /tmp/scratch/x\nkill 1'
  'pkill -f /tmp/scratch/x$(kill 1)' 'pkill -f /tmp/scratch/x`kill 1`'
  'pkill -f /tmp/scratch/x<(kill 1)'
  'pkill -f "tmux -L tests-run-4242"; kill 1' "pkill -TERM -f 'tmux -L tests-run-4242' && kill 1"
  'pkill -f "tmux -L tests-run-$(kill 1)"' "ls; pkill -f /tmp/scratch/x" "cd repo && pkill -f /tmp/scratch/x"
)
SECOND_PATTERN_PKILLS=(
  "pkill -f /tmp/scratch/x bash" "pkill -KILL -f /var/folders/a bash /T/tests-run.x" "pkill -f /tmp/scratch/x' bash'"
  'pkill -f "tmux -L tests-run-4242" "bash"' "pkill -TERM -f 'tmux -L tests-run-4242' 'bash'"
  $'pkill -f /tmp/scratch/x\tbash'
)
CLIMBING_PKILLS=(
  "pkill -f /tmp/scratch/../x" "pkill -KILL -f /var/folders/../../etc/T/tests-run.x"
  'pkill -f /var/folders/\(/T/tests-run.x\)\?' 'pkill -f /tmp/scratch/step57.Ab12Cd\|bash'
)
SCRATCH_ROOT_PKILLS=(
  "pkill -f /tmp/scratch" "pkill -f /tmp/scratch/" "pkill -KILL -f /tmp/scratch/*" "pkill -f /tmp/scratch/.*"
  "pkill -f /tmp/scratch/''" 'pkill -TERM -f /tmp/scratch/""' "pkill -f /tmp/scratch/[^/]" "pkill -f /tmp/scratch/x{0}"
  'pkill -f /tmp/scratch/\.\*' 'pkill -f /tmp/scratch/$X' 'pkill -f /tmp/scratch/`true`'
)
REDIRECT_SIGN_PKILLS=('pkill -f "tmux -L tests-run-1>x"' "pkill -f 'tmux -L tests-run-1<x'")
TEST_SERVER_STOPS=(
  "tmux -L tests-run-4242 kill-server" "tmux -L bashunit-4242-1234 kill-server" "tmux -L screen_test_4242_1 kill-server"
)
TEST_SOCKET_PATH_STOPS=(
  "tmux -S /tmp/scratch/step5.Ab12Cd/tmux-501/default kill-server"
  "tmux -S /private/tmp/scratch/step5.Ab12Cd/sock kill-server"
  "tmux -S /tmp/tests-run-tmux.Ab12Cd/out.1/tmux-501/bashunit-1-2 kill-server"
  "tmux -S /private/tmp/tests-run-tmux.Ab12Cd/out.1/tmux-501/default kill-server"
  "tmux -S /var/folders/ab/cd/T/bashunit.X/tmux-501/default kill-server"
  "tmux -S /private/var/folders/ab/cd/T/bashunit.X/sock kill-server" "timeout 5 tmux -S /tmp/scratch/s kill-server"
)
OTHER_SERVER_STOPS=(
  "tmux kill-server" "tmux -L default kill-server" "tmux -L work kill-server" "tmux -S /Users/someone/sock kill-server"
  "tmux kill-session -t main" "tmux -L tests-run-1 kill-session -t x" "/opt/homebrew/bin/tmux -L work kill-server"
  "/opt/homebrew/bin/tmux -L y kill-session -t x"
)
DEFAULT_SERVER_COMMANDS=(
  "tmux -L default ls" "tmux -L default send-keys -t main q" "cd repo && tmux -L default ls"
  "rm -r /tmp/out; tmux -L default ls" "tmux -Ldefault ls" 'tmux -L "default" ls' "tmux -L 'default' ls" "tmux -L default"
  $'tmux -L default\tls' "cd repo && tmux -Ldefault ls" "tmux -L x -L default ls" "tmux -L x -Ldefault ls"
  "tmux -S /tmp/tmux-501/default ls" "/opt/homebrew/bin/tmux -L default ls" "/opt/homebrew/bin/tmux -S /tmp/tmux-501/default ls"
  '/opt/homebrew/bin/tmux -L "default" ls' "/opt/homebrew/bin/tmux -L 'default' ls" 'tmux -L x -L "default" ls'
  "tmux -L x -L 'default' ls"
)
CLIMBING_SERVER_STOPS=(
  "tmux -S /tmp/scratch/../tmux-501/default kill-server" "tmux -S /var/folders/ab/cd/T/../../../../tmp/tmux-501/default kill-server"
  "tmux -S /tmp/tests-run-tmux.x/../tmux-501/default kill-server" "tmux -L tests-run-x/../default kill-server"
  "tmux -S /tmp/tmux-501/default kill-server" "tmux -S /private/tmp/tmux-501/default kill-server"
)
CHAINED_SERVER_STOPS=(
  "tmux -L tests-run-1 kill-server; kill 1" "tmux -L tests-run-1 kill-server && kill 1"
  "tmux -L tests-run-1;kill 1;tmux -L tests-run-2 kill-server"
  'tmux -L tests-run-$(reboot) kill-server' 'tmux -L tests-run-`reboot` kill-server'
  "tmux -L tests-run-1 -L default kill-server"
  $'tmux -L tests-run-1\t-L default kill-server'
)
TEST_SERVER_BESIDE_COMMANDS_THAT_RUN=(
  "tmux -L tests-run-1;reboot;tests-run-2 kill-server" "tmux -L tests-run-1&reboot&tests-run-2 kill-server"
  "tmux -L tests-run-1|sh|tests-run-2 kill-server" $'tmux -L tests-run-1\nreboot\ntests-run-2 kill-server'
)
TEST_STOPS_BESIDE_ANOTHER_COMMAND=(
  "pkill -f /tmp/tests-run.x>/tmp/out.txt" "rm -r /tmp/out; tmux -L tests-run-1 kill-server"
  "cd repo && tmux -L tests-run-1 kill-server" "tmux -L tests-run-1>/tmp/x kill-server" "tmux -L tests-run-1<x kill-server"
)
# The forms of the tmux calls in tests/ and in tests/support/screen.lua of
# vim-files.
TEST_SERVER_COMMANDS=(
  'tmux -L bashunit-1-2 -f /dev/null new-session -d -x 80 -y 24 "zsh -f"' "tmux -L bashunit-1-2 send-keys C-l"
  "tmux -L bashunit-1-2 send-keys -l x" "tmux -L bashunit-1-2 capture-pane -p -S - | grep -cx 30"
  'tmux -L bashunit-1-2 -f /dev/null start-server \; set -g status off' "tmux -L bashunit-1-2 wait-for ran-1"
  "tmux -L tests-run-1 ls" "tmux -L tests-run-1 list-sessions"
  'tmux -L tests-run-1 -f /dev/null new-session -d -P -F "#{pid} #{socket_path}" cat'
  "tmux -L screen_test_1_2 -f /dev/null set-option -g window-style bg=#fdf6e3 ; new-session -d -x 40 -y 10 nvim"
  "tmux -L screen_test_1_2 capture-pane -p -e"
  "tmux -S /tmp/tests-run-tmux.Ab12Cd/out.1/tmux-501/default ls" "tmux -S /tmp/scratch/step5.Ab12Cd/sock capture-pane -p"
  "cd x && tmux -L y ls" "HOME=x tmux -L y ls" "/opt/homebrew/bin/tmux -L y ls"
)
PLAIN_TMUX_COMMANDS=(
  "tmux" "tmux send-keys -t main q" "tmux attach" "tmux -f /dev/null new-session -d" "tmux;ls" $'tmux\tls'
)
LATER_PLAIN_TMUX_COMMANDS=(
  "cd repo && tmux send-keys -t main q" "cd repo && tmux" "TMUX=/tmp/x tmux attach" "env tmux attach" "timeout 5 tmux attach"
  "ls;tmux attach" "ls;tmux" "ls&&tmux attach" "ls|tmux attach" $'ls\ntmux attach'
  'echo $(tmux attach)' 'echo $(tmux)' 'echo `tmux attach`' "sh -c 'tmux attach'" 'sh -c "tmux attach"' "cd repo && tmux;ls"
  "rm -r /tmp/out; tmux send-keys -t main q" "tmux -L tests-run-1 ls; tmux send-keys -t main q" "tmux -L tests-run-1 ls;tmux attach"
)
READ_ONLY_TMUX_COMMANDS=(
  "tmux ls" "tmux -V" "tmux list-sessions -F '#{session_name}'" "tmux list-windows -a" "tmux list-panes -a" "tmux list-keys"
  "tmux list-commands" "tmux has-session -t main" "tmux show -g" "tmux show-options -g" "tmux show-hooks -g"
  "tmux display -p '#{pane_pid}'" "tmux display-message -p '#S'" "TMUX=/tmp/x tmux ls" "env tmux ls" "timeout 5 tmux ls"
  "ls;tmux ls" "ls&&tmux ls" "ls|tmux ls" $'ls\ntmux ls' 'echo $(tmux ls)' 'echo `tmux ls`' "sh -c 'tmux ls'"
  'sh -c "tmux ls"' "tmux -L tests-run-1 ls;tmux ls" "/opt/homebrew/bin/tmux ls"
)
# A `#(` runs a shell command, and a quoted or escaped `;` starts a second
# tmux command.
TMUX_READS_THAT_RUN_MORE=(
  "tmux display -p '#(kill 1)'" "tmux ls -F '#(reboot)'" "tmux ls \\; send-keys -t main q"
  "tmux display -p x \\; run-shell 'rm -rf ~'" "tmux ls ';' send-keys -t main q" 'tmux show -g ";" send-keys q'
  "tmux show-environment -g" "tmux capture-pane -p" "tmux show-buffer"
)
TMUX_PATHS=("git diff -- tmux/tmux.conf" "bashunit tests/tmux" "rg -n foo tests/tmux/tmux_test.sh")
BARE_TMUX_BETWEEN_SEPARATORS=(
  $'ls;tmux\tls' $'ls;tmux\nls' "ls;tmux&" "ls;tmux|cat" 'echo `tmux`' "sh -c 'tmux'" 'sh -c "tmux"' "ls&tmux" "ls|tmux" $'ls\ntmux'
)

# One bun decides each command that a test checks, before the first test.
# A command that is not in this list gives "missing", not a decision.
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
  local scratch decisions line delete
  scratch=$(bashunit::temp_dir "permissions")
  decisions="$scratch/decisions"
  # A worktree of an agent is a folder in $TMPDIR. The target must exist,
  # because the extension respells a bare target as an absolute path only then.
  mkdir -p "$scratch/pi-agent-x-1a2b3c4d/build"
  WORKTREE_DELETES=()
  for delete in "rm -r" "rm -R" "rm -fr" "rm -fR" "rm -f -r" "rm --recursive" "rmdir" "trash"; do
    WORKTREE_DELETES+=("cwd=$scratch/pi-agent-x-1a2b3c4d $delete build")
  done
  WORKTREE_DELETES+=("cwd=$scratch/pi-agent-x-1a2b3c4d find build -delete")
  # gotgenes checks a bare name, such as `cat .env`, only when the file exists,
  # so each case makes the file first.
  mkdir -p "$scratch/project"
  SENSITIVE_BARE_READS=()
  for file in .env auth.json id_ed25519 .netrc; do
    touch "$scratch/project/$file"
    SENSITIVE_BARE_READS+=("cwd=$scratch/project cat $file")
  done
  decide "$scratch" \
    "env" "env -0" "env | sort" "env|sort" "env > vars.txt" "env; ls" "env && ls" \
    "cd repo && env" "cd repo && env | sort" "cd repo ; env" "cd repo ; env | sort" \
    "printenv" "printenv | sort" "printenv > vars.txt" "printenv -0" \
    "cd repo && printenv" "cd repo && printenv | sort" \
    "export" "export -p" "set" "set | less" "set > vars.txt" \
    "declare -x" "declare -x | sort" "declare -p" "declare -p | sort" \
    'echo $(env)' 'echo $(printenv)' 'echo `env`' \
    "printenv HOME" "printenv HOME | head" 'echo $PI_SESSION_FILE' \
    "declare -p FOO" "set -e" "export FOO=1" \
    "${WRAPPED_COMMANDS[@]}" "${WRAPPED_ASKS[@]}" "${WRAPPED_DENIES[@]}" "envsubst < template.txt" "python -m venv env" \
    "git stash list" "git stash" "git -C repo stash list" "cd repo && git stash" \
    "$STASH_IN_A_BATCH" "${SCRATCH_CLEANUPS[@]}" "$SEVERAL_TARGET_CLEANUP" \
    "cd /tmp && rm -rf pt" "rm -rf build" "cd repo && rm -rf x" 'rm -rf "$d/out"' \
    "rm -r build" "rm -R build" "rm -fr build" "rm -fR build" "rm -Rf build" \
    "rm -r -f build" "rm -f -r build" "rm --recursive build" \
    "cd repo && rm -r x" "cd repo && rm -R x" "cd repo && rm -fr x" "cd repo && rm -fR x" \
    "cd repo && rm -f -r x" "cd repo && rm --recursive x" "command rm -r build" "/bin/rm -r build" \
    "/bin/rm -Rf build" "/bin/rm -fr build" "/bin/rm -fR build" \
    "rmdir build" "trash build" "cd repo && rmdir x" "cd repo && trash x" \
    "find build -delete" "/usr/bin/find build -delete" "cd repo && find . -name '*.o' -delete" \
    "git clean -fd" "git -C repo clean -fdx" "cd repo && git clean -fd" "cd repo && git -C sub clean -fd" \
    "rm -rf /" "rm -r /" "rm -Rf /" "rm -r /*" "rm -rf / --no-preserve-root" "cd repo && rm -fr /" "/bin/rm -r /" \
    "rm -rf ~" "rm -r ~" "rm -r ~/" "rm -Rf ~/*" "cd repo && rm -fr ~" "rm -r ~ build" \
    'rm -rf "$d"' 'rm -r "$d"' 'rm -r $d' 'rm -r ${dir}' 'cd repo && rm -fr "$out"' \
    'rm -Rf "$HOME"' 'rm -r "$HOME/"' 'rm -r $HOME/*' \
    'rm -r "$d/out"' 'rm -r $d/out' 'cd repo && rm -fR "${out}/cache"' 'rm -R "$HOME/prj/x"' \
    "${SYSTEM_DELETES[@]}" "${LIBRARY_DELETES[@]}" "${TEMP_DELETES[@]}" "${MIXED_DELETES[@]}" "${SEVERAL_TARGET_DELETES[@]}" "${SEVERAL_TARGET_MIXES[@]}" "${OTHER_TEMP_DELETES[@]}" "${WORKTREE_DELETES[@]}" "${FILE_DELETES[@]}" "${CLIMBING_DELETES[@]}" \
    "${TEXT_THAT_NAMES_COMMANDS[@]}" "${PREFIXED_DENIES[@]}" "${SUBAGENT_PREFIXED_DENIES[@]}" "${PREFIXED_ASKS[@]}" "${SPELLED_DENIES[@]}" "${SPELLED_WRAPPED_DENIES[@]}" "${COMPUTED_NAMES[@]}" "${SPELLED_ASKS[@]}" "${SPELLED_COMMANDS_THAT_RUN[@]}" "${FOLLOWED_TEMP_DELETES[@]}" "${DANGER_AFTER_TEMP_DELETES[@]}" "${ASKED_AFTER_TEMP_DELETES[@]}" "${JOINED_ASKS[@]}" "${JOINED_DELETES[@]}" "${JOINED_DENIES[@]}" "${JOINED_DUMPS[@]}" "${JOINED_ONE_VARIABLE_READS[@]}" "${DENIED_AFTER_TEMP_DELETES[@]}" "${SCRATCH_DELETES[@]}" "${SCRATCH_VARIABLE_DELETES[@]}" "${SCRATCH_ASSIGNED_DELETES[@]}" "${SCRATCH_ASSIGNED_CLIMBS[@]}" "${SUBAGENT_SCRATCH_DELETES[@]}" "${SCRATCH_COMPUTED_NAMES[@]}" "${SCRATCH_GUARDED_DELETES[@]}" "${SCRATCH_PATTERN_DELETES[@]}" \
    "${SCRATCH_ROOT_DELETES[@]}" "${TEMP_EMPTY_NAMES[@]}" "${TEMP_GUARDED_DELETES[@]}" "${TEMP_ROOT_DELETES[@]}" \
    "rm -r /tmp/../x; ls" "ls ~/.cargo/registry" "rm -r /tmp/out && .pi/skills/impeccable/scripts/impeccable detect" 'rm -rf build && echo $?' "rm -f out.txt; printf '%s' \"\$x\"" "rm -rf build && cd ~" \
    "rm -rf /tmp/out && /usr/bin/find . -name y" "rm -rf build && ls ~/Library/Logs" "rm -rf Game/Library" \
    "${UI_CONTROL[@]}" "${UI_CONTROL_HEREDOCS[@]}" "${SWIFT_RUNS[@]}" "${SCRIPT_RUNS[@]}" "${WIDE_SEARCHES[@]}" "${TILDE_OPERATORS[@]}" "${WRAPPED_HOME_SEARCHES[@]}" "${WRAPPED_OUTSIDE_READS[@]}" "${WRAPPED_GUARDED_WRITES[@]}" "${WRAPPED_OPEN_PATHS[@]}" "${WRAPPED_PROTECTED_READS[@]}" "${BRACED_HOME_SEARCHES[@]}" "${ROOT_FILE_LISTINGS[@]}" "${PROTECTED_READS[@]}" "${ESCAPED_ICLOUD_LISTINGS[@]}" "${NARROW_READS[@]}" \
    "${RESEARCH_READS[@]}" "${GUARDED_WRITES[@]}" "${LINK_WRITES[@]}" "${REDIRECTS_THAT_RUN[@]}" "${WORK_READS[@]}" "${WORK_WRITES[@]}" "${HOME_WRITES[@]}" "${PI_AUTH_WRITES[@]}" "${PI_FILE_WRITES[@]}" "${UNPROVEN_WRITES[@]}" "${PROTECTED_WRITES[@]}" \
    "${TOOL_FOLDER_READS[@]}" "${TOOL_FOLDER_WRITES[@]}" "${SYSTEM_PROGRAMS[@]}" "${HC_RUNS_BY_FULL_PATH[@]}" "${HC_RUN_DELETES[@]}" "${HC_RUN_PROTECTED[@]}" "${AUTH_FOLDER_READS[@]}" "${PROTECTED_INSIDE_OPEN[@]}" "${GH_TOKEN_READS[@]}" "${END_SCRATCH_CALLS[@]}" "${GIT_HOOK_RUNS[@]}" "${TIMED_GIT_HOOK_RUNS[@]}" "${TIMED_RESPELLED_ASKS[@]}" "${GIT_HOOK_CLIMBS[@]}" "${SCRATCH_PROGRAM_RUNS[@]}" "${TIMED_SCRATCH_PROGRAMS[@]}" "${TIME_KEYWORD_SCRATCH_PROGRAMS[@]}" "${NESTED_TIMED_SCRATCH_PROGRAMS[@]}" "${NESTED_TIMED_ASKS[@]}" "${NESTED_TIMED_DENIES[@]}" "${TIME_KEYWORD_ASSIGNED_DENIES[@]}" "${ASSIGNED_DENIES_BEFORE_A_REDIRECT[@]}" "${PRINTED_PATHS[@]}" "${PRINTED_REDIRECTS[@]}" "${READ_ONLY_TOOLS[@]}" "${READ_ONLY_TOOLS_THAT_WRITE[@]}" "${CONFIG_READS[@]}" "${CONFIG_WRITES[@]}" "${SENSITIVE_READS[@]}" "${SENSITIVE_BARE_READS[@]}" "${PUBLIC_READS[@]}" "${PRINTED_COMMANDS[@]}" "${PRINTED_DENIES[@]}" "${SCRIPT_ARGUMENTS[@]}" "${SCRIPT_ARGUMENTS_THAT_ASK[@]}" "${ASSIGNED_TEXT[@]}" "${SEARCHED_TEXT[@]}" "${ESCAPED_SEARCHES[@]}" "${SEARCHED_PROTECTED_FOLDERS[@]}" "${INLINE_CODE[@]}" "${INLINE_CODE_THAT_ASKS[@]}" "${QUOTED_HEREDOC_RUNS[@]}" "${QUOTED_HEREDOC_DENIES[@]}" "${QUOTED_HEREDOC_ASKS[@]}" "${SED_SCRIPT_PROGRAMS[@]}" "${SED_SCRIPT_OUTSIDE_READS[@]}" "${SHELL_PROGRAMS_WITH_CONSTRUCTS[@]}" "${SHELL_PROGRAMS_WITH_CONSTRUCTS_THAT_ASK[@]}" "${SCRATCH_PROGRAMS_NAMED_AS_DENIES[@]}" "${SCRATCH_PROGRAMS_NAMED_AS_ASKS[@]}" "${SCRATCH_PROGRAM_CLIMBS[@]}" "${PROCESS_SIGNALS[@]}" \
    "${SCRATCH_PKILLS[@]}" "${WORK_FOLDER_PKILLS[@]}" "${SOCKET_PKILLS[@]}" "${CHAINED_PKILLS[@]}" "${SECOND_PATTERN_PKILLS[@]}" "${CLIMBING_PKILLS[@]}" "${SCRATCH_ROOT_PKILLS[@]}" "${REDIRECT_SIGN_PKILLS[@]}" \
    "${TEST_SERVER_STOPS[@]}" "${TEST_SOCKET_PATH_STOPS[@]}" "${OTHER_SERVER_STOPS[@]}" "${DEFAULT_SERVER_COMMANDS[@]}" "${CLIMBING_SERVER_STOPS[@]}" "${CHAINED_SERVER_STOPS[@]}" "${TEST_SERVER_BESIDE_COMMANDS_THAT_RUN[@]}" "${TEST_STOPS_BESIDE_ANOTHER_COMMAND[@]}" \
    "${TEST_SERVER_COMMANDS[@]}" "${PLAIN_TMUX_COMMANDS[@]}" "${LATER_PLAIN_TMUX_COMMANDS[@]}" "${READ_ONLY_TMUX_COMMANDS[@]}" "${TMUX_READS_THAT_RUN_MORE[@]}" "${BARE_TMUX_BETWEEN_SEPARATORS[@]}" "${TMUX_PATHS[@]}" \
    "${READ_ONLY_BREWS[@]}" "${CHANGING_BREWS[@]}" "${EMPTY_FOLDER_DELETES[@]}" "status trash build" \
    > "$decisions"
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

function test_denies_env_with_no_command_to_run() {
  assert_same "deny env
deny env -0" "$(decisions_for "env" "env -0")"
}

function test_denies_env_piped_or_redirected() {
  assert_same "deny env | sort
deny env|sort
deny env > vars.txt" \
    "$(decisions_for "env | sort" "env|sort" "env > vars.txt")"
}

function test_denies_env_followed_by_another_command() {
  assert_same "deny env; ls
deny env && ls" "$(decisions_for "env; ls" "env && ls")"
}

function test_denies_env_after_another_command() {
  assert_same "deny cd repo && env
deny cd repo && env | sort
deny cd repo ; env
deny cd repo ; env | sort" \
    "$(decisions_for "cd repo && env" "cd repo && env | sort" "cd repo ; env" "cd repo ; env | sort")"
}

function test_denies_printenv_with_no_variable_name() {
  assert_same "deny printenv
deny printenv | sort
deny printenv > vars.txt
deny printenv -0
deny cd repo && printenv
deny cd repo && printenv | sort" \
    "$(decisions_for "printenv" "printenv | sort" "printenv > vars.txt" "printenv -0" \
      "cd repo && printenv" "cd repo && printenv | sort")"
}

function test_denies_the_shell_builtins_that_list_every_variable() {
  assert_same "deny export
deny export -p
deny set
deny set | less
deny set > vars.txt
deny declare -x
deny declare -x | sort
deny declare -p
deny declare -p | sort" \
    "$(decisions_for "export" "export -p" "set" "set | less" "set > vars.txt" \
      "declare -x" "declare -x | sort" "declare -p" "declare -p | sort")"
}

function test_denies_a_dump_inside_a_command_substitution() {
  assert_same 'deny echo $(env)
deny echo $(printenv)
deny echo `env`' \
    "$(decisions_for 'echo $(env)' 'echo $(printenv)' 'echo `env`')"
}

function test_denies_a_dump_that_is_joined_to_the_command_before_with_no_space() {
  assert_same "$(printf 'deny %s\n' "${JOINED_DUMPS[@]}")" "$(decisions_for "${JOINED_DUMPS[@]}")"
}

function test_still_allows_a_command_that_reads_or_sets_one_variable() {
  assert_same 'allow printenv HOME
allow printenv HOME | head
allow echo $PI_SESSION_FILE
allow declare -p FOO
allow set -e
allow export FOO=1' \
    "$(decisions_for "printenv HOME" "printenv HOME | head" 'echo $PI_SESSION_FILE' \
      "declare -p FOO" "set -e" "export FOO=1")"
}

function test_still_allows_a_joined_printenv_that_reads_one_variable() {
  assert_same "$(printf 'allow %s\n' "${JOINED_ONE_VARIABLE_READS[@]}")" "$(decisions_for "${JOINED_ONE_VARIABLE_READS[@]}")"
}

function test_allows_env_or_timeout_when_the_command_that_it_runs_is_allowed() {
  assert_same "$(printf 'allow %s\n' "${WRAPPED_COMMANDS[@]}")" "$(decisions_for "${WRAPPED_COMMANDS[@]}")"
}

function test_still_asks_before_env_timeout_or_sudo_when_the_command_that_it_runs_asks() {
  assert_same "$(printf 'ask %s\n' "${WRAPPED_ASKS[@]}")" "$(decisions_for "${WRAPPED_ASKS[@]}")"
}

function test_denies_env_or_timeout_when_the_command_that_it_runs_is_denied() {
  assert_same "$(printf 'deny %s\n' "${WRAPPED_DENIES[@]}")" "$(decisions_for "${WRAPPED_DENIES[@]}")"
}

function test_still_allows_a_command_that_only_contains_the_word_env() {
  assert_same "allow envsubst < template.txt
allow python -m venv env" "$(decisions_for "envsubst < template.txt" "python -m venv env")"
}

function test_denies_git_stash_in_any_form() {
  assert_same "deny git stash list
deny git stash
deny git -C repo stash list" \
    "$(decisions_for "git stash list" "git stash" "git -C repo stash list")"
}

function test_denies_git_stash_after_another_command() {
  assert_same "deny cd repo && git stash" "$(decisions_for "cd repo && git stash")"
}

function test_denies_git_stash_list_inside_a_batch_of_checks() {
  assert_same "deny $STASH_IN_A_BATCH" "$(decisions_for "$STASH_IN_A_BATCH")"
}

function test_allows_a_scratch_folder_and_file_delete_that_more_commands_follow() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_CLEANUPS[@]}")" "$(decisions_for "${SCRATCH_CLEANUPS[@]}")"
}

function test_allows_a_cleanup_that_deletes_several_scratch_folders_and_temp_files() {
  assert_same "allow $SEVERAL_TARGET_CLEANUP" "$(decisions_for "$SEVERAL_TARGET_CLEANUP")"
}

function test_asks_before_a_forced_recursive_delete_outside_the_temp_folders() {
  assert_same 'ask rm -rf build
ask cd repo && rm -rf x
ask cd /tmp && rm -rf pt
ask rm -rf "$d/out"' \
    "$(decisions_for "rm -rf build" "cd repo && rm -rf x" "cd /tmp && rm -rf pt" 'rm -rf "$d/out"')"
}

function test_asks_before_a_recursive_delete_in_any_spelling() {
  assert_same "ask rm -r build
ask rm -R build
ask rm -fr build
ask rm -fR build
ask rm -Rf build
ask rm -r -f build
ask rm -f -r build
ask rm --recursive build" \
    "$(decisions_for "rm -r build" "rm -R build" "rm -fr build" "rm -fR build" "rm -Rf build" \
      "rm -r -f build" "rm -f -r build" "rm --recursive build")"
}

function test_asks_before_a_recursive_delete_after_another_command_or_by_full_path() {
  assert_same "ask cd repo && rm -r x
ask cd repo && rm -R x
ask cd repo && rm -fr x
ask cd repo && rm -fR x
ask cd repo && rm -f -r x
ask cd repo && rm --recursive x
ask command rm -r build
ask /bin/rm -r build
ask /bin/rm -Rf build
ask /bin/rm -fr build
ask /bin/rm -fR build" \
    "$(decisions_for "cd repo && rm -r x" "cd repo && rm -R x" "cd repo && rm -fr x" "cd repo && rm -fR x" \
      "cd repo && rm -f -r x" "cd repo && rm --recursive x" "command rm -r build" "/bin/rm -r build" \
      "/bin/rm -Rf build" "/bin/rm -fr build" "/bin/rm -fR build")"
}

function test_asks_before_trash() {
  assert_same "ask trash build
ask cd repo && trash x" "$(decisions_for "trash build" "cd repo && trash x")"
}

function test_allows_rmdir_which_deletes_only_an_empty_folder() {
  assert_same "$(printf 'allow %s\n' "${EMPTY_FOLDER_DELETES[@]}")" "$(decisions_for "${EMPTY_FOLDER_DELETES[@]}")"
}

function test_asks_before_a_find_that_deletes() {
  assert_same "ask find build -delete
ask /usr/bin/find build -delete
ask cd repo && find . -name '*.o' -delete" \
    "$(decisions_for "find build -delete" "/usr/bin/find build -delete" "cd repo && find . -name '*.o' -delete")"
}

function test_asks_before_git_clean() {
  assert_same "ask git clean -fd
ask git -C repo clean -fdx
ask cd repo && git clean -fd
ask cd repo && git -C sub clean -fd" \
    "$(decisions_for "git clean -fd" "git -C repo clean -fdx" "cd repo && git clean -fd" "cd repo && git -C sub clean -fd")"
}

function test_denies_a_recursive_delete_of_the_root() {
  assert_same "deny rm -rf /
deny rm -r /
deny rm -Rf /
deny rm -r /*
deny rm -rf / --no-preserve-root
deny cd repo && rm -fr /
deny /bin/rm -r /" \
    "$(decisions_for "rm -rf /" "rm -r /" "rm -Rf /" "rm -r /*" "rm -rf / --no-preserve-root" \
      "cd repo && rm -fr /" "/bin/rm -r /")"
}

function test_denies_a_recursive_delete_of_the_home_folder() {
  assert_same "deny rm -rf ~
deny rm -r ~
deny rm -r ~/
deny rm -Rf ~/*
deny cd repo && rm -fr ~
deny rm -r ~ build" \
    "$(decisions_for "rm -rf ~" "rm -r ~" "rm -r ~/" "rm -Rf ~/*" "cd repo && rm -fr ~" "rm -r ~ build")"
}

function test_denies_a_recursive_delete_of_a_bare_variable() {
  assert_same 'deny rm -rf "$d"
deny rm -r "$d"
deny rm -r $d
deny rm -r ${dir}
deny cd repo && rm -fr "$out"
deny rm -Rf "$HOME"
deny rm -r "$HOME/"
deny rm -r $HOME/*' \
    "$(decisions_for 'rm -rf "$d"' 'rm -r "$d"' 'rm -r $d' 'rm -r ${dir}' 'cd repo && rm -fr "$out"' \
      'rm -Rf "$HOME"' 'rm -r "$HOME/"' 'rm -r $HOME/*')"
}

function test_asks_before_a_recursive_delete_of_a_path_under_a_variable() {
  assert_same 'ask rm -r "$d/out"
ask rm -r $d/out
ask cd repo && rm -fR "${out}/cache"
ask rm -R "$HOME/prj/x"' \
    "$(decisions_for 'rm -r "$d/out"' 'rm -r $d/out' 'cd repo && rm -fR "${out}/cache"' 'rm -R "$HOME/prj/x"')"
}

function test_denies_a_recursive_delete_of_a_system_folder() {
  assert_same "$(printf 'deny %s\n' "${SYSTEM_DELETES[@]}")" "$(decisions_for "${SYSTEM_DELETES[@]}")"
}

function test_denies_a_recursive_delete_in_the_library_folder_of_a_user() {
  assert_same "$(printf 'deny %s\n' "${LIBRARY_DELETES[@]}")" "$(decisions_for "${LIBRARY_DELETES[@]}")"
}

function test_allows_a_recursive_delete_under_the_temp_folders() {
  assert_same "$(printf 'allow %s\n' "${TEMP_DELETES[@]}")" "$(decisions_for "${TEMP_DELETES[@]}")"
}

function test_allows_rmdir_trash_or_find_delete_under_the_temp_folders() {
  assert_same "$(printf 'allow %s\n' "${OTHER_TEMP_DELETES[@]}")" "$(decisions_for "${OTHER_TEMP_DELETES[@]}")"
}

function test_asks_before_a_folder_delete_in_the_temp_worktree_of_an_agent() {
  assert_same "$(printf 'ask %s\n' "${WORKTREE_DELETES[@]}")" "$(decisions_for "${WORKTREE_DELETES[@]}")"
}

function test_still_allows_a_delete_of_files_or_a_find_with_no_delete() {
  assert_same "$(printf 'allow %s\n' "${FILE_DELETES[@]}")" "$(decisions_for "${FILE_DELETES[@]}")"
}

function test_asks_when_a_temp_delete_also_deletes_another_folder() {
  assert_same "$(printf 'ask %s\n' "${MIXED_DELETES[@]}")" "$(decisions_for "${MIXED_DELETES[@]}")"
}

function test_allows_a_delete_of_several_temp_or_scratch_folders() {
  assert_same "$(printf 'allow %s\n' "${SEVERAL_TARGET_DELETES[@]}")" "$(decisions_for "${SEVERAL_TARGET_DELETES[@]}")"
}

function test_asks_when_a_delete_of_several_temp_folders_also_names_a_variable_a_glob_a_climb_or_a_home_path() {
  assert_same "$(printf 'ask %s\n' "${SEVERAL_TARGET_MIXES[@]}")" "$(decisions_for "${SEVERAL_TARGET_MIXES[@]}")"
}

function test_allows_a_temp_delete_that_another_command_follows() {
  assert_same "$(printf 'allow %s\n' "${FOLLOWED_TEMP_DELETES[@]}")" "$(decisions_for "${FOLLOWED_TEMP_DELETES[@]}")"
}

function test_allows_a_delete_of_a_scratch_folder_by_its_name_quoted_or_not() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_DELETES[@]}")" "$(decisions_for "${SCRATCH_DELETES[@]}")"
}

function test_allows_a_delete_of_a_scratch_folder_by_a_variable_that_stops_when_empty() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_GUARDED_DELETES[@]}")" "$(decisions_for "${SCRATCH_GUARDED_DELETES[@]}")"
}

function test_allows_a_delete_in_the_scratch_folder_by_a_variable_and_more_text_or_a_glob() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_PATTERN_DELETES[@]}")" "$(decisions_for "${SCRATCH_PATTERN_DELETES[@]}")"
}

function test_asks_the_main_session_before_a_subagent_deletes_scratch_folders_by_a_variable_or_several() {
  assert_same "$(printf 'ask %s\n' "${SUBAGENT_SCRATCH_DELETES[@]}")" "$(decisions_for "${SUBAGENT_SCRATCH_DELETES[@]}")"
}

function test_allows_a_delete_in_the_scratch_folder_by_a_plain_variable_that_can_be_empty() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_VARIABLE_DELETES[@]}")" "$(decisions_for "${SCRATCH_VARIABLE_DELETES[@]}")"
}

function test_allows_a_delete_by_a_variable_that_the_command_sets_to_a_scratch_path() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_ASSIGNED_DELETES[@]}")" "$(decisions_for "${SCRATCH_ASSIGNED_DELETES[@]}")"
}

function test_asks_when_the_command_sets_the_variable_of_a_scratch_delete_to_a_path_that_climbs_out() {
  assert_same "$(printf 'ask %s\n' "${SCRATCH_ASSIGNED_CLIMBS[@]}")" "$(decisions_for "${SCRATCH_ASSIGNED_CLIMBS[@]}")"
}

function test_asks_when_a_scratch_delete_has_a_name_that_a_parameter_expansion_or_a_command_computes() {
  assert_same "$(printf 'ask %s\n' "${SCRATCH_COMPUTED_NAMES[@]}")" "$(decisions_for "${SCRATCH_COMPUTED_NAMES[@]}")"
}

function test_allows_a_temp_delete_by_a_variable_that_stops_when_empty() {
  assert_same "$(printf 'allow %s\n' "${TEMP_GUARDED_DELETES[@]}")" "$(decisions_for "${TEMP_GUARDED_DELETES[@]}")"
}

function test_asks_when_a_temp_delete_has_a_name_that_can_be_empty() {
  assert_same "$(printf 'ask %s\n' "${TEMP_EMPTY_NAMES[@]}")" "$(decisions_for "${TEMP_EMPTY_NAMES[@]}")"
}

function test_asks_before_a_delete_of_a_whole_temp_folder() {
  assert_same "$(printf 'ask %s\n' "${TEMP_ROOT_DELETES[@]}")" "$(decisions_for "${TEMP_ROOT_DELETES[@]}")"
}

function test_asks_before_a_delete_of_the_whole_scratch_folder() {
  assert_same "$(printf 'ask %s\n' "${SCRATCH_ROOT_DELETES[@]}")" "$(decisions_for "${SCRATCH_ROOT_DELETES[@]}")"
}

function test_denies_a_dangerous_delete_after_a_temp_delete() {
  assert_same "$(printf 'deny %s\n' "${DANGER_AFTER_TEMP_DELETES[@]}")" "$(decisions_for "${DANGER_AFTER_TEMP_DELETES[@]}")"
}

function test_asks_before_a_command_that_asks_when_it_follows_a_temp_delete() {
  assert_same "$(printf 'ask %s\n' "${ASKED_AFTER_TEMP_DELETES[@]}")" "$(decisions_for "${ASKED_AFTER_TEMP_DELETES[@]}")"
}

function test_allows_a_read_subcommand_of_impeccable_after_a_temp_delete() {
  assert_same "allow rm -r /tmp/out && .pi/skills/impeccable/scripts/impeccable detect" \
    "$(decisions_for "rm -r /tmp/out && .pi/skills/impeccable/scripts/impeccable detect")"
}

function test_asks_before_a_command_that_asks_when_it_is_joined_to_the_one_before_with_no_space() {
  assert_same "$(printf 'ask %s\n' "${JOINED_ASKS[@]}")" "$(decisions_for "${JOINED_ASKS[@]}")"
}

function test_asks_before_a_folder_delete_that_is_joined_to_the_command_before_with_no_space() {
  assert_same "$(printf 'ask %s\n' "${JOINED_DELETES[@]}")" "$(decisions_for "${JOINED_DELETES[@]}")"
}

function test_denies_a_denied_git_or_keychain_command_that_is_joined_to_the_one_before_with_no_space() {
  assert_same "$(printf 'deny %s\n' "${JOINED_DENIES[@]}")" "$(decisions_for "${JOINED_DENIES[@]}")"
}

function test_allows_a_heredoc_a_quoted_string_or_a_search_that_only_names_a_guarded_command() {
  assert_same "$(printf 'allow %s\n' "${TEXT_THAT_NAMES_COMMANDS[@]}")" "$(decisions_for "${TEXT_THAT_NAMES_COMMANDS[@]}")"
}

function test_denies_a_denied_command_that_command_or_exec_runs() {
  assert_same "$(printf 'deny %s\n' "${PREFIXED_DENIES[@]}")" "$(decisions_for "${PREFIXED_DENIES[@]}")"
}

function test_asks_the_main_session_before_a_subagent_runs_a_denied_command_by_command_or_exec() {
  assert_same "$(printf 'ask %s\n' "${SUBAGENT_PREFIXED_DENIES[@]}")" "$(decisions_for "${SUBAGENT_PREFIXED_DENIES[@]}")"
}

function test_asks_before_a_command_that_asks_when_command_or_exec_runs_it() {
  assert_same "$(printf 'ask %s\n' "${PREFIXED_ASKS[@]}")" "$(decisions_for "${PREFIXED_ASKS[@]}")"
}

function test_denies_a_denied_command_when_its_name_has_a_full_path_quotes_or_a_backslash() {
  assert_same "$(printf 'deny %s\n' "${SPELLED_DENIES[@]}")" "$(decisions_for "${SPELLED_DENIES[@]}")"
}

function test_denies_a_wrapper_whose_command_is_denied_and_named_with_a_full_path_quotes_or_a_backslash() {
  assert_same "$(printf 'deny %s\n' "${SPELLED_WRAPPED_DENIES[@]}")" "$(decisions_for "${SPELLED_WRAPPED_DENIES[@]}")"
}

function test_asks_before_a_command_whose_quoted_name_the_shell_computes() {
  assert_same "$(printf 'ask %s\n' "${COMPUTED_NAMES[@]}")" "$(decisions_for "${COMPUTED_NAMES[@]}")"
}

function test_allows_an_allowed_command_when_its_name_has_a_full_path_quotes_or_a_backslash() {
  assert_same "$(printf 'allow %s\n' "${SPELLED_COMMANDS_THAT_RUN[@]}")" "$(decisions_for "${SPELLED_COMMANDS_THAT_RUN[@]}")"
}

function test_asks_before_a_command_that_asks_when_its_name_has_a_full_path_quotes_or_a_backslash() {
  assert_same "$(printf 'ask %s\n' "${SPELLED_ASKS[@]}")" "$(decisions_for "${SPELLED_ASKS[@]}")"
}

function test_denies_a_git_commit_or_stash_that_follows_a_temp_delete() {
  assert_same "$(printf 'deny %s\n' "${DENIED_AFTER_TEMP_DELETES[@]}")" "$(decisions_for "${DENIED_AFTER_TEMP_DELETES[@]}")"
}

function test_asks_when_a_temp_delete_climbs_out_of_the_temp_folder() {
  assert_same "$(printf 'ask %s\n' "${CLIMBING_DELETES[@]}")" "$(decisions_for "${CLIMBING_DELETES[@]}")"
}

function test_denies_a_temp_delete_that_climbs_to_a_folder_in_the_root() {
  assert_same "deny rm -r /tmp/../x; ls" "$(decisions_for "rm -r /tmp/../x; ls")"
}

function test_does_not_deny_for_a_later_command_that_names_a_variable_or_a_protected_folder() {
  assert_same "ask rm -rf build && echo \$?
allow rm -f out.txt; printf '%s' \"\$x\"
ask rm -rf build && cd ~
allow rm -rf /tmp/out && /usr/bin/find . -name y
ask rm -rf build && ls ~/Library/Logs
ask rm -rf Game/Library" \
    "$(decisions_for 'rm -rf build && echo $?' "rm -f out.txt; printf '%s' \"\$x\"" "rm -rf build && cd ~" \
      "rm -rf /tmp/out && /usr/bin/find . -name y" "rm -rf build && ls ~/Library/Logs" "rm -rf Game/Library")"
}

function test_asks_before_a_command_that_controls_the_user_interface() {
  assert_same "$(printf 'ask %s\n' "${UI_CONTROL[@]}")" "$(decisions_for "${UI_CONTROL[@]}")"
}

function test_allows_a_heredoc_whose_text_only_names_a_command_that_controls_the_user_interface() {
  assert_same "$(printf 'allow %s\n' "${UI_CONTROL_HEREDOCS[@]}")" "$(decisions_for "${UI_CONTROL_HEREDOCS[@]}")"
}

function test_still_allows_bash_sh_python_or_node_to_run_a_script() {
  assert_same "$(printf 'allow %s\n' "${SCRIPT_RUNS[@]}")" "$(decisions_for "${SCRIPT_RUNS[@]}")"
}

function test_asks_before_swift_runs_code() {
  assert_same "$(printf 'ask %s\n' "${SWIFT_RUNS[@]}")" "$(decisions_for "${SWIFT_RUNS[@]}")"
}

function test_asks_before_a_search_from_the_root_or_the_home_folder() {
  assert_same "$(printf 'ask %s\n' "${WIDE_SEARCHES[@]}")" "$(decisions_for "${WIDE_SEARCHES[@]}")"
}

function test_allows_an_awk_match_whose_tilde_is_no_path() {
  assert_same "$(printf 'allow %s\n' "${TILDE_OPERATORS[@]}")" "$(decisions_for "${TILDE_OPERATORS[@]}")"
}

function test_asks_before_a_search_of_the_home_folder_that_bash_c_runs() {
  assert_same "$(printf 'ask %s\n' "${WRAPPED_HOME_SEARCHES[@]}")" "$(decisions_for "${WRAPPED_HOME_SEARCHES[@]}")"
}

function test_asks_before_a_search_of_the_home_folder_spelled_with_braces() {
  assert_same "$(printf 'ask %s\n' "${BRACED_HOME_SEARCHES[@]}")" "$(decisions_for "${BRACED_HOME_SEARCHES[@]}")"
}

function test_asks_before_rg_lists_the_files_from_the_root_or_the_home_folder() {
  assert_same "$(printf 'ask %s\n' "${ROOT_FILE_LISTINGS[@]}")" "$(decisions_for "${ROOT_FILE_LISTINGS[@]}")"
}

function test_asks_before_a_read_of_a_protected_folder() {
  assert_same "$(printf 'ask %s\n' "${PROTECTED_READS[@]}")" "$(decisions_for "${PROTECTED_READS[@]}")"
}

function test_asks_before_a_read_of_a_protected_folder_that_bash_c_runs_or_rg_lists() {
  assert_same "$(printf 'ask %s\n' "${WRAPPED_PROTECTED_READS[@]}")" "$(decisions_for "${WRAPPED_PROTECTED_READS[@]}")"
}

function test_asks_before_rg_lists_the_files_of_icloud_spelled_with_a_backslash() {
  assert_same "$(printf 'ask %s\n' "${ESCAPED_ICLOUD_LISTINGS[@]}")" "$(decisions_for "${ESCAPED_ICLOUD_LISTINGS[@]}")"
}

function test_still_allows_a_read_of_a_folder_that_macos_does_not_protect() {
  assert_same "$(printf 'allow %s\n' "${NARROW_READS[@]}")" "$(decisions_for "${NARROW_READS[@]}")"
}

function test_asks_before_a_bash_read_outside_the_open_folders() {
  assert_same "ask ls ~/.cargo/registry" "$(decisions_for "ls ~/.cargo/registry")"
}

function test_asks_before_a_read_outside_the_open_folders_that_bash_c_runs() {
  assert_same "$(printf 'ask %s\n' "${WRAPPED_OUTSIDE_READS[@]}")" "$(decisions_for "${WRAPPED_OUTSIDE_READS[@]}")"
}

function test_still_allows_bash_c_when_its_paths_lie_in_the_open_folders() {
  assert_same "$(printf 'allow %s\n' "${WRAPPED_OPEN_PATHS[@]}")" "$(decisions_for "${WRAPPED_OPEN_PATHS[@]}")"
}

function test_asks_before_a_write_to_a_guarded_path_that_bash_c_runs() {
  assert_same "$(printf 'ask %s\n' "${WRAPPED_GUARDED_WRITES[@]}")" "$(decisions_for "${WRAPPED_GUARDED_WRITES[@]}")"
}

function test_allows_a_subagent_to_read_the_research_folders() {
  assert_same "$(printf 'allow %s\n' "${RESEARCH_READS[@]}")" "$(decisions_for "${RESEARCH_READS[@]}")"
}

function test_asks_before_a_write_an_edit_or_a_redirect_in_a_research_folder_outside_the_repositories() {
  assert_same "$(printf 'ask %s\n' "${GUARDED_WRITES[@]}")" "$(decisions_for "${GUARDED_WRITES[@]}")"
}

function test_allows_a_write_an_edit_or_a_redirect_through_a_link_into_a_repository() {
  assert_same "$(printf 'allow %s\n' "${LINK_WRITES[@]}")" "$(decisions_for "${LINK_WRITES[@]}")"
}

function test_still_allows_a_redirect_into_the_working_folder_a_temp_folder_or_a_repository_path() {
  assert_same "$(printf 'allow %s\n' "${REDIRECTS_THAT_RUN[@]}")" "$(decisions_for "${REDIRECTS_THAT_RUN[@]}")"
}

function test_allows_a_read_in_the_folders_of_the_tools_and_their_logs_and_caches() {
  assert_same "$(printf 'allow %s\n' "${TOOL_FOLDER_READS[@]}")" "$(decisions_for "${TOOL_FOLDER_READS[@]}")"
}

function test_asks_before_a_write_in_the_folders_of_the_tools() {
  assert_same "$(printf 'ask %s\n' "${TOOL_FOLDER_WRITES[@]}")" "$(decisions_for "${TOOL_FOLDER_WRITES[@]}")"
}

function test_allows_hc_run_rm_of_a_program_by_its_full_path() {
  assert_same "$(printf 'allow %s\n' "${HC_RUNS_BY_FULL_PATH[@]}")" "$(decisions_for "${HC_RUNS_BY_FULL_PATH[@]}")"
}

function test_denies_a_dangerous_delete_that_hc_run_rm_runs_by_a_full_path() {
  assert_same "$(printf 'deny %s\n' "${HC_RUN_DELETES[@]}")" "$(decisions_for "${HC_RUN_DELETES[@]}")"
}

function test_asks_before_hc_run_rm_runs_a_program_that_names_a_protected_folder_or_command() {
  assert_same "$(printf 'ask %s\n' "${HC_RUN_PROTECTED[@]}")" "$(decisions_for "${HC_RUN_PROTECTED[@]}")"
}

function test_allows_a_read_or_a_run_of_a_program_in_the_system_folders() {
  assert_same "$(printf 'allow %s\n' "${SYSTEM_PROGRAMS[@]}")" "$(decisions_for "${SYSTEM_PROGRAMS[@]}")"
}

function test_asks_before_a_read_of_the_folder_that_holds_the_pi_auth_file() {
  assert_same "$(printf 'ask %s\n' "${AUTH_FOLDER_READS[@]}")" "$(decisions_for "${AUTH_FOLDER_READS[@]}")"
}

function test_asks_before_a_subagent_reads_a_protected_folder_that_an_open_folder_name_matches() {
  assert_same "$(printf 'ask %s\n' "${PROTECTED_INSIDE_OPEN[@]}")" "$(decisions_for "${PROTECTED_INSIDE_OPEN[@]}")"
}

function test_asks_before_a_subagent_reads_the_config_folder_that_holds_the_gh_token() {
  assert_same "$(printf 'ask %s\n' "${GH_TOKEN_READS[@]}")" "$(decisions_for "${GH_TOKEN_READS[@]}")"
}

function test_allows_a_subagent_to_read_the_sibling_repositories_and_home_tmp() {
  assert_same "$(printf 'allow %s\n' "${WORK_READS[@]}")" "$(decisions_for "${WORK_READS[@]}")"
}

function test_allows_a_write_an_edit_or_a_redirect_in_any_repository_under_prj_or_in_home_tmp() {
  assert_same "$(printf 'allow %s\n' "${WORK_WRITES[@]}")" "$(decisions_for "${WORK_WRITES[@]}")"
}

function test_asks_before_a_write_or_a_redirect_into_home_outside_the_repositories() {
  assert_same "$(printf 'ask %s\n' "${HOME_WRITES[@]}")" "$(decisions_for "${HOME_WRITES[@]}")"
}

function test_asks_before_a_write_an_edit_or_a_redirect_to_the_pi_auth_file_by_any_path() {
  assert_same "$(printf 'ask %s\n' "${PI_AUTH_WRITES[@]}")" "$(decisions_for "${PI_AUTH_WRITES[@]}")"
}

function test_still_allows_a_write_to_the_pi_policy_its_link_or_the_pi_settings() {
  assert_same "$(printf 'allow %s\n' "${PI_FILE_WRITES[@]}")" "$(decisions_for "${PI_FILE_WRITES[@]}")"
}

function test_asks_before_tee_cp_or_sed_i_writes_into_a_research_folder_outside_the_repositories() {
  assert_same "$(printf 'ask %s\n' "${UNPROVEN_WRITES[@]}")" "$(decisions_for "${UNPROVEN_WRITES[@]}")"
}

function test_asks_before_a_write_to_the_gh_token_the_pi_auth_file_or_a_protected_folder() {
  assert_same "$(printf 'ask %s\n' "${PROTECTED_WRITES[@]}")" "$(decisions_for "${PROTECTED_WRITES[@]}")"
}

function test_allows_the_script_that_ends_leftover_processes_by_its_path() {
  assert_same "$(printf 'allow %s\n' "${END_SCRATCH_CALLS[@]}")" "$(decisions_for "${END_SCRATCH_CALLS[@]}")"
}

function test_allows_a_git_hook_by_its_path_in_any_spelling_also_in_a_subagent() {
  assert_same "$(printf 'allow %s\n' "${GIT_HOOK_RUNS[@]}")" "$(decisions_for "${GIT_HOOK_RUNS[@]}")"
}

function test_allows_a_git_hook_by_its_home_path_under_timeout_or_time() {
  assert_same "$(printf 'allow %s\n' "${TIMED_GIT_HOOK_RUNS[@]}")" "$(decisions_for "${TIMED_GIT_HOOK_RUNS[@]}")"
}

function test_still_asks_under_timeout_or_time_for_a_respelled_name_that_only_the_catch_all_rule_allows() {
  assert_same "$(printf 'ask %s\n' "${TIMED_RESPELLED_ASKS[@]}")" "$(decisions_for "${TIMED_RESPELLED_ASKS[@]}")"
}

function test_allows_a_program_in_the_scratch_folder_by_its_path_a_variable_or_a_function_also_in_a_subagent() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_PROGRAM_RUNS[@]}")" "$(decisions_for "${SCRATCH_PROGRAM_RUNS[@]}")"
}

function test_allows_a_scratch_program_that_timeout_runs_by_a_variable_that_the_command_sets() {
  assert_same "$(printf 'allow %s\n' "${TIMED_SCRATCH_PROGRAMS[@]}")" "$(decisions_for "${TIMED_SCRATCH_PROGRAMS[@]}")"
}

function test_allows_a_scratch_program_that_the_time_keyword_runs_by_a_variable_that_the_command_sets() {
  assert_same "$(printf 'allow %s\n' "${TIME_KEYWORD_SCRATCH_PROGRAMS[@]}")" "$(decisions_for "${TIME_KEYWORD_SCRATCH_PROGRAMS[@]}")"
}

function test_allows_a_scratch_program_under_two_layers_of_time_and_timeout() {
  assert_same "$(printf 'allow %s\n' "${NESTED_TIMED_SCRATCH_PROGRAMS[@]}")" "$(decisions_for "${NESTED_TIMED_SCRATCH_PROGRAMS[@]}")"
}

function test_still_asks_under_two_layers_of_time_and_timeout_when_the_command_asks() {
  assert_same "$(printf 'ask %s\n' "${NESTED_TIMED_ASKS[@]}")" "$(decisions_for "${NESTED_TIMED_ASKS[@]}")"
}

function test_denies_time_or_timeout_in_any_spelling_or_nesting_when_the_command_is_denied() {
  assert_same "$(printf 'deny %s\n' "${NESTED_TIMED_DENIES[@]}")" "$(decisions_for "${NESTED_TIMED_DENIES[@]}")"
}

function test_denies_a_command_that_the_time_keyword_runs_by_a_variable_that_the_command_sets() {
  assert_same "$(printf 'deny %s\n' "${TIME_KEYWORD_ASSIGNED_DENIES[@]}")" "$(decisions_for "${TIME_KEYWORD_ASSIGNED_DENIES[@]}")"
}

function test_denies_a_command_whose_variable_the_command_sets_also_before_a_redirect_to_dev_null() {
  assert_same "$(printf 'deny %s\n' "${ASSIGNED_DENIES_BEFORE_A_REDIRECT[@]}")" "$(decisions_for "${ASSIGNED_DENIES_BEFORE_A_REDIRECT[@]}")"
}

function test_allows_printf_to_print_text_that_looks_like_a_path() {
  assert_same "$(printf 'allow %s\n' "${PRINTED_PATHS[@]}")" "$(decisions_for "${PRINTED_PATHS[@]}")"
}

function test_still_asks_before_printf_writes_through_a_redirect_or_a_pipe_into_a_guarded_folder() {
  assert_same "$(printf 'ask %s\n' "${PRINTED_REDIRECTS[@]}")" "$(decisions_for "${PRINTED_REDIRECTS[@]}")"
}

function test_allows_a_tool_that_only_reads_to_read_a_folder_that_is_open_for_reads() {
  assert_same "$(printf 'allow %s\n' "${READ_ONLY_TOOLS[@]}")" "$(decisions_for "${READ_ONLY_TOOLS[@]}")"
}

function test_asks_when_an_option_lets_the_read_only_tool_write_a_file() {
  assert_same "$(printf 'ask %s\n' "${READ_ONLY_TOOLS_THAT_WRITE[@]}")" "$(decisions_for "${READ_ONLY_TOOLS_THAT_WRITE[@]}")"
}

function test_allows_a_read_anywhere_in_the_config_folder() {
  assert_same "$(printf 'allow %s\n' "${CONFIG_READS[@]}")" "$(decisions_for "${CONFIG_READS[@]}")"
}

function test_still_asks_before_a_write_in_the_config_folder_outside_the_linked_folders() {
  assert_same "$(printf 'ask %s\n' "${CONFIG_WRITES[@]}")" "$(decisions_for "${CONFIG_WRITES[@]}")"
}

function test_asks_before_a_read_of_a_file_that_holds_a_secret_by_any_path_or_tool() {
  assert_same "$(printf 'ask %s\n' "${SENSITIVE_READS[@]}")" "$(decisions_for "${SENSITIVE_READS[@]}")"
}

function test_asks_before_a_read_of_a_file_that_holds_a_secret_by_its_bare_name() {
  assert_same "$(printf 'ask %s\n' "${SENSITIVE_BARE_READS[@]}")" "$(decisions_for "${SENSITIVE_BARE_READS[@]}")"
}

function test_allows_a_read_of_a_public_key_or_a_file_whose_name_only_holds_tokens() {
  assert_same "$(printf 'allow %s\n' "${PUBLIC_READS[@]}")" "$(decisions_for "${PUBLIC_READS[@]}")"
}

function test_allows_printf_or_echo_to_print_text_that_names_a_command_or_a_protected_folder() {
  assert_same "$(printf 'allow %s\n' "${PRINTED_COMMANDS[@]}")" "$(decisions_for "${PRINTED_COMMANDS[@]}")"
}

function test_allows_a_script_whose_quoted_arguments_name_a_command_or_a_protected_folder() {
  assert_same "$(printf 'allow %s\n' "${SCRIPT_ARGUMENTS[@]}")" "$(decisions_for "${SCRIPT_ARGUMENTS[@]}")"
}

function test_still_asks_when_an_argument_is_a_real_path_a_ui_word_or_a_quoted_word_of_another_command() {
  assert_same "$(printf 'ask %s\n' "${SCRIPT_ARGUMENTS_THAT_ASK[@]}")" "$(decisions_for "${SCRIPT_ARGUMENTS_THAT_ASK[@]}")"
}

function test_allows_a_variable_or_an_array_to_hold_text_that_names_a_command_or_a_protected_folder() {
  assert_same "$(printf 'allow %s\n' "${ASSIGNED_TEXT[@]}")" "$(decisions_for "${ASSIGNED_TEXT[@]}")"
}

function test_allows_a_search_whose_pattern_names_a_command_or_a_protected_folder() {
  assert_same "$(printf 'allow %s\n' "${SEARCHED_TEXT[@]}")" "$(decisions_for "${SEARCHED_TEXT[@]}")"
}

function test_allows_a_search_whose_double_quoted_pattern_holds_backslash_escapes() {
  assert_same "$(printf 'allow %s\n' "${ESCAPED_SEARCHES[@]}")" "$(decisions_for "${ESCAPED_SEARCHES[@]}")"
}

function test_still_asks_before_a_search_in_a_protected_folder() {
  assert_same "$(printf 'ask %s\n' "${SEARCHED_PROTECTED_FOLDERS[@]}")" "$(decisions_for "${SEARCHED_PROTECTED_FOLDERS[@]}")"
}

function test_allows_inline_code_whose_text_names_a_delete_or_the_home_folder() {
  assert_same "$(printf 'allow %s\n' "${INLINE_CODE[@]}")" "$(decisions_for "${INLINE_CODE[@]}")"
}

function test_still_asks_before_inline_code_that_names_a_protected_folder_or_controls_the_user_interface() {
  assert_same "$(printf 'ask %s\n' "${INLINE_CODE_THAT_ASKS[@]}")" "$(decisions_for "${INLINE_CODE_THAT_ASKS[@]}")"
}

function test_allows_a_quoted_heredoc_that_feeds_an_interpreter_when_its_body_runs_as_inline_code() {
  assert_same "$(printf 'allow %s\n' "${QUOTED_HEREDOC_RUNS[@]}")" "$(decisions_for "${QUOTED_HEREDOC_RUNS[@]}")"
}

function test_still_asks_before_a_heredoc_whose_body_or_line_asks_or_that_is_not_quoted() {
  assert_same "$(printf 'ask %s\n' "${QUOTED_HEREDOC_ASKS[@]}")" "$(decisions_for "${QUOTED_HEREDOC_ASKS[@]}")"
}

function test_denies_a_quoted_heredoc_whose_body_or_line_holds_a_denied_command() {
  assert_same "$(printf 'deny %s\n' "${QUOTED_HEREDOC_DENIES[@]}")" "$(decisions_for "${QUOTED_HEREDOC_DENIES[@]}")"
}

function test_allows_a_shell_program_whose_sed_script_only_prints_lines() {
  assert_same "$(printf 'allow %s\n' "${SED_SCRIPT_PROGRAMS[@]}")" "$(decisions_for "${SED_SCRIPT_PROGRAMS[@]}")"
}

function test_still_asks_when_sed_in_a_shell_program_reads_a_file_outside_the_open_folders() {
  assert_same "$(printf 'ask %s\n' "${SED_SCRIPT_OUTSIDE_READS[@]}")" "$(decisions_for "${SED_SCRIPT_OUTSIDE_READS[@]}")"
}

function test_allows_a_shell_program_with_a_loop_a_condition_or_a_function_when_each_command_and_path_runs() {
  assert_same "$(printf 'allow %s\n' "${SHELL_PROGRAMS_WITH_CONSTRUCTS[@]}")" "$(decisions_for "${SHELL_PROGRAMS_WITH_CONSTRUCTS[@]}")"
}

function test_still_asks_when_such_a_program_holds_a_command_or_a_path_that_asks_or_a_cd() {
  assert_same "$(printf 'ask %s\n' "${SHELL_PROGRAMS_WITH_CONSTRUCTS_THAT_ASK[@]}")" "$(decisions_for "${SHELL_PROGRAMS_WITH_CONSTRUCTS_THAT_ASK[@]}")"
}

function test_still_denies_printed_text_that_a_deny_rule_matches() {
  assert_same "$(printf 'deny %s\n' "${PRINTED_DENIES[@]}")" "$(decisions_for "${PRINTED_DENIES[@]}")"
}

function test_gives_a_scratch_program_the_deny_of_the_command_whose_name_it_has() {
  assert_same "$(printf 'deny %s\n' "${SCRATCH_PROGRAMS_NAMED_AS_DENIES[@]}")" "$(decisions_for "${SCRATCH_PROGRAMS_NAMED_AS_DENIES[@]}")"
}

function test_asks_before_a_scratch_program_named_as_a_command_that_asks_or_that_a_subagent_cannot_judge() {
  assert_same "$(printf 'ask %s\n' "${SCRATCH_PROGRAMS_NAMED_AS_ASKS[@]}")" "$(decisions_for "${SCRATCH_PROGRAMS_NAMED_AS_ASKS[@]}")"
}

function test_asks_before_a_program_whose_path_climbs_out_of_the_scratch_folder() {
  assert_same "$(printf 'ask %s\n' "${SCRATCH_PROGRAM_CLIMBS[@]}")" "$(decisions_for "${SCRATCH_PROGRAM_CLIMBS[@]}")"
}

function test_asks_before_a_program_whose_path_climbs_out_of_the_git_hooks_folder_or_lies_in_another_one() {
  assert_same "$(printf 'ask %s\n' "${GIT_HOOK_CLIMBS[@]}")" "$(decisions_for "${GIT_HOOK_CLIMBS[@]}")"
}

function test_asks_before_kill_pkill_or_killall_also_after_the_script() {
  assert_same "$(printf 'ask %s\n' "${PROCESS_SIGNALS[@]}")" "$(decisions_for "${PROCESS_SIGNALS[@]}")"
}

function test_allows_a_pkill_of_the_processes_in_a_scratch_folder() {
  assert_same "$(printf 'allow %s\n' "${SCRATCH_PKILLS[@]}")" "$(decisions_for "${SCRATCH_PKILLS[@]}")"
}

function test_allows_a_pkill_of_the_processes_in_a_work_folder_of_tests_run() {
  assert_same "$(printf 'allow %s\n' "${WORK_FOLDER_PKILLS[@]}")" "$(decisions_for "${WORK_FOLDER_PKILLS[@]}")"
}

function test_allows_a_pkill_of_a_tmux_server_on_a_socket_of_tests_run() {
  assert_same "$(printf 'allow %s\n' "${SOCKET_PKILLS[@]}")" "$(decisions_for "${SOCKET_PKILLS[@]}")"
}

function test_asks_before_a_pkill_of_scratch_processes_with_another_command_in_the_line() {
  assert_same "$(printf 'ask %s\n' "${CHAINED_PKILLS[@]}")" "$(decisions_for "${CHAINED_PKILLS[@]}")"
}

function test_asks_before_a_pkill_that_holds_a_second_pattern() {
  assert_same "$(printf 'ask %s\n' "${SECOND_PATTERN_PKILLS[@]}")" "$(decisions_for "${SECOND_PATTERN_PKILLS[@]}")"
}

function test_asks_before_a_pkill_whose_pattern_climbs_out_of_the_folder() {
  assert_same "$(printf 'ask %s\n' "${CLIMBING_PKILLS[@]}")" "$(decisions_for "${CLIMBING_PKILLS[@]}")"
}

function test_asks_before_a_pkill_of_every_process_in_the_scratch_folder() {
  assert_same "$(printf 'ask %s\n' "${SCRATCH_ROOT_PKILLS[@]}")" "$(decisions_for "${SCRATCH_ROOT_PKILLS[@]}")"
}

function test_asks_before_a_pkill_whose_pattern_holds_a_redirect_sign() {
  assert_same "$(printf 'ask %s\n' "${REDIRECT_SIGN_PKILLS[@]}")" "$(decisions_for "${REDIRECT_SIGN_PKILLS[@]}")"
}

function test_allows_a_tmux_server_stop_on_a_socket_name_of_a_test() {
  assert_same "$(printf 'allow %s\n' "${TEST_SERVER_STOPS[@]}")" "$(decisions_for "${TEST_SERVER_STOPS[@]}")"
}

function test_allows_a_tmux_server_stop_on_a_socket_path_in_a_test_or_temp_folder() {
  assert_same "$(printf 'allow %s\n' "${TEST_SOCKET_PATH_STOPS[@]}")" "$(decisions_for "${TEST_SOCKET_PATH_STOPS[@]}")"
}

function test_asks_before_a_stop_of_any_other_tmux_server_or_session() {
  assert_same "$(printf 'ask %s\n' "${OTHER_SERVER_STOPS[@]}")" "$(decisions_for "${OTHER_SERVER_STOPS[@]}")"
}

function test_asks_before_any_tmux_command_on_the_default_server_by_name() {
  assert_same "$(printf 'ask %s\n' "${DEFAULT_SERVER_COMMANDS[@]}")" "$(decisions_for "${DEFAULT_SERVER_COMMANDS[@]}")"
}

function test_asks_before_a_tmux_server_stop_whose_socket_climbs_out_of_the_folder() {
  assert_same "$(printf 'ask %s\n' "${CLIMBING_SERVER_STOPS[@]}")" "$(decisions_for "${CLIMBING_SERVER_STOPS[@]}")"
}

function test_asks_before_a_tmux_server_stop_with_another_command_or_word_in_the_line() {
  assert_same "$(printf 'ask %s\n' "${CHAINED_SERVER_STOPS[@]}")" "$(decisions_for "${CHAINED_SERVER_STOPS[@]}")"
}

function test_allows_a_test_server_command_beside_commands_that_each_run_alone() {
  assert_same "$(printf 'allow %s\n' "${TEST_SERVER_BESIDE_COMMANDS_THAT_RUN[@]}")" \
    "$(decisions_for "${TEST_SERVER_BESIDE_COMMANDS_THAT_RUN[@]}")"
}

function test_allows_a_stop_of_test_processes_after_a_redirect_a_cd_or_a_command_that_runs() {
  assert_same "$(printf 'allow %s\n' "${TEST_STOPS_BESIDE_ANOTHER_COMMAND[@]}")" "$(decisions_for "${TEST_STOPS_BESIDE_ANOTHER_COMMAND[@]}")"
}

function test_allows_a_tmux_command_on_a_test_server_by_socket_name_or_path() {
  assert_same "$(printf 'allow %s\n' "${TEST_SERVER_COMMANDS[@]}")" "$(decisions_for "${TEST_SERVER_COMMANDS[@]}")"
}

function test_asks_before_a_tmux_command_with_no_socket_name_or_path() {
  assert_same "$(printf 'ask %s\n' "${PLAIN_TMUX_COMMANDS[@]}")" "$(decisions_for "${PLAIN_TMUX_COMMANDS[@]}")"
}

function test_asks_before_a_tmux_command_with_no_socket_after_another_command_or_a_prefix() {
  assert_same "$(printf 'ask %s\n' "${LATER_PLAIN_TMUX_COMMANDS[@]}")" "$(decisions_for "${LATER_PLAIN_TMUX_COMMANDS[@]}")"
}

function test_allows_a_tmux_command_that_only_reads_the_server_of_the_user() {
  assert_same "$(printf 'allow %s\n' "${READ_ONLY_TMUX_COMMANDS[@]}")" "$(decisions_for "${READ_ONLY_TMUX_COMMANDS[@]}")"
}

function test_asks_before_a_tmux_read_that_runs_a_shell_command_or_a_second_tmux_command() {
  assert_same "$(printf 'ask %s\n' "${TMUX_READS_THAT_RUN_MORE[@]}")" "$(decisions_for "${TMUX_READS_THAT_RUN_MORE[@]}")"
}

function test_asks_before_a_bare_tmux_between_two_separators_later_in_the_line() {
  assert_same "$(printf 'ask %s\n' "${BARE_TMUX_BETWEEN_SEPARATORS[@]}")" "$(decisions_for "${BARE_TMUX_BETWEEN_SEPARATORS[@]}")"
}

function test_still_allows_a_command_on_a_path_with_tmux_in_it() {
  assert_same "$(printf 'allow %s\n' "${TMUX_PATHS[@]}")" "$(decisions_for "${TMUX_PATHS[@]}")"
}

function test_allows_a_brew_command_that_only_reads() {
  assert_same "$(printf 'allow %s\n' "${READ_ONLY_BREWS[@]}")" "$(decisions_for "${READ_ONLY_BREWS[@]}")"
}

function test_still_asks_before_any_other_brew_command_also_beside_one_that_only_reads() {
  assert_same "$(printf 'ask %s\n' "${CHANGING_BREWS[@]}")" "$(decisions_for "${CHANGING_BREWS[@]}")"
}

function test_reports_pi_as_blocked_while_an_ask_waits_for_the_user() {
  assert_same "blocked status trash build" "$(decisions_for "status trash build")"
}

# Prints "<decision> <command>" for each argument, from the decisions of
# set_up_before_script.
decisions_for() {
  local wanted encoded
  for wanted in "$@"; do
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
