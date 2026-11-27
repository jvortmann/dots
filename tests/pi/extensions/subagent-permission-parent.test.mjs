import assert from "node:assert/strict";
import { test } from "node:test";
import subagentPermissionParent from "../../../pi/extensions/subagent-permission-parent.ts";

const KEY = "PI_SUBAGENT_PARENT_SESSION";

// A pi started from bash inherits the value of the pi that started bash.
test("each start of a session with a UI names that session as the parent", (t) => {
  assert.equal(parentAfter(t, "bash-parent", [{ ui: true, id: "first" }, { ui: true, id: "new-session" }]), "new-session");
});

// pi-subagents starts each subagent in the process of the main session.
test("a subagent keeps the main session as the parent", (t) => {
  assert.equal(parentAfter(t, undefined, [{ ui: true, id: "main" }, { ui: false, id: "child" }]), "main");
});

test("a session with no UI names no parent", (t) => {
  assert.equal(parentAfter(t, undefined, [{ ui: false, id: "child" }]), undefined);
});

// Loads the extension with the inherited value of the variable, or with no
// value for undefined. Starts one session for each item, with a UI when ui is
// true. Returns the value of the variable after the last start.
function parentAfter(t, inherited, sessions) {
  const before = process.env[KEY];
  t.after(() => {
    if (before === undefined) delete process.env[KEY];
    else process.env[KEY] = before;
  });
  if (inherited === undefined) delete process.env[KEY];
  else process.env[KEY] = inherited;
  const handlers = {};
  subagentPermissionParent({ on: (name, handler) => { handlers[name] = handler; } });
  for (const { ui, id } of sessions) {
    handlers.session_start?.({ type: "session_start" }, { hasUI: ui, sessionManager: { getSessionId: () => id } });
  }
  return process.env[KEY];
}
