import assert from "node:assert/strict";
import { test } from "node:test";
import { open } from "../../../../herdr-app/mods/open-in-nvim/open.js";

const SHELL = ["/bin/sh", "-c", 'PATH=$PATH:$HOME/.local/bin:/opt/homebrew/bin exec nvim "$@"', "nvim"];

test("a file with a line and a column opens in a new nvim pane to the right when no nvim has a server", () => {
  assert.deepEqual(open(file("/src/x.rs", 42, 7), source(), panes(), terminals(), spaces()), {
    file: "/src/x.rs",
    run: ["pane.split", { direction: "right", pane: "p1", argv: [...SHELL, "+call cursor(42, 7)", "--", "/src/x.rs"] }],
  });
});

test("a relative file with no line opens from the folder of the clicked terminal", () => {
  assert.deepEqual(open(file("src/x.rs"), source(), panes(), terminals(), spaces()), {
    file: "/work/src/x.rs",
    run: ["pane.split", { direction: "right", pane: "p1", argv: [...SHELL, "--", "/work/src/x.rs"] }],
  });
});

test("a relative file from a terminal with no folder has nothing to open", () => {
  assert.equal(open(file("src/x.rs"), { ...source(), cwd: null }, panes(), terminals(), spaces()), null);
});

test("a file with a line and no column opens at the start of that line", () => {
  assert.deepEqual(open(file("/src/x.rs", 42), source(), panes(), terminals(), spaces()).run[1].argv.at(-3), "+call cursor(42, 1)");
});

test("a file goes to the nvim that gives its server in a label, on the line and the column", () => {
  const step = open(file("/src/x.rs", 42, 7), source(), panes(nvimPane("p2", "t2", "w1")), terminals(nvim("t2", "/tmp/nv.sock")), spaces());
  assert.deepEqual(
    { exec: step.exec, focus: step.focus },
    {
      exec: ["/opt/homebrew/bin/nvim", ["--server", "/tmp/nv.sock", "--remote-expr", "execute('drop ' .. fnameescape('/src/x.rs') .. ' | call cursor(42, 7)')"]],
      focus: ["pane.focus", { pane: "p2" }],
    },
  );
});

test("a file with no line goes to the nvim with a server and keeps its last place there", () => {
  const step = open(file("/src/x.rs"), source(), panes(nvimPane("p2", "t2", "w1")), terminals(nvim("t2", "/tmp/nv.sock")), spaces());
  assert.equal(step.exec[1][3], "execute('drop ' .. fnameescape('/src/x.rs'))");
});

// The expression of nvim holds the path in single quotes, where '' stands
// for one quote.
test("a file with a quote in its name goes to the nvim with a server whole", () => {
  const step = open(file("/src/it's.rs"), source(), panes(nvimPane("p2", "t2", "w1")), terminals(nvim("t2", "/tmp/nv.sock")), spaces());
  assert.equal(step.exec[1][3], "execute('drop ' .. fnameescape('/src/it''s.rs'))");
});

test("a file goes to the nvim in the tab of the click before an nvim in another tab", () => {
  const step = open(
    file("/src/x.rs"),
    source(),
    panes(nvimPane("p3", "t3", "w2"), nvimPane("p2", "t2", "w1")),
    terminals(nvim("t3", "/tmp/other.sock"), nvim("t2", "/tmp/nv.sock")),
    spaces(),
  );
  assert.deepEqual([step.exec[1][1], step.focus], ["/tmp/nv.sock", ["pane.focus", { pane: "p2" }]]);
});

// A terminal on another machine has an address such as mac/t9. The path of its
// server is a path on that machine.
test("a file opens in a new pane when only an nvim on another machine has a server", () => {
  const step = open(file("/src/x.rs"), source(), panes(nvimPane("mac/p9", "mac/t9", "w1")), terminals(nvim("mac/t9", "/tmp/nv.sock")), spaces());
  assert.deepEqual(Object.keys(step), ["file", "run"]);
});

test("a file goes to an nvim with a server in another tab of the space of the click", () => {
  const step = open(file("/src/x.rs"), source(), panes(nvimPane("p3", "t3", "w2")), terminals(nvim("t3", "/tmp/nv.sock")), spaces());
  assert.deepEqual(step.focus, ["pane.focus", { pane: "p3" }]);
});

test("a file opens in a new pane when only an nvim in another space has a server", () => {
  const step = open(file("/src/x.rs"), source(), panes(nvimPane("p3", "t3", "w3")), terminals(nvim("t3", "/tmp/nv.sock")), spaces());
  assert.deepEqual(Object.keys(step), ["file", "run"]);
});

// link of a click on the path, with the line and the column when set.
function file(path, line, column) {
  return { kind: "file", raw: path, path, ...(line && { line }), ...(column && { column }) };
}

// source of a click in pane p1 with terminal t1, in tab w1 with the folder /work.
function source() {
  return { terminal: "t1", machine: null, cwd: "/work", pane: "p1", tab: "w1", space: "s1" };
}

// panes(): the clicked pane p1 with a shell, and the panes given.
function panes(...more) {
  return [{ pane: "p1", terminal: "t1", tab: "w1" }, ...more];
}

// A pane of panes() in the tab, with the terminal.
function nvimPane(pane, terminal, tab) {
  return { pane, terminal, tab };
}

// A terminal of terminals() with the label nvim.server set to the server.
function nvim(address, server) {
  return { address, labels: { "nvim.server": server } };
}

// spaces(): space s1 with the tabs w1 and w2, and space s2 with the tab w3.
function spaces() {
  return [
    { id: "s1", tabs: [{ id: "w1" }, { id: "w2" }] },
    { id: "s2", tabs: [{ id: "w3" }] },
  ];
}

// terminals(): terminal t1, and the terminals given.
function terminals(...more) {
  return [{ address: "t1", labels: {} }, ...more];
}
