import assert from "node:assert/strict";
import { test } from "node:test";
import { importWithFakeKit } from "./fake-gpui-kit.mjs";
import { fakeModules, NEXT_COMMAND } from "../fake-modules.mjs";

const SWAP = 'exec ["zsh",["-c","source ~/.dots/zsh/conf/plugins/theme.zsh; swap-theme"],{"timeout":5000}]';

// A fake herdr records each call of the mod in globalThis.app. Each test sets
// a new app, so the fake reads it at each call.
const herdr = `
  const app = () => globalThis.app;
  const record = (name) => (...args) => { app().calls.push(name + " " + JSON.stringify(args)); return app()[name]?.(...args) ?? null; };
  export const exec = record("exec");
  export const run = record("run");
  export const notify = record("notify");
  export const setBadge = record("setBadge");
  export const setAgentOrder = record("setAgentOrder");
  export const openOverlay = record("openOverlay");
  export const closeOverlay = record("closeOverlay");
  export const checking = () => app()?.checking ?? true;
  export const props = () => app()?.props ?? null;
  ${NEXT_COMMAND}
  export const spaces = () => app().spaces ?? [], panes = () => app().panes ?? [], focused = () => app().focused ?? null;
  export const home = () => "/home/u", terminals = () => app().terminals ?? [], settings = () => app().look ?? {};
  export const agents = () => app()?.agents ?? [], theme = () => ({ border: "#073642" }),
    window = () => null, shared = (key) => app()?.shared?.[key] ?? null, setShared = () => {},
    hc = () => {}, appHome = () => "", readTextFile = () => "", writeTextFile = () => {}, layout = () => null;
`;
// Each element records its id in app.ids, and its click in app.clicks under
// that id. An element with a text color also records its id in app.colored.
// Each child of an element goes to app.drawn, when the app has it.
const base = `
  const element = () => {
    let id;
    const self = new Proxy({}, {
      get: (_, method) => {
        if (typeof method === "symbol" || method === "then") return undefined;
        if (method === "toString") return () => "";
        if (method === "when") return (yes, build) => (yes ? build(self) : self);
        if (method === "child" || method === "children") return (...a) => { globalThis.app.drawn?.push(...a.flat()); return self; };
        if (method === "id") return (name) => { id = name; globalThis.app.ids.push(name); return self; };
        if (method === "on_click") return (click) => { globalThis.app.clicks[id] = click; return self; };
        if (method === "text_color") return () => { globalThis.app.colored.push(id); return self; };
        if (method === "on_key_down") return (handle) => { globalThis.app.keyDown = handle; return self; };
        return () => self;
      },
    });
    return self;
  };
  export const h_flex = element, v_flex = element, Input = { new: element };
  export const InputState = { new: () => ({ on: (name, handle) => { globalThis.app.input = { ...globalThis.app.input, [name]: handle }; }, focus: () => {}, value: () => "", set_value: () => {} }) };
`;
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

test("a click on Changes in a repo starts deltoids at the git root of the focused pane, with a shell as its child", async () => {
  const app = await drawnIn("/repo/src", { code: 0, stdout: "/repo\n", stderr: "" });
  app.clicks["tm-changes"]();
  await new Promise((done) => setImmediate(done));
  assert.equal(
    app.calls.slice(0, 6).join("\n"),
    [
      'exec ["git",["rev-parse","--show-toplevel"],{"cwd":"/repo/src","on":null}]',
      'exec ["sh",["-c","exec \\"${SHELL:-/bin/sh}\\" -lic \\"command -v deltoids\\""],{"on":null}]',
      "draw",
      "draw",
      'exec ["/home/u/.local/bin/hc",["run","--bg","--json","--no-parent","--no-notify","--label","restore.cmd=deltoids","--cwd","/repo","--","/opt/homebrew/bin/deltoids"]]',
      'exec ["/home/u/.local/bin/hc",["run","--bg","--json","--parent","t9","--no-notify","--cwd","/repo"]]',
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

test("a click on Changes with a focused terminal block of another machine opens deltoids beside a pane on that machine", async () => {
  const mini = { id: "s2", name: "mini", active: false, machine: "mini", folder: "", tabs: [{ id: "mini/t2", index: 1, name: "1", named: false, active: true }] };
  const pane = { pane: "mini/p2", tab: "mini/t2", terminal: "mini/t20" };
  const app = await drawnIn("/srv/repo", { code: 0, stdout: "/srv/repo\n", stderr: "" }, { block: "mini/t4", others: [mini], split: [pane] });
  app.clicks["tm-changes"]();
  assert.deepEqual(app.calls.slice(4, 7), [
    'run ["space.select",{"id":"s2"}]',
    'run ["pane.focus",{"pane":"mini/p2"}]',
    'exec ["/home/u/.local/bin/hc",["run","--bg","--json","--on","mini","--no-parent","--no-notify","--label","restore.cmd=deltoids","--cwd","/srv/repo","--","/opt/homebrew/bin/deltoids"]]',
  ]);
});

test("the Changes button is bright while the shown tab has a deltoids split", async () => {
  const deltoids = { pane: "p5", tab: "t1", terminal: "t5", name: "deltoids" };
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" }, { split: [deltoids] });
  assert.equal(app.colored.includes("tm-changes"), true);
});

test("while the open of deltoids waits, the bar asks for a draw", async () => {
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" });
  app.clicks["tm-changes"]();
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(app.calls.slice(-2), ['exec ["/home/u/.local/bin/hc",["run","--bg","--json","--parent","t9","--no-notify","--cwd","/repo"]]', "draw"]);
});

test("after a click on Changes, the next draw of the bar once deltoids and the shell run keeps the shell under deltoids", async () => {
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" });
  app.clicks["tm-changes"]();
  await new Promise((done) => setImmediate(done));
  app.terminals = [{ address: "t9", state: "live" }, { address: "t10", state: "live" }];
  app.redraw();
  await new Promise((done) => setImmediate(done));
  assert.equal(app.calls.includes('run ["terminal.keep",{"terminal":"t10","place":"down"}]'), true);
});

test("after a click on Changes, the shell under deltoids gets the height of 3.5 rows of the font of the settings", async () => {
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" });
  app.look = { font_size: 13, terminal_line_height: 1.2 };
  app.clicks["tm-changes"]();
  await new Promise((done) => setImmediate(done));
  app.terminals = [{ address: "t9", state: "live" }, { address: "t10", state: "live" }];
  app.redraw();
  await new Promise((done) => setImmediate(done));
  assert.equal(app.calls.find((c) => c.startsWith('run ["layout.resize"')), 'run ["layout.resize",{"id":"p10","px":81}]');
});

test("a second click on Changes while deltoids opens starts no second deltoids", async () => {
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" });
  app.clicks["tm-changes"]();
  app.clicks["tm-changes"]();
  await new Promise((done) => setImmediate(done));
  assert.equal(app.calls.filter((c) => c.includes('"--no-parent"')).length, 1);
});

test("a click on Changes that cannot open deltoids shows why", async () => {
  const app = await drawnIn("/srv/repo", { code: 0, stdout: "/srv/repo\n", stderr: "" }, { block: "mini/t4" });
  app.clicks["tm-changes"]();
  await new Promise((done) => setImmediate(done));
  assert.equal(app.calls.at(-1), 'notify [{"title":"deltoids did not open","body":"No space on mini to open deltoids in","level":"error"}]');
});

test("a click on Changes while the shown tab has a deltoids split focuses it", async () => {
  const deltoids = { pane: "p5", tab: "t1", terminal: "t5", name: "deltoids" };
  const app = await drawnIn("/repo", { code: 0, stdout: "/repo\n", stderr: "" }, { split: [deltoids] });
  app.clicks["tm-changes"]();
  assert.equal(app.calls.at(-1), 'run ["pane.focus",{"pane":"p5"}]');
});

test("the changes command of ctrl-a g in a repo starts deltoids at the git root of the focused pane", async () => {
  const app = await drawnIn("/repo/src", { code: 0, stdout: "/repo\n", stderr: "" });
  app.send("changes");
  await new Promise((done) => setImmediate(done));
  assert.equal(app.calls.includes('exec ["/home/u/.local/bin/hc",["run","--bg","--json","--no-parent","--no-notify","--label","restore.cmd=deltoids","--cwd","/repo","--","/opt/homebrew/bin/deltoids"]]'), true);
});

test("the changes command outside git shows how to get the Changes button", async () => {
  const app = await drawnIn("/tmp", { code: 128, stdout: "", stderr: "fatal: not a git repository\n" });
  const before = app.calls.length;
  app.send("changes");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(app.calls.slice(before), ['notify [{"title":"No changes to show","body":"Focus a pane in a git repo, on a machine with deltoids.","level":"info"}]']);
});

test("the agent list in the popup shows the time since each agent changed state", () => {
  const app = listDrawn({ address: "t1", status: "working", since: Date.now() - 5 * 60000 - 1000, space_name: "dots", tab_name: "1" });
  assert.equal(app.drawn.map(String).some((cell) => cell.endsWith('.child("5m")')), true);
});

test("the agent list in the popup shows the subagents that the agent reports", () => {
  const terminals = [{ address: "t1", records: { "sub/a": { state: "working", title: "Explore", msg: "find a" } } }];
  const app = listDrawn({ address: "t1", status: "working", space_name: "dots", tab_name: "1" }, { terminals });
  assert.equal(app.drawn.map(String).some((cell) => cell.endsWith('.child("Explore")')), true);
});

test("the agent list in the popup replaces itself with one list at the new height when the subagents change", () => {
  const terminals = [{ address: "t1", records: { "sub/a": { state: "working" }, "sub/b": { state: "working" } } }];
  const props = { popup: "agents", anchor: { x: 10, bottom: 500 }, height: 102, overlay: "o1" };
  const app = listDrawn({ address: "t1", status: "working" }, { terminals, props });
  app.redraw();
  const overlays = app.calls.filter((c) => /^(open|close)Overlay /.test(c)).map((c) => c.startsWith("open") ? `open ${JSON.parse(c.slice("openOverlay ".length))[0].height}` : c);
  assert.deepEqual(overlays, ['closeOverlay ["o1"]', "open 158"]);
});

test("an agent list that opens at the pointer opens again in the same place at a new height when an agent starts", () => {
  const pi = { program: { name: "pi", icon: null }, status: "working" };
  const agents = [{ ...pi, address: "t1", focused: true }];
  const bar = barDrawn(agents, {});
  bar.clicks["tm-agents"]();
  const [first] = JSON.parse(bar.calls.find((c) => c.startsWith("openOverlay ")).slice("openOverlay ".length));
  const list = listDrawn(agents[0], { agents, props: { ...first.props, overlay: "o1" } });
  globalThis.window = { viewport_size: () => ({ width: 1000, height: 800 }), mouse_position: () => ({ x: 600, y: 700 }) };
  list.agents = [...agents, { ...pi, address: "t2" }];
  list.redraw();
  const overlays = list.calls.filter((c) => /^(open|close)Overlay /.test(c)).map((c) => {
    if (!c.startsWith("open")) return c;
    const [spec] = JSON.parse(c.slice("openOverlay ".length));
    return `open ${spec.height} ${JSON.stringify(spec.at)}`;
  });
  assert.deepEqual([`open ${first.height} ${JSON.stringify(first.at)}`, ...overlays], ['open 102 {"x":300,"y":200}', 'closeOverlay ["o1"]', 'open 130 {"x":300,"y":200}']);
});

test("an agent list above the agent count opens again at a new height with its bottom edge in the same place", () => {
  const terminals = [{ address: "t1", records: { "sub/a": { state: "working" }, "sub/b": { state: "working" } } }];
  const props = { popup: "agents", anchor: { x: 10, bottom: 500 }, height: 102, overlay: "o1" };
  const app = listDrawn({ address: "t1", status: "working" }, { terminals, props });
  const [spec] = JSON.parse(app.calls.find((c) => c.startsWith("openOverlay ")).slice("openOverlay ".length));
  assert.deepEqual(spec.at, { x: 10, y: 342 });
});

test("the agent list in the popup at the height of its rows does not open again", () => {
  const terminals = [{ address: "t1", records: { "sub/a": { state: "working" }, "sub/b": { state: "working" } } }];
  const props = { popup: "agents", anchor: { x: 10, bottom: 500 }, height: 158, overlay: "o1" };
  const app = listDrawn({ address: "t1", status: "working" }, { terminals, props });
  assert.deepEqual(app.calls.filter((c) => c.startsWith("openOverlay")), []);
});

test("the Dock icon drops its count once no agent needs you", () => {
  assert.deepEqual(badgesOf([BLOCKED], [WORKING]), ['setBadge ["1"]', "setBadge [null]"]);
});

test("the bar sets the count of the Dock icon only when the count changes", () => {
  assert.deepEqual(badgesOf([BLOCKED], [BLOCKED, WORKING], [BLOCKED]), ['setBadge ["1"]']);
});

test("a new bar clears the count that an earlier bar left on the Dock icon", () => {
  assert.deepEqual(badgesOf([WORKING]), ["setBadge [null]"]);
});

test("a check of the mod sets no count on the Dock icon", () => {
  assert.deepEqual(badgesOf({ checking: true }, [BLOCKED]), []);
});

test("the chosen row of the open agent list follows the agent that gets the focus, so Enter goes to it", () => {
  const app = listDrawn({ address: "t1", status: "working", focused: true }, { props: { popup: "agents", height: 300, chosen: 1 } });
  const [first] = app.agents;
  app.agents = [{ ...first, focused: false }, { ...first, address: "t2", focused: false }, { ...first, address: "t3", focused: true }];
  app.redraw();
  app.input.submit();
  assert.equal(app.calls.at(-1), 'run ["agent.focus",{"terminal":"t3"}]');
});

test("after the focus moves, the arrows still move the chosen row of the open agent list", () => {
  const app = listDrawn({ address: "t1", status: "working", focused: true }, { props: { popup: "agents", height: 300, chosen: 1 } });
  const [first] = app.agents;
  app.agents = [{ ...first, focused: false }, { ...first, address: "t2", focused: true }, { ...first, address: "t3", focused: false }];
  app.redraw();
  app.keyDown({ keystroke: "down" }, { stop_propagation: () => {}, notify: () => {} });
  app.redraw();
  app.input.submit();
  assert.equal(app.calls.at(-1), 'run ["agent.focus",{"terminal":"t3"}]');
});

test("a filter that hides the agent that got the focus keeps the chosen row of the open agent list", () => {
  const app = listDrawn({ address: "t1", status: "working", focused: true }, { props: { popup: "agents", height: 300, chosen: 1, prefer: "t2" } });
  const [first] = app.agents;
  app.agents = [{ ...first, focused: false }, { ...first, address: "t2", focused: false }, { ...first, address: "t3", status: "idle", focused: true }];
  app.redraw();
  app.clicks["tm-filter-working"](null, { notify: () => {} });
  app.redraw();
  app.input.submit();
  assert.equal(app.calls.at(-1), 'run ["agent.focus",{"terminal":"t2"}]');
});

test("an agent list that opens again at a new height keeps its chosen row on the agent that got the focus", () => {
  const props = { popup: "agents", anchor: { x: 10, bottom: 500 }, height: 102, chosen: 1, overlay: "o1" };
  const app = listDrawn({ address: "t1", status: "working", focused: true }, { props });
  const [first] = app.agents;
  app.agents = [{ ...first, focused: false }, { ...first, address: "t2", focused: false }, { ...first, address: "t3", focused: true }];
  app.terminals = [{ address: "t1", records: { "sub/a": { state: "working" } } }];
  app.redraw();
  const opened = JSON.parse(app.calls.find((c) => c.startsWith("openOverlay ")).slice("openOverlay ".length))[0].props;
  const again = listDrawn(first, { agents: app.agents, terminals: app.terminals, props: { ...opened, overlay: "o2" } });
  again.shared = { "tab-bar.agent-history": ["t3", "t1", "t2"] };
  again.redraw();
  again.input.submit();
  assert.equal(again.calls.at(-1), 'run ["agent.focus",{"terminal":"t3"}]');
});

test("the open agent list keeps the order it had when it opened while the focus moves", () => {
  const pi = { program: { name: "pi", icon: null }, status: "working" };
  const agents = [{ ...pi, address: "t1", focused: true }, { ...pi, address: "t2" }, { ...pi, address: "t3" }];
  const app = listDrawn(agents[0], { agents, shared: { "tab-bar.agent-history": ["t1", "t3", "t2"] } });
  app.agents = [{ ...agents[0], focused: false }, { ...agents[1], focused: true }, agents[2]];
  app.shared = { "tab-bar.agent-history": ["t2", "t1", "t3"] };
  app.ids = [];
  app.redraw();
  assert.deepEqual(app.ids.filter((id) => id.startsWith("tm-list-")), ["tm-list-t1", "tm-list-t3", "tm-list-t2"]);
});

test("in the open agent list, an agent that starts goes last and an agent that ends drops out", () => {
  const pi = { program: { name: "pi", icon: null }, status: "working" };
  const agents = [{ ...pi, address: "t1", focused: true }, { ...pi, address: "t2" }, { ...pi, address: "t3" }];
  const app = listDrawn(agents[0], { agents, shared: { "tab-bar.agent-history": ["t2", "t1", "t3"] } });
  app.agents = [{ ...agents[0], focused: false }, agents[2], { ...pi, address: "t4", focused: true }];
  app.shared = { "tab-bar.agent-history": ["t4", "t1", "t3"] };
  app.ids = [];
  app.redraw();
  assert.deepEqual(app.ids.filter((id) => id.startsWith("tm-list-")), ["tm-list-t1", "tm-list-t3", "tm-list-t4"]);
});

test("an agent list that opens again at a new height keeps the order it had when it first opened", () => {
  const pi = { program: { name: "pi", icon: null }, status: "working" };
  const agents = [{ ...pi, address: "t1", focused: true }, { ...pi, address: "t2" }, { ...pi, address: "t3" }];
  const props = { popup: "agents", anchor: { x: 10, bottom: 500 }, height: 158, chosen: 1, overlay: "o1" };
  const app = listDrawn(agents[0], { agents, props, shared: { "tab-bar.agent-history": ["t2", "t1", "t3"] } });
  app.terminals = [{ address: "t1", records: { "sub/a": { state: "working" } } }];
  app.shared = { "tab-bar.agent-history": ["t3", "t2", "t1"] };
  app.redraw();
  const opened = JSON.parse(app.calls.find((c) => c.startsWith("openOverlay ")).slice("openOverlay ".length))[0].props;
  const again = listDrawn(agents[0], { agents, terminals: app.terminals, shared: app.shared, props: { ...opened, overlay: "o2" } });
  assert.deepEqual(again.ids.filter((id) => id.startsWith("tm-list-")), ["tm-list-t2", "tm-list-t1", "tm-list-t1:sub/a", "tm-list-t3"]);
});

test("the agent list opens on the agent focused before, also when the focus history changes before the list starts", () => {
  const pi = { program: { name: "pi", icon: null }, status: "working" };
  const agents = [{ ...pi, address: "t1", focused: true }, { ...pi, address: "t2" }, { ...pi, address: "t3" }];
  const bar = barDrawn(agents, { "tab-bar.agent-history": ["t1", "t3", "t2"] });
  bar.clicks["tm-agents"]();
  const opened = JSON.parse(bar.calls.find((c) => c.startsWith("openOverlay ")).slice("openOverlay ".length))[0].props;
  const list = listDrawn(agents[0], { agents, shared: { "tab-bar.agent-history": ["t1", "t2", "t3"] }, props: { ...opened, overlay: "o1" } });
  list.input.submit();
  assert.equal(list.calls.at(-1), 'run ["agent.focus",{"terminal":"t3"}]');
});

test("the agent list in the popup sets no count on the Dock icon", () => {
  const app = listDrawn(WORKING, { checking: false });
  assert.deepEqual(app.calls.filter((call) => call.startsWith("setBadge")), []);
});

test("the bar gives the app the agents in the order of their numbers, for agent.next and agent.prev", () => {
  assert.deepEqual(barCalls("setAgentOrder", [WORKING, BLOCKED]), ['setAgentOrder [["t2","t1"]]']);
});

test("the bar gives the order of the agents at each draw, so it takes the order back from the sidebar", () => {
  assert.deepEqual(barCalls("setAgentOrder", [WORKING, BLOCKED], [WORKING, BLOCKED]), ['setAgentOrder [["t2","t1"]]', 'setAgentOrder [["t2","t1"]]']);
});

test("a check of the mod gives no order of the agents", () => {
  assert.deepEqual(barCalls("setAgentOrder", { checking: true }, [WORKING, BLOCKED]), []);
});

test("the agent list in the popup gives no order of the agents", () => {
  const app = listDrawn(WORKING, { checking: false });
  assert.deepEqual(app.calls.filter((call) => call.startsWith("setAgentOrder")), []);
});

const BLOCKED = { address: "t1", status: "blocked" };
const WORKING = { address: "t2", status: "working" };

// Draws the agent list of the popup with one agent. It gives the app with the
// calls and the cells.
function listDrawn(agent, more = {}) {
  globalThis.app = { commands: [], calls: [], ids: [], clicks: {}, colored: [], drawn: [], waiting: () => {}, agents: [{ program: { name: "pi", icon: null }, ...agent }], props: { popup: "agents", height: 300 }, ...more };
  const cx = { spawn: () => {}, timer: { after: () => {}, every: () => {} }, focus_handle: () => ({}), notify: () => {} };
  const list = new TabBar();
  list.init({}, cx);
  list.render(cx);
  globalThis.app.redraw = () => list.render(cx);
  return globalThis.app;
}

// Draws the bar once with the agents and the shared state, in a window of
// 1000 by 800. It gives the app with the calls and the clicks.
function barDrawn(agents, shared) {
  globalThis.window = { viewport_size: () => ({ width: 1000, height: 800 }), mouse_position: () => ({ x: 300, y: 200 }) };
  globalThis.app = {
    checking: false, commands: [], calls: [], ids: [], clicks: {}, colored: [], waiting: () => {}, agents, shared,
    exec: () => Promise.resolve({ code: 1, stdout: "", stderr: "" }),
    spaces: [{ id: "s1", name: "dots", active: true, machine: null, folder: "/home", tabs: [{ id: "t1", index: 1, name: "1", named: false, active: true }] }],
    panes: [{ pane: "p1", tab: "t1", terminal: "t1a", cwd: "/tmp", focused: true }],
    focused: { space: "s1", tab: "t1", pane: "p1", cwd: "/tmp" },
  };
  const cx = { spawn: () => {}, timer: { after: () => {} }, notify: () => {} };
  const bar = new TabBar();
  bar.init({}, cx);
  bar.render(cx);
  return globalThis.app;
}

// Draws the bar once for each list of agents, as the app does when the agents
// change. It gives each setBadge call of the bar.
function badgesOf(...lists) {
  return barCalls("setBadge", ...lists);
}

// Draws the bar once for each list of agents. It gives each call of the bar
// to the app function with the name.
function barCalls(name, ...lists) {
  const { checking = false } = Array.isArray(lists[0]) ? {} : lists.shift();
  globalThis.app = {
    checking, commands: [], calls: [], ids: [], clicks: {}, colored: [], waiting: () => {},
    exec: () => Promise.resolve({ code: 1, stdout: "", stderr: "" }),
    spaces: [{ id: "s1", name: "dots", active: true, machine: null, folder: "/home", tabs: [{ id: "t1", index: 1, name: "1", named: false, active: true }] }],
    panes: [{ pane: "p1", tab: "t1", terminal: "t1a", cwd: "/tmp", focused: true }],
    focused: { space: "s1", tab: "t1", pane: "p1", cwd: "/tmp" },
  };
  const cx = { spawn: () => {}, timer: { after: () => {} }, notify: () => {} };
  const bar = new TabBar();
  bar.init({}, cx);
  for (const list of lists) {
    globalThis.app.agents = list;
    bar.render(cx);
  }
  return globalThis.app.calls.filter((call) => call.startsWith(`${name} `));
}

// Draws the bar with the focused pane in the folder. It draws the bar again
// after git gives the result. It gives the app with the calls and the elements.
async function drawnIn(cwd, git, { more = [], found = true, block = null, others = [], split = [] } = {}) {
  const tabs = [{ id: "t1", index: 1, name: "1", named: false, active: true }, ...more];
  globalThis.app = {
    commands: [], calls: [], ids: [], clicks: {}, colored: [], waiting: () => {},
    started: ["t9", "t10"],
    exec: (command) => Promise.resolve(command === "git" ? git : command.endsWith("/hc") ? { code: 0, stdout: JSON.stringify({ address: globalThis.app.started.shift() }), stderr: "" } : (found ? { code: 0, stdout: "/opt/homebrew/bin/deltoids\n", stderr: "" } : { code: 1, stdout: "", stderr: "" })),
    // As in the app, run gives null. hc run gives t9 and then t10. A keep on the
    // right adds the pane p9, and a keep down adds the pane p10. It goes to the
    // tab of the pane that pane.focus chose last, else to the focused tab.
    run: (name, args) => {
      const app = globalThis.app;
      if (name === "pane.focus") app.splitTab = app.panes.find((p) => p.pane === args.pane)?.tab;
      if (name === "terminal.keep") app.panes = [...app.panes, { pane: args.place === "right" ? "p9" : "p10", tab: app.splitTab ?? app.focused.tab, terminal: args.terminal }];
      return null;
    },
    spaces: [{ id: "s1", name: "dots", active: true, machine: null, folder: "/home", tabs }, ...others],
    panes: [{ pane: "p1", tab: "t1", terminal: "t1a", cwd, focused: true }, ...split],
    focused: block ? { space: "s1", tab: "t1", pane: null, terminal: block, cwd } : { space: "s1", tab: "t1", pane: "p1", cwd },
  };
  const cx = { spawn: (task) => Promise.resolve(task(cx)), timer: { after: () => {} }, notify: () => globalThis.app.calls.push("draw") };
  const bar = new TabBar();
  bar.init({}, cx);
  bar.render(cx);
  await new Promise((done) => setImmediate(done));
  globalThis.app.ids = [];
  bar.render(cx);
  globalThis.app.redraw = () => bar.render(cx);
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
