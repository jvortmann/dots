import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeModules } from "../fake-modules.mjs";

// A fake herdr records each call of the mod in globalThis.app. Each test sets
// a new app, so the fake reads it at each call.
const herdr = `
  const app = () => globalThis.app;
  const record = (name) => (...args) => { app().calls.push(name + " " + JSON.stringify(args)); };
  export const exec = (...args) => {
    record("exec")(...args);
    if (args[0] !== "/usr/bin/file" && app().sent === "reject") return Promise.reject(new Error("timed out"));
    return Promise.resolve(args[0] === "/usr/bin/file" ? { code: 0, stdout: app().type + "\\n", stderr: "" } : { code: app().sent, stdout: "", stderr: "" });
  };
  export const run = (...args) => { record("run")(...args); return null; };
  export const panes = () => [{ pane: "p1", terminal: "t1", tab: "w1" }, { pane: "p2", terminal: "t2", tab: "w1" }];
  export const spaces = () => [{ id: "s1", tabs: [{ id: "w1" }] }];
  export const terminals = () => [{ address: "t1", labels: {} }, { address: "t2", labels: app().server ? { "nvim.server": app().server } : {} }];
`;
fakeModules({ herdr });
const FILE = 'exec ["/usr/bin/file",["--brief","--mime","/work/x.rs"]]';
const SPLIT = `run ["pane.split",{"direction":"right","pane":"p1","argv":["/bin/sh","-c","PATH=$PATH:$HOME/.local/bin:/opt/homebrew/bin exec nvim \\"$@\\"","nvim","+call cursor(42, 1)","--","/work/x.rs"]}]`;
const SEND = `exec ["/opt/homebrew/bin/nvim",["--server","/tmp/nv.sock","--remote-expr","execute('drop ' .. fnameescape('/work/x.rs') .. ' | call cursor(42, 1)')"],{"timeout":1000}]`;
const { handleLink } = await import("../../../../herdr-app/mods/open-in-nvim/link.js");

test("a click on a path that Herdr could not resolve goes on to the usual opener", async () => {
  assert.deepEqual(await clickOn(null), { answer: "pass", calls: "" });
});

test("a click on a picture goes on to the usual opener", async () => {
  assert.deepEqual(await clickOn("/work/x.png", "image/png; charset=binary"), {
    answer: "pass",
    calls: 'exec ["/usr/bin/file",["--brief","--mime","/work/x.png"]]',
  });
});

// file gives an empty file the charset binary.
test("a click on an empty file opens it in nvim", async () => {
  assert.deepEqual(await clickOn("/work/x.rs", "inode/x-empty; charset=binary"), { answer: "handled", calls: [FILE, SPLIT].join("\n") });
});

test("a click on a text file opens it in the nvim with a server and focuses its pane", async () => {
  assert.deepEqual(await clickOn("/work/x.rs", undefined, "/tmp/nv.sock"), {
    answer: "handled",
    calls: [FILE, SEND, 'run ["pane.focus",{"pane":"p2"}]'].join("\n"),
  });
});

// The label stays when its nvim is gone, and a send to it then exits with 2.
test("a click on a text file opens it in a new pane to the right when the send to nvim fails", async () => {
  assert.deepEqual(await clickOn("/work/x.rs", undefined, "/tmp/nv.sock", 2), { answer: "handled", calls: [FILE, SEND, SPLIT].join("\n") });
});

test("a click on a text file opens it in a new pane to the right when no nvim has a server", async () => {
  assert.deepEqual(await clickOn("/work/x.rs"), { answer: "handled", calls: [FILE, SPLIT].join("\n") });
});

// A stopped nvim (ctrl-z) keeps its label, and a send to it does not end.
test("a click on a text file opens it in a new pane to the right when the send to nvim does not end", async () => {
  assert.deepEqual(await clickOn("/work/x.rs", undefined, "/tmp/nv.sock", "reject"), { answer: "handled", calls: [FILE, SEND, SPLIT].join("\n") });
});

// Clicks the path at line 42 from pane p1 in tab w1. It gives the answer of the
// mod and each call that the mod makes to the app. The file command reports the
// type. The server is the label nvim.server of terminal t2 in pane p2. A send to
// it exits with the code sent, or fails with "timed out" when sent is reject. A
// throw of the mod gives the answer "threw" and its message.
async function clickOn(path, type = "text/plain; charset=us-ascii", server = "", sent = 0) {
  globalThis.app = { calls: [], type, server, sent };
  const link = { kind: "file", raw: `${path}:42`, path, line: 42 };
  const source = { terminal: "t1", machine: null, cwd: "/work", pane: "p1", tab: "w1", space: "s1" };
  const answer = await handleLink({ link, source }).catch((error) => `threw ${error.message}`);
  return { answer, calls: globalThis.app.calls.join("\n") };
}
