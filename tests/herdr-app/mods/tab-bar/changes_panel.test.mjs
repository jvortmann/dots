import assert from "node:assert/strict";
import { test } from "node:test";
import { deltoidsOn, focusedFolder, gitRoots, openOrFocusDeltoids } from "../../../../herdr-app/mods/tab-bar/changes-panel.js";

test("the git root is looked up in the folder of the focused pane, on this computer", () => {
  const panes = [{ pane: "p1", cwd: "/other" }, { pane: "p2", cwd: "/repo/src" }];
  const where = focusedFolder([{ ...space(true, []), folder: "/home", machine: null }], { pane: "p2", cwd: null }, panes);
  assert.equal(JSON.stringify(where), '{"cwd":"/repo/src","on":null}');
});

test("the git root of a pane in a space on another machine is looked up on that machine", () => {
  const spaces = [{ ...space(false, []), machine: null }, { ...space(true, []), machine: "mini" }];
  const where = focusedFolder(spaces, { pane: "mini/p1", cwd: null }, [{ pane: "mini/p1", cwd: "/srv/repo" }]);
  assert.equal(JSON.stringify(where), '{"cwd":"/srv/repo","on":"mini"}');
});

test("the git root of a focused terminal block is looked up in its folder, on the machine of the terminal", () => {
  const where = focusedFolder([{ ...space(true, []), machine: null }], { pane: null, terminal: "mini/t4", cwd: "/srv/repo" }, []);
  assert.equal(JSON.stringify(where), '{"cwd":"/srv/repo","on":"mini"}');
});

test("the git root of a pane with no folder, such as a mod pane, is looked up in the folder of the space", () => {
  const where = focusedFolder([{ ...space(true, []), folder: "/repo", machine: null }], { pane: "p1", cwd: null }, [{ pane: "p1", cwd: null }]);
  assert.equal(JSON.stringify(where), '{"cwd":"/repo","on":null}');
});

test("a folder in a repo has no root until git answers, then the root that git gives, and the bar draws again", async () => {
  const git = fakeGit({ code: 0, stdout: "/repo\n", stderr: "" });
  const rootOf = gitRoots(git.exec, git.draw);
  const where = { cwd: "/repo/src", on: "mini" };
  const before = rootOf(where);
  await settled();
  assert.deepEqual(
    [before, rootOf(where), git.calls],
    [undefined, "/repo", ['git ["rev-parse","--show-toplevel"] {"cwd":"/repo/src","on":"mini"}', "draw"]],
  );
});

test("git runs once for each folder, also when the bar draws again before git answers", async () => {
  const git = fakeGit({ code: 0, stdout: "/repo\n", stderr: "" });
  const rootOf = gitRoots(git.exec, () => {});
  for (const cwd of ["/repo", "/repo", "/repo/src"]) rootOf({ cwd, on: null });
  await settled();
  rootOf({ cwd: "/repo", on: null });
  assert.deepEqual(git.calls, ['git ["rev-parse","--show-toplevel"] {"cwd":"/repo","on":null}', 'git ["rev-parse","--show-toplevel"] {"cwd":"/repo/src","on":null}']);
});

test("a folder outside git has no root once git answers", async () => {
  const git = fakeGit({ code: 128, stdout: "", stderr: "fatal: not a git repository\n" });
  const rootOf = gitRoots(git.exec, git.draw);
  rootOf({ cwd: "/tmp", on: null });
  await settled();
  assert.deepEqual([rootOf({ cwd: "/tmp", on: null }), git.calls.at(-1)], [null, "draw"]);
});

test("a folder where git cannot run, such as on a machine that is offline, has no root, and git runs again at the next draw", async () => {
  const git = fakeGit(() => Promise.reject(new Error("machine unreachable")));
  const rootOf = gitRoots(git.exec, git.draw);
  rootOf({ cwd: "/srv/repo", on: "mini" });
  await settled();
  const run = 'git ["rev-parse","--show-toplevel"] {"cwd":"/srv/repo","on":"mini"}';
  assert.deepEqual([rootOf({ cwd: "/srv/repo", on: "mini" }), git.calls], [undefined, [run, run]]);
});

test("the path of deltoids on a machine comes from the login shell of the user there, and the bar draws again", async () => {
  const git = fakeGit({ code: 0, stdout: "/opt/homebrew/bin/deltoids\n", stderr: "" });
  const has = deltoidsOn(git.exec, git.draw);
  const before = has("mini");
  await settled();
  assert.deepEqual(
    [before, has("mini"), git.calls],
    [undefined, "/opt/homebrew/bin/deltoids", ['sh ["-c","exec \\"${SHELL:-/bin/sh}\\" -lic \\"command -v deltoids\\""] {"on":"mini"}', "draw"]],
  );
});

test("the path of deltoids is the last line of the login shell, after any text that its rc files print", async () => {
  const git = fakeGit({ code: 0, stdout: "Welcome back\n/opt/homebrew/bin/deltoids\n", stderr: "" });
  const has = deltoidsOn(git.exec, git.draw);
  has(null);
  await settled();
  assert.equal(has(null), "/opt/homebrew/bin/deltoids");
});

test("an alias named deltoids gives no path, because a split cannot run it", async () => {
  const git = fakeGit({ code: 0, stdout: "alias deltoids='deltoids --wide'\n", stderr: "" });
  const has = deltoidsOn(git.exec, git.draw);
  has(null);
  await settled();
  assert.equal(has(null), null);
});

const DELTOIDS = { root: "/repo", on: null, program: "/opt/homebrew/bin/deltoids" };
const LIVE = { terminals: [{ address: "t9", state: "live" }, { address: "t10", state: "live" }] };

test("the open starts deltoids and a shell as its child with hc at the git root, then keeps deltoids on the right once both run", async () => {
  const app = fakeApp({ draws: [LIVE] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.slice(0, 5), [
    'exec /home/u/.local/bin/hc ["run","--bg","--json","--no-parent","--no-notify","--label","restore.cmd=deltoids","--cwd","/repo","--","/opt/homebrew/bin/deltoids"] undefined',
    'exec /home/u/.local/bin/hc ["run","--bg","--json","--parent","t9","--no-notify","--cwd","/repo"] undefined',
    "draw",
    'run terminal.keep {"terminal":"t9","place":"right"}',
    'run pane.rename {"pane":"p9","name":"deltoids"}',
  ]);
});

test("deltoids starts with the label that tells the shell of a restored session to run deltoids again", async () => {
  const app = fakeApp({ draws: [LIVE] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  const run = JSON.parse(app.calls[0].split(" ")[2]);
  assert.deepEqual(run.slice(run.indexOf("--label"), run.indexOf("--label") + 2), ["--label", "restore.cmd=deltoids"]);
});

test("once deltoids has its split, the open keeps the shell in a split under it", async () => {
  const app = fakeApp({ draws: [LIVE] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.slice(5, 7), ['run pane.focus {"pane":"p9"}', 'run terminal.keep {"terminal":"t10","place":"down"}']);
});

const KEPT = { panes: [{ pane: "p1", tab: "t1", terminal: "t1a" }, { pane: "p10", tab: "t1", terminal: "t10" }] };

test("the shell split is named deltoids-shell and gets the height of 3.5 rows of the default font in one resize, before the window lays it out", async () => {
  const app = fakeApp({ draws: [LIVE, {}, KEPT, { rows: 3 }] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.filter((c) => !c.startsWith("exec")).slice(7), [
    'run pane.rename {"pane":"p10","name":"deltoids-shell"}',
    'run layout.resize {"id":"p10","px":83}',
    "draw",
    'run pane.focus {"pane":"p9"}',
  ]);
});

test("the shell split gets the height of 3.5 rows of the font size and the line height of the settings", async () => {
  const app = fakeApp({ draws: [LIVE, {}, KEPT, { rows: 3 }], look: { font_size: 13, terminal_line_height: 1.2 } });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.filter((c) => c.startsWith("run layout.resize")), ['run layout.resize {"id":"p10","px":81}']);
});

test("a shell that the window lays out with other than 3 rows gets one more resize, from the rows it got for the height sent", async () => {
  const app = fakeApp({ draws: [LIVE, {}, KEPT, { rows: 2 }, { rows: 2 }] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.filter((c) => !c.startsWith("exec")).slice(8), [
    'run layout.resize {"id":"p10","px":83}',
    "draw",
    'run layout.resize {"id":"p10","px":111}',
    'run pane.focus {"pane":"p9"}',
  ]);
});

test("the rows of a shell that the window first lays out at half, before the resize, are no cause for one more resize", async () => {
  const app = fakeApp({ draws: [LIVE, {}, KEPT, { rows: 44 }, { rows: 3 }] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.filter((c) => !c.startsWith("exec")).slice(8), ['run layout.resize {"id":"p10","px":83}', "draw", "draw", 'run pane.focus {"pane":"p9"}']);
});

test("the open stops with an error when deltoids or its shell does not run within 5 seconds", async () => {
  const app = fakeApp({ draws: Array.from({ length: 30 }, () => ({})), frame: 1000 });
  const outcome = openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  await settled();
  assert.deepEqual(
    [await Promise.race([outcome, "still waiting"]), app.calls.filter((c) => c === "draw").length],
    ["deltoids or its shell did not start", 5],
  );
});

test("an open that fails before deltoids has its split ends deltoids, so that no terminal runs with no pane", async () => {
  const app = fakeApp({ draws: Array.from({ length: 30 }, () => ({})), frame: 1000 });
  const outcome = openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  await settled();
  assert.deepEqual(
    [await Promise.race([outcome, "still waiting"]), app.calls.at(-1)],
    ["deltoids or its shell did not start", 'exec /home/u/.local/bin/hc ["kill","t9"] undefined'],
  );
});

test("with a terminal block focused, the open first focuses a pane of the shown tab to split", async () => {
  const app = fakeApp({ focused: { space: "s1", tab: "t1", pane: null, terminal: "t4" } });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.slice(0, 2), ['run pane.focus {"pane":"p1"}', 'exec /home/u/.local/bin/hc ["run","--bg","--json","--no-parent","--no-notify","--label","restore.cmd=deltoids","--cwd","/repo","--","/opt/homebrew/bin/deltoids"] undefined']);
});

test("on another machine, deltoids and its shell start on that machine, the shell as a child of the deltoids terminal there", async () => {
  const app = fakeApp({ spaces: [{ id: "mini/s2", active: true, machine: "mini", tabs: [{ id: "mini/t2", active: true }] }], started: ["mini/t9", "mini/t10"] });
  openOrFocusDeltoids(app, { ...DELTOIDS, on: "mini" });
  await settled();
  assert.deepEqual(app.calls.slice(0, 2), [
    'exec /home/u/.local/bin/hc ["run","--bg","--json","--on","mini","--no-parent","--no-notify","--label","restore.cmd=deltoids","--cwd","/repo","--","/opt/homebrew/bin/deltoids"] undefined',
    'exec /home/u/.local/bin/hc ["run","--bg","--json","--on","mini","--parent","t9","--no-notify","--cwd","/repo"] undefined',
  ]);
});

test("with no space on the machine of a focused terminal block, the open stops with an error and opens nothing", async () => {
  const app = fakeApp({ focused: { space: "s1", tab: "t1", pane: null, terminal: "mini/t4" } });
  const outcome = await openOrFocusDeltoids(app, { ...DELTOIDS, on: "mini" }).then(() => "opened", (error) => error.message);
  assert.deepEqual([outcome, app.calls], ["No space on mini to open deltoids in", []]);
});

test("a second click while an open of deltoids runs starts no second deltoids", async () => {
  const app = fakeApp();
  openOrFocusDeltoids(app, DELTOIDS);
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.equal(app.calls.filter((c) => c.includes('"--no-parent"')).length, 1);
});

test("the open stops with the error of hc when the shell cannot start, and ends deltoids", async () => {
  const app = fakeApp({ started: ["t9", { code: 1, stdout: "", stderr: "no running terminal t9\n" }] });
  const outcome = await openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  assert.deepEqual([outcome, app.calls.at(-1)], ["no running terminal t9", 'exec /home/u/.local/bin/hc ["kill","t9"] undefined']);
});

test("the open keeps deltoids in a split only once its shell runs too", async () => {
  const app = fakeApp({ draws: [{ terminals: [{ address: "t9", state: "live" }] }] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.equal(app.calls.some((c) => c.startsWith("run terminal.keep")), false);
});

test("on another machine, an open that fails before deltoids has its split ends deltoids there", async () => {
  const app = fakeApp({ spaces: [{ id: "mini/s2", active: true, machine: "mini", tabs: [{ id: "mini/t2", active: true }] }], started: ["mini/t9", "mini/t10"], draws: Array.from({ length: 30 }, () => ({})), frame: 1000 });
  const outcome = openOrFocusDeltoids(app, { ...DELTOIDS, on: "mini" }).then(() => "opened", (error) => error.message);
  await settled();
  assert.deepEqual([await Promise.race([outcome, "still waiting"]), app.calls.at(-1)], ["deltoids or its shell did not start", 'exec /home/u/.local/bin/hc ["kill","mini/t9"] undefined']);
});

test("with a terminal block focused and no terminal pane in the tab, the open stops with an error and opens nothing", async () => {
  const app = fakeApp({ panes: [{ pane: "p1", tab: "t1", terminal: null, mod: "files" }], focused: { space: "s1", tab: "t1", pane: null, terminal: "t4" } });
  const outcome = await openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  assert.deepEqual([outcome, app.calls], ["No terminal pane in the tab to split for deltoids", []]);
});

test("the open stops with an error when deltoids gets no split within 5 seconds, and names nothing", async () => {
  const app = fakeApp({ opened: { pane: "p9", tab: "t1", terminal: "t99" }, draws: [LIVE, ...Array.from({ length: 30 }, () => ({}))], frame: 1000 });
  const outcome = openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  await settled();
  assert.deepEqual(
    [await Promise.race([outcome, "still waiting"]), app.calls.filter((c) => c.startsWith("run pane.rename"))],
    ["deltoids got no split", []],
  );
});

// An app with one local space, one tab and one focused pane. It records each
// call. As in the app, run gives null, and terminal.keep of t9 adds the pane
// p9 to the panes. A layout.resize of an id that is no pane throws. hc run
// gives each entry of started in turn: an address, or a whole result. The
// default is t9, then t10. hc get gives the rows of state.rows. settings gives
// look. Each draw records itself, takes the next state of draws, and moves the
// clock by one frame of milliseconds. After the last state, no draw comes.
function fakeApp({ spaces = [{ id: "s1", active: true, machine: null, tabs: [{ id: "t1", active: true }] }], panes = [{ pane: "p1", tab: "t1", terminal: "t1a" }], focused = { space: "s1", tab: "t1", pane: "p1" }, opened = { pane: "p9", tab: "t1", terminal: "t9" }, started = ["t9", "t10"], draws = [], frame = 16, look = {} } = {}) {
  const calls = [];
  const state = { spaces, panes, focused, terminals: [], time: 0, rows: 120 };
  return {
    calls,
    spaces: () => state.spaces,
    panes: () => state.panes,
    focused: () => state.focused,
    terminals: () => state.terminals,
    nextDraw: () => {
      calls.push("draw");
      if (!draws.length) return new Promise(() => {});
      Object.assign(state, draws.shift());
      state.time += frame;
      return Promise.resolve();
    },
    now: () => state.time,
    home: () => "/home/u",
    settings: () => look,
    run: (name, args) => {
      calls.push(`run ${name} ${JSON.stringify(args)}`);
      if (name === "layout.resize" && !state.panes.some((p) => p.pane === args.id)) throw new Error(`No layout node ${args.id}`);
      if (name === "terminal.keep" && args.terminal === opened.terminal) state.panes = [...state.panes, opened];
      return null;
    },
    exec: (command, args, options) => {
      calls.push(`exec ${command} ${JSON.stringify(args)} ${JSON.stringify(options)}`);
      if (args[0] === "get") return Promise.resolve({ code: 0, stdout: JSON.stringify({ rows: state.rows }), stderr: "" });
      const next = started.shift();
      return Promise.resolve(typeof next === "string" ? { code: 0, stdout: JSON.stringify({ address: next }), stderr: "" } : next);
    },
    notify: (note) => calls.push(`notify ${JSON.stringify(note)}`),
  };
}

// An exec that gives the result to each run of git. It records each run and
// each draw of the bar.
function fakeGit(result) {
  const calls = [];
  return {
    calls,
    exec: (command, args, options) => {
      calls.push(`${command} ${JSON.stringify(args)} ${JSON.stringify(options)}`);
      return typeof result === "function" ? result() : Promise.resolve(result);
    },
    draw: () => calls.push("draw"),
  };
}

function settled() {
  return new Promise((done) => setImmediate(done));
}

function space(active, tabs) {
  return { id: "s1", active, tabs };
}
