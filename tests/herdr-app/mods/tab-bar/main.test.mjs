import assert from "node:assert/strict";
import { test } from "node:test";
import { importWithFakeKit } from "./fake-gpui-kit.mjs";
import { fakeModules, NEXT_COMMAND } from "../fake-modules.mjs";

const SWAP = 'exec ["zsh",["-c","source ~/.dots/zsh/conf/plugins/theme.zsh; swap-theme"],{"timeout":5000}]';

// A fake herdr records each call of the mod in globalThis.app. Each test sets
// a new app, so the fake reads it at each call.
const herdr = `
  const app = () => globalThis.app;
  const record = (name) => (...args) => { app().calls.push(name + " " + JSON.stringify(args)); return name === "exec" ? app().exec(...args) : null; };
  export const exec = record("exec");
  export const run = record("run");
  export const notify = record("notify");
  export const checking = () => true;
  export const props = () => null;
  ${NEXT_COMMAND}
  export const spaces = () => app().spaces ?? [], panes = () => app().panes ?? [], focused = () => app().focused ?? null;
  export const agents = () => [], terminals = () => [], theme = () => ({ border: "#073642" }),
    openOverlay = () => {}, closeOverlay = () => {}, window = () => null, shared = () => null, setShared = () => {},
    hc = () => {}, appHome = () => "", readTextFile = () => "", writeTextFile = () => {}, layout = () => null;
`;
// Each element records its id in app.ids, and its click in app.clicks under
// that id. An element with a text color also records its id in app.colored.
const base = `
  const element = () => {
    let id;
    const self = new Proxy({}, {
      get: (_, method) => {
        if (typeof method === "symbol" || method === "then") return undefined;
        if (method === "when") return (yes, build) => (yes ? build(self) : self);
        if (method === "id") return (name) => { id = name; globalThis.app.ids.push(name); return self; };
        if (method === "on_click") return (click) => { globalThis.app.clicks[id] = click; return self; };
        if (method === "text_color") return () => { globalThis.app.colored.push(id); return self; };
        return () => self;
      },
    });
    return self;
  };
  export const h_flex = element, v_flex = element, Input = {}, InputState = {};
`;
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
fakeModules({ herdr, "gpui-base": base });
const { default: TabBar } = await importWithFakeKit("../../../../herdr-app/mods/tab-bar/main.js");

test("swap-theme runs the swap-theme function of zsh for at most 5 seconds", async () => {
  assert.equal(await callsOf("swap-theme"), SWAP);
});

test("a theme swap that exits with an error shows its message", async () => {
  const failed = () => Promise.resolve({ code: 127, stdout: "", stderr: "zsh:1: command not found: swap-theme\n" });
  assert.equal(
    await callsOf("swap-theme", failed),
    [SWAP, 'notify [{"title":"Theme swap failed","body":"zsh:1: command not found: swap-theme","level":"error"}]'].join("\n"),
  );
});

test("a theme swap that exits with an error and no message shows its exit code", async () => {
  const failed = () => Promise.resolve({ code: 1, stdout: "", stderr: "" });
  assert.equal(
    await callsOf("swap-theme", failed),
    [SWAP, 'notify [{"title":"Theme swap failed","body":"swap-theme exited with code 1","level":"error"}]'].join("\n"),
  );
});

test("a theme swap that cannot run shows the error and the next key still works", async () => {
  const failed = 'notify [{"title":"Theme swap failed","body":"timed out","level":"error"}]';
  assert.equal(await callsOf("swap-theme swap-theme", () => Promise.reject(new Error("timed out"))), [SWAP, failed, SWAP, failed].join("\n"));
});

test("a click on Changes in a repo opens deltoids in a new tab at the git root of the focused pane", async () => {
  const app = await drawnIn("/repo/src", { code: 0, stdout: "/repo\n", stderr: "" });
  app.clicks["tm-changes"]();
  assert.equal(
    app.calls.join("\n"),
    [
      'exec ["git",["rev-parse","--show-toplevel"],{"cwd":"/repo/src","on":null}]',
      'exec ["sh",["-c","exec \\"${SHELL:-/bin/sh}\\" -lic \\"command -v deltoids\\""],{"on":null}]',
      "draw",
      "draw",
      'run ["tab.new",{"name":"deltoids","folder":"/repo","argv":["exec","deltoids"]}]',
    ].join("\n"),
  );
});

test("the bar hides the Changes button while the focused pane is in a folder outside git", async () => {
  const app = await drawnIn("/tmp", { code: 128, stdout: "", stderr: "fatal: not a git repository\n" });
  assert.equal(app.ids.includes("tm-changes"), false);
});

test("the bar hides the Changes button in a repo on a machine where the login shell does not find deltoids", async () => {
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" }, { found: false });
  assert.equal(app.ids.includes("tm-changes"), false);
});

test("a click on Changes with a focused terminal block of another machine opens deltoids in a space on that machine", async () => {
  const mini = { id: "s2", name: "mini", active: false, machine: "mini", folder: "", tabs: [] };
  const app = await drawnIn("/srv/repo", { code: 0, stdout: "/srv/repo\n", stderr: "" }, { block: "mini/t4", others: [mini] });
  app.clicks["tm-changes"]();
  assert.equal(app.calls.at(-1), 'run ["tab.new",{"name":"deltoids","space":"s2","folder":"/srv/repo","argv":["exec","deltoids"]}]');
});

test("the Changes button is bright while the space on the machine of a focused terminal block has a deltoids tab", async () => {
  const mini = { id: "s2", name: "mini", active: false, machine: "mini", folder: "", tabs: [{ id: "t9", index: 1, name: "deltoids", named: true, active: true }] };
  const app = await drawnIn("/srv/repo", { code: 0, stdout: "/srv/repo\n", stderr: "" }, { block: "mini/t4", others: [mini] });
  assert.equal(app.colored.includes("tm-changes"), true);
});

test("a click on Changes while the shown space has a deltoids tab closes it", async () => {
  const deltoids = { id: "t2", index: 2, name: "deltoids", named: true, active: false };
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" }, { more: [deltoids] });
  app.clicks["tm-changes"]();
  assert.equal(app.calls.at(-1), 'run ["tab.close",{"id":"t2"}]');
});

// Draws the bar with the focused pane in the folder. It draws the bar again
// after git gives the result. It gives the app with the calls and the elements.
async function drawnIn(cwd, git, { more = [], found = true, block = null, others = [] } = {}) {
  const tabs = [{ id: "t1", index: 1, name: "1", named: false, active: true }, ...more];
  globalThis.app = {
    commands: [], calls: [], ids: [], clicks: {}, colored: [], waiting: () => {},
    exec: (command) => Promise.resolve(command === "git" ? git : { code: found ? 0 : 1, stdout: "", stderr: "" }),
    spaces: [{ id: "s1", name: "dots", active: true, machine: null, folder: "/home", tabs }, ...others],
    panes: [{ pane: "p1", tab: "t1", cwd, focused: true }],
    focused: block ? { space: "s1", tab: "t1", pane: null, terminal: block, cwd } : { space: "s1", tab: "t1", pane: "p1", cwd },
  };
  const cx = { spawn: (task) => Promise.resolve(task(cx)), timer: { after: () => {} }, notify: () => globalThis.app.calls.push("draw") };
  const bar = new TabBar();
  bar.init({}, cx);
  bar.render(cx);
  await new Promise((done) => setImmediate(done));
  globalThis.app.ids = [];
  bar.render(cx);
  return globalThis.app;
}

// Gives each call that the bar makes to the app for the commands. Each exec
// gives the result of exec. The calls are ready when the bar asks for the
// command after the last one, or when its command loop stops.
function callsOf(commands, exec = () => Promise.resolve({ code: 0, stdout: "", stderr: "" })) {
  return new Promise((done) => {
    globalThis.app = { commands: commands.split(" "), calls: [], exec, waiting: () => done(globalThis.app.calls.join("\n")) };
    const stopped = (error) => done([...globalThis.app.calls, `stopped ${error.message}`].join("\n"));
    const cx = { spawn: (task) => Promise.resolve(task(cx)).catch(stopped), timer: { after: () => {} } };
    new TabBar().init({}, cx);
  });
}
