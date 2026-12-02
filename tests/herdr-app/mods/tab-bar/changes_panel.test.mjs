import assert from "node:assert/strict";
import { test } from "node:test";
import { deltoidsOn, focusedFolder, gitRoots, toggleChanges, toggleDeltoids } from "../../../../herdr-app/mods/tab-bar/changes-panel.js";

const SHOW = '[["layout.select",{"stack":"panel-body","child":"changes"}],["layout.show",{"id":"panel"}]]';

test("a click while the panel is hidden shows the changes in it", () => {
  assert.equal(clicked(layoutWith(true, "changes")), SHOW);
});

test("a click while the panel shows the changes hides it", () => {
  assert.equal(clicked(layoutWith(false, "changes")), '[["layout.hide",{"id":"panel"}]]');
});

test("a click while the panel shows another view shows the changes in it", () => {
  assert.equal(clicked(layoutWith(false, "files")), SHOW);
});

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

test("deltoids is available on a machine when the login shell of the user finds it there, and the bar draws again", async () => {
  const git = fakeGit({ code: 0, stdout: "/opt/homebrew/bin/deltoids\n", stderr: "" });
  const has = deltoidsOn(git.exec, git.draw);
  const before = has("mini");
  await settled();
  assert.deepEqual(
    [before, has("mini"), git.calls],
    [undefined, true, ['sh ["-c","exec \\"${SHELL:-/bin/sh}\\" -lic \\"command -v deltoids\\""] {"on":"mini"}', "draw"]],
  );
});

test("deltoids is not available on a machine when the login shell of the user does not find it there", async () => {
  const git = fakeGit({ code: 1, stdout: "", stderr: "" });
  const has = deltoidsOn(git.exec, git.draw);
  has(null);
  await settled();
  assert.deepEqual([has(null), git.calls.at(-1)], [false, "draw"]);
});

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

function tab(id, name) {
  return { id, name };
}

function layoutWith(hidden, active) {
  return { id: "root", children: [{ id: "main" }, { id: "panel", hidden, children: [{ id: "panel-body", active }] }] };
}

function clicked(layout) {
  return JSON.stringify(toggleChanges(layout));
}
