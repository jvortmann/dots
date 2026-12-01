import assert from "node:assert/strict";
import { test } from "node:test";
import { tabNumber } from "../../../../herdr-app/mods/recent-picker/tab-number.js";

test("a tab shows the number that the tab bar keeps for it", () => {
  const numbers = { s1: { t1: 1, t3: 2 }, s2: { t3: 4 } };
  assert.equal(tabNumber(numbers, { id: "s1" }, { id: "t3" }), 2);
});

test("a tab in a space that the tab bar has not numbered yet shows no number", () => {
  assert.equal(tabNumber({ s1: { t1: 1 } }, { id: "s2" }, { id: "u1" }), undefined);
});

test("before the tab bar keeps any numbers, a tab shows no number", () => {
  assert.equal(tabNumber(undefined, { id: "s1" }, { id: "t1" }), undefined);
});
