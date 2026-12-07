#!/bin/bash
echo; echo ">> Configuring deltoids"

# A real file or folder, or a link of the user, goes to a backup. The link
# replaces a link to dots, to the old copy in ~/.local/state/dots, or to a
# path that is gone.
config=~/.config/deltoids
target=$(readlink "$config")
if [[ -e $config && $target != "$HOME/.dots/deltoids" && $target != "$HOME/.local/state/dots/deltoids" ]]; then
  backup=$config.pre-dots
  [[ -e $backup ]] && backup+="-$(date +%Y%m%d%H%M%S)"
  mv -v "$config" "$backup"
fi
mkdir -p ~/.config/
ln -sfnv ~/.dots/deltoids "$config"
