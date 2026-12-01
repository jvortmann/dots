#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CONFIG="$ROOT/deltoids/config.toml"

function set_up() {
  [[ -f $CONFIG ]] || bashunit::fail "missing the file under test: $CONFIG"
}

function test_the_config_parses_and_sets_a_theme_mode_that_deltoids_accepts() {
  assert_matches '^(light|dark|auto)$' "$(theme_mode)"
}

theme_mode() {
  python3 - "$CONFIG" <<'EOF'
import sys, tomllib
with open(sys.argv[1], "rb") as f:
    print(tomllib.load(f).get("theme", {}).get("mode", ""))
EOF
}
