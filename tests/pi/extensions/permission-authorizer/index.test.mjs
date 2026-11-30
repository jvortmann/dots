import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, test } from "node:test";
import { skip, decide, extension, INDIRECTION, chainAsk, wrapperAsk, floored, policy } from "./fixtures.mjs";

const agentDirs = skip ? {} : makeAgentDirs();

test("in a chain a wrapper lets only its own command run", { skip }, () => {
  const ask = wrapperAsk("env FOO=bar make", "make");
  ask.accessIntent.askingUnits.push({ command: "rm -rf build", matchedPattern: "rm -* * ?*" });
  assert.deepEqual(decide(ask, policy({ make: "allow" })), { kind: "allow_units", units: ["env FOO=bar make"] });
});

test("in a chain each wrapper takes the decision of the command that it runs", { skip }, () => {
  const ask = wrapperAsk("env A=1 make", "make");
  ask.accessIntent.askingUnits.push({ command: "timeout 5 env B=1 make", matchedPattern: INDIRECTION });
  const states = { make: "allow", "timeout 5 env B=1 make": floored("make") };
  assert.deepEqual(decide(ask, policy(states)), { kind: "allow" });
});

test("in a chain a wrapper is denied when the policy denies the command that it runs", { skip }, () => {
  const ask = wrapperAsk("env A=1 make", "make");
  ask.accessIntent.askingUnits.push({ command: "nohup env B=1 git stash", matchedPattern: INDIRECTION });
  const states = { make: "allow", "git stash": "deny", "nohup env B=1 git stash": floored("git stash") };
  assert.deepEqual(decide(ask, policy(states)), { kind: "deny" });
});

test("in a chain a wrapper that a rule asks for still asks", { skip }, () => {
  const ask = wrapperAsk("env A=1 make", "make");
  ask.accessIntent.askingUnits.push({ command: "sudo make", matchedPattern: "sudo*" });
  const states = { make: "allow", "sudo make": { state: "ask", matchedPattern: "sudo*", executedUnit: "make" } };
  assert.deepEqual(decide(ask, policy(states)), { kind: "allow_units", units: ["env A=1 make"] });
});

test("the link registers in each session that gotgenes serves, once per session", { skip }, async () => {
  const { log } = withGotgenes(["main", "child"]);
  const pi = fakePi();
  for (const sessionId of ["main", "child", "main"]) await pi.emit("permissions:ready", { sessionId });
  assert.deepEqual(log, ["main permission-authorizer", "child permission-authorizer"]);
});

test("a session that shuts down takes its link back, and registers it again when it comes back", { skip }, async () => {
  const { log } = withGotgenes(["main"]);
  const pi = fakePi();
  await pi.emit("permissions:ready", { sessionId: "main" });
  await pi.fire("session_shutdown");
  await pi.emit("permissions:ready", { sessionId: "main" });
  assert.deepEqual(log, ["main permission-authorizer", "main dispose", "main permission-authorizer"]);
});

test("without gotgenes the extension does nothing", { skip }, async () => {
  process.env.PI_CODING_AGENT_DIR = agentDirs.empty;
  assert.deepEqual(await fakePi().emit("permissions:ready", { sessionId: "main" }), [undefined]);
});

test("the link that registers lets a temp cleanup run", { skip }, async () => {
  const { links } = withGotgenes(["main"]);
  await fakePi().emit("permissions:ready", { sessionId: "main" });
  assert.deepEqual(await links.main(chainAsk("rm -r /tmp/scratch/a.X"), policy({})), { kind: "allow" });
});

// An agent dir whose npm folder holds a fake gotgenes, which serves the given
// sessions. Gives the log of the links that register, and each link by session.
function withGotgenes(sessionIds) {
  const log = [];
  const links = {};
  const register = (id) => (name, authorize) => {
    log.push(`${id} ${name}`);
    links[id] = authorize;
    return () => log.push(`${id} dispose`);
  };
  const services = sessionIds.map((id) => [id, { registerAuthorizer: register(id) }]);
  globalThis[Symbol.for("dots-test:gotgenes-services")] = new Map(services);
  process.env.PI_CODING_AGENT_DIR = agentDirs.full;
  return { log, links };
}

// Two agent dirs: one with a fake gotgenes in its npm folder, one empty.
function makeAgentDirs() {
  const root = mkdtempSync(`${tmpdir()}/permission-authorizer-`);
  after(() => rmSync(root, { recursive: true }));
  const pkg = `${root}/full/npm/node_modules/@gotgenes/pi-permission-system`;
  mkdirSync(pkg, { recursive: true });
  mkdirSync(`${root}/empty`);
  writeFileSync(`${pkg}/package.json`, JSON.stringify({ type: "module", exports: { ".": { default: "./service.js" } } }));
  const service = 'export const getPermissionsService = (id) => globalThis[Symbol.for("dots-test:gotgenes-services")].get(id);';
  writeFileSync(`${pkg}/service.js`, service);
  return { full: `${root}/full`, empty: `${root}/empty` };
}

// A pi that loads the extension. emit and fire wait for the handlers.
function fakePi() {
  const listeners = [];
  const handlers = [];
  const pi = {
    events: { on: (event, handler) => listeners.push([event, handler]) },
    on: (event, handler) => handlers.push([event, handler]),
  };
  extension(pi);
  const run = (list, event, ...args) => Promise.all(list.filter(([e]) => e === event).map(([, h]) => h(...args)));
  return { emit: (event, data) => run(listeners, event, data), fire: (event) => run(handlers, event, { type: event }, {}) };
}
