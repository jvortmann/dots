import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeModules } from "../fake-modules.mjs";

// A fake herdr records each hc call in globalThis.app.hc. Each test sets a new
// app, so the fake reads it at each call.
const herdr = `
  const app = () => globalThis.app;
  export const checking = () => app().checking;
  export const hc = (args) => { app().hc.push(args); return Promise.resolve(app().machines); };
  export const agents = () => [], panes = () => [], spaces = () => [], terminals = () => [], shared = () => null;
  export const run = () => null, theme = () => ({}), props = () => null, closeOverlay = () => {}, openOverlay = () => {}, setShared = () => {};
`;
const element = "() => new Proxy({}, { get: (_, m) => (m === 'then' ? undefined : () => element()) })";
fakeModules({
  herdr,
  "gpui-kit": `const element = ${element}; export class View {}; export const div = element, svg = element, image = element;`,
  "gpui-base": `
    const element = ${element};
    export const v_flex = element, h_flex = element, Input = { new: element }, Scrollbar = { new: element };
    export const InputState = { new: () => ({ on: () => {}, focus: () => {}, value: () => "" }) };
    export const ScrollHandle = { new: () => ({}) };
  `,
});
const { default: Picker } = await import("../../../../herdr-app/mods/recent-picker/main.js");

const MACHINES = { code: 0, stdout: JSON.stringify({ machines: [{ name: "m1", state: "connected", temporary: false }] }) };

test("a check of the picker runs no hc", async () => {
  const app = await pickerOpened(true);
  assert.deepEqual(app.hc, []);
});

test("outside a check the picker offers a new space on each connected machine", async () => {
  const app = await pickerOpened(false);
  assert.deepEqual(app.picker.rows().filter((r) => r.kind === "space").map((r) => r.machine), [null, "m1"]);
});

// Opens the picker, and waits for the tasks that its init starts. It gives the
// app with the hc calls and the picker.
async function pickerOpened(checking) {
  globalThis.app = { checking, hc: [], machines: MACHINES };
  const tasks = [];
  const cx = { spawn: (task) => tasks.push(task(cx)), timer: { after: () => {} }, focus_handle: () => ({}), notify: () => {} };
  globalThis.app.picker = new Picker();
  globalThis.app.picker.init({}, cx);
  await Promise.all(tasks);
  return globalThis.app;
}
