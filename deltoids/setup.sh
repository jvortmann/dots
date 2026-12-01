#!/bin/bash
echo; echo ">> Configuring deltoids"

mkdir -p ~/.config/
if [[ -d ~/.config/deltoids && ! -L ~/.config/deltoids ]]; then
  backup=~/.config/deltoids.pre-dots
  [[ -e $backup ]] && backup+="-$(date +%Y%m%d%H%M%S)"
  mv -v ~/.config/deltoids "$backup"
fi
ln -sfnv ~/.dots/deltoids ~/.config/deltoids
