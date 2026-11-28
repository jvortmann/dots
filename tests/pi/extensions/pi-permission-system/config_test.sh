#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"

# The settings window of the extension replaces config.json with a plain file.
# So a change to the policy goes into pi/permissions.jsonc.
function test_the_config_of_the_permission_extension_is_a_link_to_the_policy_file() {
  assert_same "../../permissions.jsonc" "$(readlink "$ROOT/pi/extensions/pi-permission-system/config.json")"
}

# The extension reads pi/pi-permissions.jsonc as an old policy. It then shows a
# warning at each start and loads the policy a second time.
function test_no_file_in_the_agent_folder_has_the_old_policy_name() {
  local old="$ROOT/pi/pi-permissions.jsonc"
  assert_same "missing" "$([[ -e $old || -L $old ]] && echo present || echo missing)"
}
