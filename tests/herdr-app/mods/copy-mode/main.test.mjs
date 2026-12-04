import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeModules, NEXT_COMMAND } from "../fake-modules.mjs";

// A fake herdr. Each test sets globalThis.app with the focus, the terminals,
// the commands, and a list of the hc and exec calls. Under a check, the
// default, the mod starts no warm nvim, so each hc call ends an nvim.
const herdr = `
  const app = () => globalThis.app;
  export const focused = () => app().focus;
  export const terminals = () => app().terminals;
  export const hc = async (args) => { app().hc.push(args); return { code: 0, stdout: '{"address":"t10"}', stderr: "" }; };
  export const exec = async (command, args) => { app().exec.push([command, ...args]); return { code: 0, stdout: "", stderr: "" }; };
  export const run = (name, args) => { if (name === "terminal.show") app().focus = { ...app().focus, shown: args.terminal }; };
  export const notify = (note) => app().notes.push(note.body);
  export const checking = () => app().checking ?? true, theme = () => ({});
  export const appHome = () => "/app", home = () => "/home";
  ${NEXT_COMMAND}
`;
fakeModules({ herdr, "gpui-kit": "export class View {}; export const div = () => ({ size_full: () => null });" });
const { default: CopyMode } = await import("../../../../herdr-app/mods/copy-mode/main.js");

const cx = { spawn: (task) => task(cx), sleep: () => new Promise(() => {}) };
const warm = (address, server) => ({ address, state: "live", labels: { "copy-mode.standby": server } });
// The fakes answer at once, so one turn of the event loop runs every step that
// can run.
const turn = () => new Promise((end) => setImmediate(end));
// Gives globalThis.app a new app with the fields given. Copy mode opens in the
// pane p1, which shows the terminal t7.
const newApp = (fields) => {
  const focus = { terminal: "t7", pane: "p1", shown: null };
  globalThis.app = { focus, terminals: [], hc: [], exec: [], notes: [], commands: [], waiting: () => {}, ...fields };
};

test("ends the nvim of copy mode once pane.focus shows the source in its pane again", async () => {
  newApp({ terminals: [warm("t9", "/run/nvim.0")] });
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

test("an open starts the next warm nvim once it takes one", async () => {
  newApp({ terminals: [warm("t9", "/run/nvim.0")], checking: false });
  const mode = new CopyMode();
  mode.init({}, cx);
  await mode.open(cx);

  assert.deepEqual(globalThis.app.hc.map((args) => args[0]), ["run"]);
});

test("an open that finds no warm nvim starts one at once", async () => {
  newApp({ commands: ["open"], checking: false });
  new CopyMode().init({}, cx);
  await turn();

  assert.deepEqual(globalThis.app.hc.map((args) => args[0]), ["run"]);
});

test("a second open while the first waits for a warm nvim opens copy mode once, with no error", async () => {
  newApp({ commands: ["open", "open"] });
  const limit = Promise.withResolvers();
  const timed = { spawn: (task) => task(timed), sleep: () => limit.promise };
  new CopyMode().init({}, timed);
  await turn();

  globalThis.app.terminals = [warm("t9", "/run/nvim.0")];
  globalThis.app.send?.("ready");
  await turn();
  limit.resolve();
  await turn();

  assert.deepEqual(
    { opens: globalThis.app.exec.map((call) => call.slice(0, 3)), notes: globalThis.app.notes },
    { opens: [["nvim", "--server", "/run/nvim.0"]], notes: [] },
  );
});

test("an open that waits for a warm nvim goes on once that nvim says it is ready", async () => {
  newApp({ commands: ["open"] });
  new CopyMode().init({}, cx);
  await turn();

  globalThis.app.terminals = [warm("t9", "/run/nvim.0")];
  globalThis.app.send?.("ready");
  await turn();

  assert.deepEqual(globalThis.app.exec.map((call) => call.slice(0, 3)), [["nvim", "--server", "/run/nvim.0"]]);
});
