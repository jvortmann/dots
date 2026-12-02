#!/bin/bash
echo; echo ">> Configuring deltoids"

state=~/.local/state/dots
mode=dark
[[ $(cat "$state/theme" 2> /dev/null) == light ]] && mode=light
mkdir -p "$state/deltoids" ~/.config/
sed -E "s/^mode = .*/mode = \"$mode\"/" ~/.dots/deltoids/config.toml > "$state/deltoids/config.toml"

if [[ -d ~/.config/deltoids && ! -L ~/.config/deltoids ]]; then
  backup=~/.config/deltoids.pre-dots
  [[ -e $backup ]] && backup+="-$(date +%Y%m%d%H%M%S)"
  mv -v ~/.config/deltoids "$backup"
fi
ln -sfnv "$state/deltoids" ~/.config/deltoids
