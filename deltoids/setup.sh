#!/bin/bash
echo; echo ">> Configuring deltoids"

# The file, and not the folder: deltoids only reads its config, and a folder
# link would also show this script in the config folder.
config=~/.config/deltoids
# An earlier setup linked the folder to a copy of the config in
# ~/.local/state/dots. This removes only that link.
[[ $(readlink "$config") == "$HOME/.local/state/dots/deltoids" ]] && rm -v "$config"
if [[ -d $config && $(readlink "$config/config.toml") != "$HOME/.dots/deltoids/config.toml" ]]; then
  backup=$config.pre-dots
  [[ -e $backup ]] && backup+="-$(date +%Y%m%d%H%M%S)"
  mv -v "$config" "$backup"
fi
mkdir -p "$config"
ln -sfnv ~/.dots/deltoids/config.toml "$config/config.toml"
