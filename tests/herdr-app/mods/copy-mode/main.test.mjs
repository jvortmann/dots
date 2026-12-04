import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeModules } from "../fake-modules.mjs";

// A fake herdr. Each test sets globalThis.app with the focus, the terminals and
// a list of the hc calls. Under a check the mod starts no warm nvim, so each hc
// call ends an nvim.
const herdr = `
  const app = () => globalThis.app;
  export const focused = () => app().focus;
  export const terminals = () => app().terminals;
  export const hc = async (args) => { app().hc.push(args); return { code: 0, stdout: "", stderr: "" }; };
  export const exec = async () => ({ code: 0, stdout: "", stderr: "" });
  export const checking = () => true, run = () => null, theme = () => ({}), notify = () => null;
  export const appHome = () => "/app", home = () => "/home", nextCommand = () => new Promise(() => {});
`;
fakeModules({ herdr, "gpui-kit": "export class View {}; export const div = () => ({ size_full: () => null });" });
const { default: CopyMode } = await import("../../../../herdr-app/mods/copy-mode/main.js");

const cx = { spawn: (task) => task(cx), sleep: () => new Promise(() => {}) };

test("ends the nvim of copy mode once pane.focus shows the source in its pane again", async () => {
  globalThis.app = {
    focus: { terminal: "t7", pane: "p1", shown: null },
    terminals: [{ address: "t9", state: "live", labels: { "copy-mode.standby": "/run/nvim.0" } }],
    hc: [],
  };
  const mode = new CopyMode();
  mode.init({}, cx);
  await mode.open(cx);

  globalThis.app.focus = { terminal: "t7", pane: "p1", shown: "t9" };
  mode.render(cx);
  const whileShown = [...globalThis.app.hc];
  globalThis.app.focus = { terminal: "t7", pane: "p1", shown: null };
  mode.render(cx);

  assert.deepEqual({ whileShown, afterFocus: globalThis.app.hc }, { whileShown: [], afterFocus: [["kill", "t9"]] });
});
