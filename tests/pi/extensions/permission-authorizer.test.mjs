import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { after, test } from "node:test";
import { resolvePiCodingAgent } from "./pi-packages.mjs";

const skip = !resolvePiCodingAgent() && "needs pi from mise";
const EXTENSION = new URL("../../../pi/extensions/permission-authorizer.ts", import.meta.url).href;
const { decide, default: extension } = skip ? {} : await import(EXTENSION);
const agentDirs = skip ? {} : makeAgentDirs();

const INDIRECTION = "<indirection-bash-wrapper>";

test("a wrapper runs when the policy allows the command it runs", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("env FOO=bar make", "make"), policy({ make: "allow" })), { kind: "allow" });
});

test("a wrapper is denied when the policy denies the command it runs", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("env FOO=bar git push", "git push"), policy({ "git push": "deny" })), { kind: "deny" });
});

test("a wrapper still asks when the policy asks for the command it runs", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("env FOO=bar rm -rf build", "rm -rf build"), policy({ make: "allow" })), { kind: "defer" });
});

test("the command a wrapper runs is checked against the rules of the agent that asked", { skip }, () => {
  const ask = { ...wrapperAsk("env FOO=bar make", "make"), agentName: "Explore" };
  assert.deepEqual(decide(ask, policy({ make: "allow", "Explore: make": "deny" })), { kind: "deny" });
});

test("a wrapper that a rule asks for still asks", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("sudo ls", "ls", "sudo*"), policy({ ls: "allow" })), { kind: "defer" });
});

test("a wrapper still asks when its words could hide another command", { skip }, () => {
  const asks = [
    ["timeout $T cat x", "cat x"],
    ["env FOO=`id` cat x", "cat x"],
    ["watch cat x \\; rm y", "cat x \\; rm y"],
    ["parallel cat ::: x", "cat"],
    ["timeout 9 bash -c 'cat x > /etc/hosts'", "cat x > /etc/hosts"],
    ["timeout 9 bash -c 'cat < x'", "cat < x"],
    ["timeout 9 bash -c 'echo \\\"; rm -rf build'", "echo \\\"; rm -rf build"],
  ];
  for (const [command, executed] of asks) {
    assert.deepEqual(decide(wrapperAsk(command, executed), policy({ [executed]: "allow" })), { kind: "defer" }, command);
  }
});

test("a wrapper still asks when the shell that it runs holds more than one command", { skip }, () => {
  const payloads = ["ls; rm -rf build", "ls && rm -rf build", "ls || rm -rf build", "ls | sh", "ls & rm -rf build", "ls\nrm -rf build"];
  for (const executed of payloads) {
    const command = `timeout 9 bash -c '${executed}'`;
    assert.deepEqual(decide(wrapperAsk(command, executed), policy({ [executed]: "allow" })), { kind: "defer" }, command);
  }
});

test("a wrapper runs when only a quoted word of the command that it runs holds a separator", { skip }, () => {
  const executed = "make 'a|b' \"c; d\"";
  assert.deepEqual(decide(wrapperAsk(`env FOO=1 ${executed}`, executed), policy({ [executed]: "allow" })), { kind: "allow" });
});

test("a wrapper is denied when the policy denies a path that its shell program names", { skip }, () => {
  const states = { "cat /etc/x": "allow", "external_directory /etc/x": "deny" };
  assert.deepEqual(decide(wrapperAsk("bash -c 'cat /etc/x'", "cat /etc/x"), policy(states)), { kind: "deny" });
});

test("a wrapper inside the shell program of a wrapper takes the decision of the command that it runs", { skip }, () => {
  const states = { make: "allow", "env B=1 make": floored("make"), ...openPaths("env", "B=1", "1", "make") };
  assert.deepEqual(decide(wrapperAsk("timeout 5 bash -c 'env B=1 make'", "env B=1 make"), policy(states)), { kind: "allow" });
});

test("a wrapper inside the shell program of a wrapper is denied when the policy denies the command that it runs", { skip }, () => {
  const states = { "git stash": "deny", "env B=1 git stash": floored("git stash") };
  assert.deepEqual(decide(wrapperAsk("bash -c 'env B=1 git stash'", "env B=1 git stash"), policy(states)), { kind: "deny" });
});

test("a wrapper that a rule asks for still asks when another wrapper runs it", { skip }, () => {
  const sudo = { state: "ask", matchedPattern: "sudo*", executedUnit: "make" };
  const states = { make: "allow", "sudo make": sudo, ...openPaths("sudo", "make") };
  const asks = [
    ["env A=1 sudo make", "make"],
    ["timeout 5 sudo make", "make"],
    ["bash -c 'sudo make'", "sudo make"],
  ];
  for (const [command, executed] of asks) {
    assert.deepEqual(decide(wrapperAsk(command, executed), policy(states)), { kind: "defer" }, command);
  }
});

test("a wrapper that the policy denies is denied when another wrapper runs it", { skip }, () => {
  const doas = { state: "deny", matchedPattern: "doas*", executedUnit: "make" };
  const states = { make: "allow", "doas make": doas, ...openPaths("doas", "make") };
  const denies = [
    ["env A=1 doas make", "make"],
    ["timeout 5 doas make", "make"],
    ["env A=1 /usr/bin/doas make", "make"],
    ["bash -c 'doas make'", "doas make"],
  ];
  for (const [command, executed] of denies) {
    assert.deepEqual(decide(wrapperAsk(command, executed), policy(states)), { kind: "deny" }, command);
  }
});

test("a wrapper that another wrapper runs by its full path takes the decision of its plain name", { skip }, () => {
  const states = {
    make: "allow",
    "/usr/bin/nice make": { state: "ask", matchedPattern: "/*", executedUnit: "make" },
    "nice make": { state: "allow", matchedPattern: "*", executedUnit: "make" },
  };
  assert.deepEqual(decide(wrapperAsk("env A=1 /usr/bin/nice make", "make"), policy(states)), { kind: "allow" });
});

test("a wrapper runs a command whose words name a wrapper that the policy denies", { skip }, () => {
  const states = { "echo doas make": "allow", "doas make": { state: "deny", matchedPattern: "doas*", executedUnit: "make" } };
  assert.deepEqual(decide(wrapperAsk("env A=1 echo doas make", "echo doas make"), policy(states)), { kind: "allow" });
});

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

test("a cleanup that removes only temp files runs", { skip }, () => {
  const ask = chainAsk(
    "rm -r /tmp/scratch/changelog.pJhk7X /tmp/scratch/pi161-probe.axDgr4",
    "rm /tmp/commit-16-bump-3.3.0.txt /tmp/commit-16-changelog-3.3.0.txt /tmp/commit-20-changelog-headings.txt /tmp/commit-21-fallback-host.txt",
  );
  assert.deepEqual(decide(ask, policy({})), { kind: "allow" });
});

test("in a chain only the units that remove temp files run, and the rest still ask", { skip }, () => {
  const ask = chainAsk("rm -r /tmp/scratch/a.X", "rm -r build", "rm -f /tmp/b.txt");
  assert.deepEqual(decide(ask, policy({})), { kind: "allow_units", units: ["rm -r /tmp/scratch/a.X", "rm -f /tmp/b.txt"] });
});

test("a delete still asks when a target is not a literal path", { skip }, () => {
  const commands = ["rm -r /tmp/$name", "rm -r /tmp/*.txt", "rm /tmp/a?", "rm /tmp/{a,b}", "rm /tmp/`x`", "rm /tmp/a\\ b"];
  const scratch = ['rm -rf "/tmp/scratch/${name}"', 'rm -rf "/tmp/${name:?}"', "rm -rf /tmp/scratch/${name:?}"];
  for (const command of [...commands, ...scratch]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete still asks when a target climbs out of the temp folder", { skip }, () => {
  for (const command of ["rm -r /tmp/x/../..", "rm -rf /tmp/..", "rm -rf /tmp/../Users"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete below each temp folder runs", { skip }, () => {
  for (const command of ["rm -rf /private/tmp/a.X", `rm -r ${tmpdir()}/b.Y/c`, "rm -rf -- /tmp/d.Z"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "allow" }, command);
  }
});

test("a delete still asks when a target is a temp folder itself", { skip }, () => {
  const roots = ["/tmp/", "/tmp//", "/tmp/.", "/private/tmp/", `${tmpdir()}/`, "/tmp/scratch", "/tmp/scratch/", "/private/tmp/scratch"];
  // The disk of a Mac ignores letter case, so /tmp/SCRATCH is /tmp/scratch.
  roots.push("/tmp/SCRATCH", "/TMP/", "/private/tmp/Scratch");
  for (const root of roots) {
    assert.deepEqual(decide(chainAsk(`rm -rf ${root}`), policy({})), { kind: "defer" }, root);
  }
});

// The rm of macOS reads no option after the first target.
test("a delete still asks when a word after -- or after a target starts with a dash", { skip }, () => {
  for (const command of ["rm -- /tmp/a.X -foo", "rm /tmp/a.X -rf", "rm -rf -- -x"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

// rm follows a link that a slash ends, and other users can write to /tmp.
test("a delete still asks when a target ends in a slash", { skip }, () => {
  for (const command of ["rm -rf /tmp/a.X/", `rm -r ${tmpdir()}/b.Y/`]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete still asks inside the worktree of a subagent", { skip }, () => {
  for (const command of [`rm -r ${tmpdir()}/pi-agent-1a2b-x/build`, "rm -rf /tmp/pi-agent-3c4d-y", "rm -rf /tmp/PI-Agent-5e6f-z"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete of a scratch folder named by a variable that must be set runs", { skip }, () => {
  assert.deepEqual(decide(chainAsk('rm -rf "/tmp/scratch/${name:?}"'), policy({})), { kind: "allow" });
});

test("a delete still asks when a target lies outside the temp folders", { skip }, () => {
  const commands = ["rm -r build", "rm -f ~/x", "rm -rf /tmp/a.X /Users/someone/x", "rm -rf /tmp/a.X build", "rmdir /tmp/a.X", "rm -rf"];
  for (const command of commands) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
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

// The ask of a bash chain whose units each ask on a rule.
function chainAsk(...commands) {
  const units = commands.map((command) => ({ command, matchedPattern: "rm -* * ?*" }));
  return {
    agentName: null,
    accessIntent: { surface: "bash", askingUnits: units },
    payload: { request: { value: commands[0], matchedPattern: "rm -* * ?*", executedUnit: null } },
  };
}

// The ask of a wrapper unit, as the bash gate of gotgenes raises it.
function wrapperAsk(command, executed, pattern = INDIRECTION) {
  return {
    agentName: null,
    accessIntent: { surface: "bash", askingUnits: [{ command, matchedPattern: pattern }] },
    payload: { request: { value: command, matchedPattern: pattern, executedUnit: executed } },
  };
}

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

// The rules of the policy that allow each path.
function openPaths(...paths) {
  return Object.fromEntries(paths.map((path) => [`path ${path}`, "allow"]));
}

// The answer of the policy for a wrapper that runs the given command.
function floored(executed) {
  return { state: "ask", matchedPattern: INDIRECTION, executedUnit: executed };
}

// A policy query that answers each bash command from a table, and ask for the
// rest. A key "<agent>: <command>" holds the rule of one agent, and a key
// "<surface> <path>" the rule of a path. A value is a state, or a full answer.
function policy(states) {
  const state = (surface, value, agent) =>
    surface === "bash" ? (agent ? states[`${agent}: ${value}`] : states[value]) : states[`${surface} ${value}`];
  return {
    checkPermission: (surface, value, agent) => {
      const answer = state(surface, value, agent) ?? "ask";
      return typeof answer === "string" ? { state: answer } : answer;
    },
  };
}
