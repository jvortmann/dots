import assert from "node:assert/strict";
import { test } from "node:test";
import { resolvePiCodingAgent } from "../pi-packages.mjs";

const skip = !resolvePiCodingAgent() && "needs pi from mise";
const LINK = new URL("../../../../pi/extensions/permission-authorizer/index.ts", import.meta.url).href;
const { default: extension } = skip ? {} : await import(LINK);
const SERVICES = Symbol.for("@gotgenes/pi-permission-system:session-services");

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
  delete globalThis[SERVICES];
  assert.deepEqual(await fakePi().emit("permissions:ready", { sessionId: "main" }), [undefined]);
});

// A fake gotgenes that serves the given sessions in the map of services that
// gotgenes keeps on globalThis. It returns the log of each register and
// dispose.
function withGotgenes(sessionIds) {
  const log = [];
  const register = (id) => (name) => {
    log.push(`${id} ${name}`);
    return () => log.push(`${id} dispose`);
  };
  globalThis[SERVICES] = new Map(sessionIds.map((id) => [id, { registerAuthorizer: register(id) }]));
  return { log };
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
