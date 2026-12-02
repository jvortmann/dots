#!/bin/bash

# Prints the theme mode in the config file that deltoids reads under the HOME
# $1. A file that is not valid TOML prints an error, as deltoids then ignores
# it and runs on auto. A file with no mode prints auto, the default of
# deltoids.
deltoids_mode() {
  python3 -c 'import sys, tomllib; print(tomllib.load(open(sys.argv[1], "rb")).get("theme", {}).get("mode", "auto"))' \
    "$1/.config/deltoids/config.toml" 2>&1
}
