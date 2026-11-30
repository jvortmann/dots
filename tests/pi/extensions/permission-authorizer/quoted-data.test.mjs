import assert from "node:assert/strict";
import { test } from "node:test";
import { skip, decide, commandAsk } from "./fixtures.mjs";

// A policy that asks for each text that names the Pictures folder.
const PICTURES = { checkPermission: (_surface, value) => ({ state: value.includes("Pictures") ? "ask" : "allow" }) };

test("a search keeps the ask of the path after a double-quoted pattern with backslash escapes", { skip }, () => {
  const command = `rg -n "a\\"b" '/Users/someone/Pictures' x`;
  assert.deepEqual(decide(commandAsk(command, command, "*/Users/*/Pictures*"), PICTURES), { kind: "defer" });
});
