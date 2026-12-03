import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeModules, NEXT_COMMAND } from "../fake-modules.mjs";

const SEND = (key) => `run ["terminal.send_key",{"keys":"${key}","terminal":"t7"}]`;
const FAILED = (body) => `notify [{"title":"Nav failed","body":"${body}","level":"error"}]`;

// A fake herdr records each call of the mod in globalThis.app. Each test sets
// a new app, so the fake reads it at each call.
const herdr = `
  const app = () => globalThis.app;
  const result = () => app().fault === "reject" ? Promise.reject(new Error("timed out"))
    : Promise.resolve(app().fault === "gone" ? { code: 2, stdout: "", stderr: "E247: Failed to connect\\n" } : { code: 0, stdout: "", stderr: "" });
  const record = (name) => (...args) => { app().calls.push(name + " " + JSON.stringify(args)); return name === "exec" ? result() : null; };
  export const exec = record("exec");
  export const run = (...args) => {
    record("run")(...args);
    if (app().fault === "throw") throw new Error("run failed");
    return null;
  };
  export const notify = record("notify");
  export const checking = () => false;
  export const focused = () => ({ space: "s1", tab: "w1", pane: "p1", terminal: "t7", shown: null });
  export const panes = () => [{ pane: "p1", terminal: "t7", program: { key: app().program } }];
  export const terminals = () => [{ address: "t7", labels: app().server ? { "nvim.server": app().server } : {} }];
  ${NEXT_COMMAND}
`;
fakeModules({ herdr, "gpui-kit": "export class View {}; export const div = () => ({});" });
const { default: Nav } = await import("../../../../herdr-app/mods/nav/main.js");

test("a key in nvim reaches nvim as a key sent to its terminal", async () => {
  assert.equal(await callsOf("right", "nvim"), SEND("ctrl-l"));
});

test("a key in the shell moves the pane with pane go", async () => {
  assert.equal(await callsOf("down", "shell"), 'run ["pane.go",{"direction":"down"}]');
});

test("a key sent to nvim that fails shows the error and the next key still works", async () => {
  assert.equal(
    await callsOf("left down", "nvim", "throw"),
    [SEND("ctrl-h"), FAILED("run failed"), SEND("ctrl-j"), FAILED("run failed")].join("\n"),
  );
});

// A send to the server in the label nvim.server fails when that nvim is gone.
test("a send to an nvim that is gone moves the pane", async () => {
  assert.equal(
    await callsOf("left", "nvim", "gone", "/tmp/nv.sock"),
    'exec ["/opt/homebrew/bin/nvim",["--server","/tmp/nv.sock","--remote-send","<C-h>"],{"timeout":500}]\nrun ["pane.go",{"direction":"left"}]',
  );
});

// A stopped nvim (ctrl-z) keeps its label, and a send to it never ends. A
// send that works takes about 25 ms, so the send stops after 500 ms.
test("a send to nvim that does not end moves the pane after half a second", async () => {
  assert.equal(
    await callsOf("right", "nvim", "reject", "/tmp/nv.sock"),
    'exec ["/opt/homebrew/bin/nvim",["--server","/tmp/nv.sock","--remote-send","<C-l>"],{"timeout":500}]\nrun ["pane.go",{"direction":"right"}]',
  );
});

// Gives each call that the nav mod makes to the app for the commands, while
// the focused pane p1 with terminal t7 runs the program. With the fault
// reject, each exec fails with "timed out". With gone, nvim exits with code 2,
// as it does when its server is gone. With throw, each run of the app throws
// "run failed". The server is the label nvim.server of t7.
// The calls are ready when the mod asks for the command after the last one.
function callsOf(commands, program, fault = "", server = "") {
  return new Promise((done) => {
    globalThis.app = { commands: commands.split(" "), calls: [], program, fault, server, waiting: () => done(globalThis.app.calls.join("\n")) };
    const cx = { spawn: (task) => task(cx) };
    new Nav().init({}, cx);
  });
}
