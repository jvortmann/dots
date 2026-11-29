#!/bin/bash

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"

# The extension reads config.json, and the link makes it read the policy file.
# So a change to the policy goes into pi/permissions.jsonc.
function test_the_config_of_the_permission_extension_is_a_link_to_the_policy_file() {
  assert_same "../../permissions.jsonc" "$(readlink "$ROOT/pi/extensions/pi-permission-system/config.json")"
}

# Version 46 of the extension no longer reads a file with the old name. It
# shows a notice at each start that tells the user to move its settings.
function test_no_file_in_the_agent_folder_has_the_old_policy_name() {
  local old="$ROOT/pi/pi-permissions.jsonc"
  assert_same "missing" "$([[ -e $old || -L $old ]] && echo present || echo missing)"
}
