import assert from "node:assert/strict";
import { test } from "node:test";
import { deltoidsOn, focusedFolder, gitRoots, openOrFocusDeltoids, toggleDeltoids } from "../../../../herdr-app/mods/tab-bar/changes-panel.js";

test("a click while the shown space has a deltoids tab closes the first one", () => {
  const tabs = [tab("t1", "1"), tab("t2", "deltoids"), tab("t3", "deltoids")];
  assert.equal(JSON.stringify(toggleDeltoids([space(false, []), space(true, tabs)], "/repo")), '[["tab.close",{"id":"t2"}]]');
});

test("a click opens deltoids when only another space has a deltoids tab", () => {
  const spaces = [space(false, [tab("t1", "deltoids")]), space(true, [tab("t2", "1")])];
  assert.equal(JSON.stringify(toggleDeltoids(spaces, "/repo")[0][0]), '"tab.new"');
});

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

test("a click opens deltoids in a split on the right of the focused pane, at the git root, and names the split deltoids", async () => {
  const app = fakeApp();
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.slice(0, 2), [
    'run terminal.open {"argv":["/opt/homebrew/bin/deltoids"],"folder":"/repo","place":"right"}',
    'run pane.rename {"pane":"p9","name":"deltoids"}',
  ]);
});

test("a click while the tab has a deltoids split focuses it and opens nothing", async () => {
  const app = fakeApp({ panes: [{ pane: "p1", tab: "t1", terminal: "t1a" }, { pane: "p5", tab: "t1", terminal: "t5", name: "deltoids" }] });
  await openOrFocusDeltoids(app, DELTOIDS);
  assert.deepEqual(app.calls, ['run pane.focus {"pane":"p5"}']);
});

test("the open starts a shell at the git root as a child of deltoids, so that the shell ends with deltoids", async () => {
  const app = fakeApp();
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.equal(app.calls[2], 'exec /home/u/.local/bin/hc ["run","--bg","--json","--parent","t9","--no-notify","--cwd","/repo"] undefined');
});

test("the open waits for the shell to run, then keeps it in a split under deltoids", async () => {
  const live = { terminals: [{ address: "t10", state: "live" }] };
  const app = fakeApp({ draws: [{}, live] });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.slice(3, 7), ["draw", "draw", 'run pane.focus {"pane":"p9"}', 'run terminal.keep {"terminal":"t10","place":"down"}']);
});

test("the shell split is named deltoids-shell, about 3 rows high, and the focus goes back to deltoids", async () => {
  const live = { terminals: [{ address: "t10", state: "live" }] };
  const kept = { panes: [{ pane: "p1", tab: "t1", terminal: "t1a" }, { pane: "p10", tab: "t1", terminal: "t10" }] };
  const app = fakeApp({ draws: [live, {}, kept] });
  await openOrFocusDeltoids(app, DELTOIDS);
  assert.deepEqual(app.calls.slice(6), [
    "draw",
    "draw",
    'run pane.rename {"pane":"p10","name":"deltoids-shell"}',
    'run pane.resize {"pane":"p10","direction":"down","px":5000}',
    'run pane.resize {"pane":"p10","direction":"up","px":60}',
    'run pane.focus {"pane":"p9"}',
  ]);
});

test("the open stops with an error when the shell does not run within 20 draws of the bar", async () => {
  const app = fakeApp({ draws: Array.from({ length: 30 }, () => ({})) });
  const outcome = openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  await settled();
  assert.deepEqual(
    [await Promise.race([outcome, "still waiting"]), app.calls.filter((c) => c === "draw").length],
    ["The shell under deltoids did not start", 20],
  );
});

test("with a terminal block focused, the open first focuses a pane of the shown tab to split", async () => {
  const app = fakeApp({ focused: { space: "s1", tab: "t1", pane: null, terminal: "t4" } });
  openOrFocusDeltoids(app, DELTOIDS);
  await settled();
  assert.deepEqual(app.calls.slice(0, 2), ['run pane.focus {"pane":"p1"}', 'run terminal.open {"argv":["/opt/homebrew/bin/deltoids"],"folder":"/repo","place":"right"}']);
});

test("with a terminal block of another machine focused, the open shows a space on that machine and splits a pane there", async () => {
  const app = fakeApp({
    spaces: [{ id: "s1", active: true, machine: null, tabs: [{ id: "t1", active: true }] }, { id: "mini/s2", active: false, machine: "mini", tabs: [{ id: "mini/t2", active: true }] }],
    panes: [{ pane: "p1", tab: "t1", terminal: "t1a" }, { pane: "mini/p2", tab: "mini/t2", terminal: "mini/t20" }],
    focused: { space: "s1", tab: "t1", pane: null, terminal: "mini/t4" },
  });
  openOrFocusDeltoids(app, { ...DELTOIDS, on: "mini" });
  await settled();
  assert.deepEqual(app.calls.slice(0, 3), [
    'run space.select {"id":"mini/s2"}',
    'run pane.focus {"pane":"mini/p2"}',
    'run terminal.open {"argv":["/opt/homebrew/bin/deltoids"],"folder":"/repo","place":"right"}',
  ]);
});

test("on another machine, the shell starts on that machine, as a child of the deltoids terminal there", async () => {
  const app = fakeApp({ spaces: [{ id: "mini/s2", active: true, machine: "mini", tabs: [{ id: "mini/t2", active: true }] }], opened: { pane: "mini/p9", terminal: "mini/t9" } });
  openOrFocusDeltoids(app, { ...DELTOIDS, on: "mini" });
  await settled();
  assert.equal(app.calls[2], 'exec /home/u/.local/bin/hc ["run","--bg","--json","--on","mini","--parent","t9","--no-notify","--cwd","/repo"] undefined');
});

test("with no space on the machine of a focused terminal block, the open stops with an error and opens nothing", async () => {
  const app = fakeApp({ focused: { space: "s1", tab: "t1", pane: null, terminal: "mini/t4" } });
  const outcome = await openOrFocusDeltoids(app, { ...DELTOIDS, on: "mini" }).then(() => "opened", (error) => error.message);
  assert.deepEqual([outcome, app.calls], ["No space on mini to open deltoids in", []]);
});

test("the open stops with the error of hc when the shell cannot start", async () => {
  const app = fakeApp({ hc: { code: 1, stdout: "", stderr: "no running terminal t9\n" } });
  const outcome = await openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  assert.equal(outcome, "no running terminal t9");
});

test("with a terminal block focused and no terminal pane in the tab, the open stops with an error and opens nothing", async () => {
  const app = fakeApp({ panes: [{ pane: "p1", tab: "t1", terminal: null, mod: "files" }], focused: { space: "s1", tab: "t1", pane: null, terminal: "t4" } });
  const outcome = await openOrFocusDeltoids(app, DELTOIDS).then(() => "opened", (error) => error.message);
  assert.deepEqual([outcome, app.calls], ["No terminal pane in the tab to split for deltoids", []]);
});

// An app with one local space, one tab and one focused pane. It records each
// call, gives the pane p9 and terminal t9 to terminal.open, and hc gives the
// terminal t10. Each draw records itself and takes the next state of draws.
// After the last state, no draw comes.
function fakeApp({ spaces = [{ id: "s1", active: true, machine: null, tabs: [{ id: "t1", active: true }] }], panes = [{ pane: "p1", tab: "t1", terminal: "t1a" }], focused = { space: "s1", tab: "t1", pane: "p1" }, opened = { pane: "p9", terminal: "t9" }, hc = { code: 0, stdout: '{"address":"t10"}', stderr: "" }, draws = [] } = {}) {
  const calls = [];
  const state = { spaces, panes, focused, terminals: [] };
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
      return Promise.resolve();
    },
    home: () => "/home/u",
    run: (name, args) => {
      calls.push(`run ${name} ${JSON.stringify(args)}`);
      return name === "terminal.open" ? opened : null;
    },
    exec: (command, args, options) => {
      calls.push(`exec ${command} ${JSON.stringify(args)} ${JSON.stringify(options)}`);
      return Promise.resolve(hc);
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

test("a click on a terminal block of a machine with no space opens deltoids in a new space on that machine", () => {
  assert.equal(
    JSON.stringify(toggleDeltoids([{ ...space(true, []), machine: null }], "/srv/repo", "mini")),
    '[["space.new",{"machine":"mini","tab":"deltoids","folder":"/srv/repo","argv":["exec","deltoids"]}]]',
  );
});

test("a click on a terminal block of this computer, shown in a space of another machine, opens deltoids in a new space on this computer", () => {
  assert.equal(
    JSON.stringify(toggleDeltoids([{ ...space(true, []), machine: "mini" }], "/repo", null)[0][1].machine),
    '""',
  );
});

test("a click on a terminal block of another machine closes the deltoids tab of the space on that machine", () => {
  const spaces = [{ ...space(true, []), machine: null }, { ...space(false, [tab("t9", "deltoids")]), id: "s2", machine: "mini" }];
  assert.equal(JSON.stringify(toggleDeltoids(spaces, "/srv/repo", "mini")), '[["tab.close",{"id":"t9"}]]');
});

function space(active, tabs) {
  return { id: "s1", active, tabs };
}

function tab(id, name) {
  return { id, name };
}
