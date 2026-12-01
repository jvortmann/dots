#!/bin/bash
echo; echo ">> Configuring git"

echo; echo ">> Setting symlinks for the git programs in ~/.local/bin"
mkdir -p ~/.local/bin
for program in ~/.dots/git/bin/*; do
  ln -sfnv "$program" ~/.local/bin/"${program##*/}"
done
