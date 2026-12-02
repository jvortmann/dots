import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const keys = JSON.parse(readFileSync(new URL("../../herdr-app/keys.json", import.meta.url), "utf8"));

test("ctrl-a g runs the Changes command of the tab bar", () => {
  assert.equal(keys.global["ctrl-a g"], "tab-bar.changes");
});
