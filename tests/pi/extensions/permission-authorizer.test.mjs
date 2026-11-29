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

test("a wrapper still asks when the policy allows only the whole text of its shell program", { skip }, () => {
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

test("a wrapper runs a command whose words hold a brace", { skip }, () => {
  const executed = "ps -o pid -p {}";
  assert.deepEqual(decide(wrapperAsk(`xargs -I{} ${executed}`, executed), policy({ [executed]: "allow" })), { kind: "allow" });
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

test("a shell program runs when the policy allows each of its commands", { skip }, () => {
  const states = { ls: "allow", pwd: "allow", ...openPaths("ls", "pwd") };
  assert.deepEqual(decide(shellAsk("ls; pwd"), policy(states)), { kind: "allow" });
});

test("a shell program splits at each separator outside quotes", { skip }, () => {
  const programs = ["cd x && make", "cat a | grep b", "ls || pwd", "ls & pwd", "ls\npwd", "ls |& pwd"];
  const states = { "cd x": "allow", make: "allow", "cat a": "allow", "grep b": "allow", ls: "allow", pwd: "allow" };
  const paths = openPaths("cd", "x", "make", "x/make", "cat", "a", "grep", "b", "ls", "pwd");
  for (const program of programs) {
    assert.deepEqual(decide(shellAsk(program), policy({ ...states, ...paths })), { kind: "allow" }, program);
  }
});

test("a shell program runs when its separator is quoted", { skip }, () => {
  const states = { 'echo "a; b"': "allow", ...openPaths("echo", "a; b") };
  assert.deepEqual(decide(shellAsk('echo "a; b"'), policy(states)), { kind: "allow" });
});

test("a shell program asks when the policy asks for one of its commands", { skip }, () => {
  const states = { ls: "allow", "rm -rf build": "ask", ...openPaths("ls", "rm", "-rf", "build") };
  assert.deepEqual(decide(shellAsk("ls; rm -rf build"), policy(states)), { kind: "defer" });
});

test("a shell program is denied when the policy denies one of its commands", { skip }, () => {
  const states = { ls: "allow", "git commit -m x": "deny", ...openPaths("ls", "git", "commit", "-m", "x") };
  assert.deepEqual(decide(shellAsk("ls && git commit -m x"), policy(states)), { kind: "deny" });
});

test("a shell program asks when the policy asks for a path that one of its commands names", { skip }, () => {
  const states = { ls: "allow", "cat ~/.ssh/x": "allow", ...openPaths("ls", "cat", "~/.ssh/x") };
  assert.deepEqual(decide(shellAsk("ls; cat ~/.ssh/x"), policy(states)), { kind: "defer" });
});

test("a shell program runs when its only redirects join two output streams or use /dev/null", { skip }, () => {
  const program = "ls 2>&1 | head >&2; pwd >/dev/null 2>/dev/null; cat a </dev/null; make &>/dev/null";
  const states = { ls: "allow", head: "allow", pwd: "allow", "cat a": "allow", make: "allow" };
  const paths = openPaths("ls", "head", "pwd", "cat", "a", "make");
  assert.deepEqual(decide(shellAsk(program), policy({ ...states, ...paths })), { kind: "allow" });
});

test("a shell program checks each path from the folder that a cd before it enters", { skip }, () => {
  const states = { "external_directory /Users/someone/.ssh/x": "deny" };
  // A cd that fails, or runs in a pipe or in the background, leaves the folder as it was.
  const programs = [
    "cd /Users/someone && cat .ssh/x",
    "cd /Users/someone; cd /nonexistent; cat .ssh/x",
    "cd /Users/someone && cd /tmp | cat .ssh/x",
    "cd /Users/someone && cd /tmp & cat .ssh/x",
  ];
  for (const program of programs) {
    assert.deepEqual(decide(shellAsk(program), policy(states, "allow")), { kind: "deny" }, program);
  }
});

test("a shell program checks the paths of a shell program after a cd from the folder that it enters", { skip }, () => {
  const states = { 'bash -c "cat .ssh/x"': floored("cat .ssh/x"), "external_directory /Users/someone/.ssh/x": "deny" };
  const program = 'cd /Users/someone && bash -c "cat .ssh/x"';
  assert.deepEqual(decide(shellAsk(program), policy(states, "allow")), { kind: "deny" });
});

test("a shell program that the link cannot split is denied when the policy denies the whole program", { skip }, () => {
  assert.deepEqual(decide(shellAsk("(git commit -m x)"), policy({ "(git commit -m x)": "deny" })), { kind: "deny" });
});

test("a shell program still asks when the link cannot tell the folder that a cd enters", { skip }, () => {
  const forms = ["cd", "cd -", "cd -P /x", "cd a b", "A=1 cd /x", "command cd /x", "builtin cd /x", "pushd /x", "popd"];
  const targets = ["cd /U*rs/someone", "cd ~someone", "CDPATH=/Users; cd someone", "export CDPATH=/Users; cd someone"];
  for (const program of [...forms, ...targets].map((cd) => `${cd} && cat .ssh/x`)) {
    assert.deepEqual(decide(shellAsk(program), policy({}, "allow")), { kind: "defer" }, program);
  }
});

test("a shell program still asks when the link cannot split it as the shell does", { skip }, () => {
  const programs = [
    "echo 'a; b",
    "(cd /; rm -rf x)",
    "{ ls; rm -rf x; }",
    "f() { rm -rf x; }; f",
    "f () { rm -rf x; }; f",
    "if true; then rm -rf x; fi",
    "for f in a; do rm -rf x; done",
    "while true; do rm -rf x; done",
    "case a in a) rm -rf x;; esac",
    "! ls; rm -rf x",
    "time ls; rm -rf x",
    "eval ls; rm -rf x",
    "command eval rm -rf x",
    "builtin eval rm -rf x",
    "A=1 eval rm -rf x",
    "ls # it's\nrm -rf x",
    'ls #"\nrm -rf x\n"',
    "ls; echo $(rm -rf x)",
    "ls; echo `rm -rf x`",
    "ls; cat <<EOF\nx\nEOF",
    "ls && \\\nrm -rf x",
    "ls > x; rm -rf x",
    "ls 2>&-; rm -rf x",
    "ls >/dev/null.x; rm -rf x",
    "ls 2>&1x; rm -rf x",
  ];
  // gotgenes asks for each whole program, because it holds `rm -rf x`.
  for (const program of programs) {
    assert.deepEqual(decide(shellAsk(program), policy({ [program]: "ask" }, "allow")), { kind: "defer" }, program);
  }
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
  for (const command of [...commands, 'rm -rf "/tmp/${name:?}"']) {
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

test("a delete of scratch targets that hold a variable or a glob runs", { skip }, () => {
  const commands = [
    "rm -rf /tmp/scratch/${C:?}.txt /tmp/scratch/lastC_*", 'rm -rf "/tmp/scratch/$x" /tmp/scratch/${y}', "rm -r /tmp/scratch/a.X /tmp/scratch/b*",
    "rm -rf /private/tmp/scratch/$x",
  ];
  for (const command of commands) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "allow" }, command);
  }
});

test("a delete of a scratch target still asks when it climbs, ends in a slash, globs every folder or computes its name", { skip }, () => {
  const targets = [
    "/tmp/scratch/$x/..", "/tmp/scratch/a.X/", "/tmp/scratch/*", "/tmp/scratch/*/x", "/tmp/scratch//x", '"/tmp/scratch/${x:-y}"',
    "/tmp/scratch/$(x)", "/tmp/scratch/`x`", "/tmp/scratch/pi-agent-1a2b", "'/tmp/scratch/$x'", '"/tmp/scratch/x',
    "/tmp/scratch/{.,}./{.,}./x", "/tmp/scratch/*.*", "/tmp/scratch/[a-z]*", "/tmp/scratch/{*,}",
  ];
  for (const target of targets) {
    assert.deepEqual(decide(chainAsk(`rm -rf /tmp/scratch/a.X ${target}`), policy({})), { kind: "defer" }, target);
  }
});

test("a scratch delete still asks when the command sets its variable to a path that climbs out", { skip }, () => {
  const ask = commandAsk("x=../../Users/x; rm -rf /tmp/scratch/$x", "rm -rf /tmp/scratch/$x");
  assert.deepEqual(decide(ask, policy({})), { kind: "defer" });
});

test("a delete by a variable still asks when the link cannot be sure of the value that the command sets", { skip }, () => {
  const unsure = [
    "for i in 1; do :; W=/tmp/scratch/x; done; rm -rf $W/y", "f() { :; W=/tmp/scratch/x; }; f; rm -rf $W/y",
    "(:\nW=/tmp/scratch/x\n); rm -rf $W/y", "false && W=/tmp/scratch/x; rm -rf $W/y", "W=/tmp/scratch/x & rm -rf $W/y",
    "W=/tmp/scratch/x | :; rm -rf $W/y", "W=$(echo /tmp/scratch/x); rm -rf $W/y", "W=/tmp/scratch/x; read W; rm -rf $W/y",
    "W=/tmp/scratch/x; export W=/; rm -rf $W/y", "W=/tmp/scratch/x; W=/; rm -rf $W/y", "rm -rf $W/y; W=/tmp/scratch/x",
    "W=/tmp/scratch/x rm -rf $W/y", "W=/tmp/scratch/x; if :; then rm -rf $W/y; fi", "false &&\nW=/tmp/scratch/x; rm -rf $W/y",
    "echo |\nW=/tmp/scratch/x; rm -rf $W/y", "false && # c\nW=/tmp/scratch/x; rm -rf $W/y", "IFS=/; W=/tmp/scratch/x; rm -rf $W/y",
    "W=/tmp/scratch/x; . ./f; rm -rf $W/y", "W=/tmp/scratch/x; source ./f; rm -rf $W/y", "W=$HOME; rm -rf $W/y",
  ];
  for (const full of unsure) {
    const ask = commandAsk(full, "rm -rf $W/y", "*rm -r? $*");
    assert.deepEqual(decide(ask, policy({})), { kind: "defer" }, full);
  }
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

// The ask of one unit of a longer command, which gotgenes gives as evidence.
function commandAsk(full, unit, pattern = "rm -* * ?*") {
  return {
    agentName: null,
    accessIntent: { surface: "bash", askingUnits: [{ command: unit, matchedPattern: pattern }] },
    payload: {
      request: { value: unit, matchedPattern: pattern, executedUnit: null },
      evidence: [{ label: "full command", text: full, detail: null }],
    },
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

// The ask of a `bash -c` unit that runs the given program.
function shellAsk(program) {
  return wrapperAsk(`bash -c '${program}'`, program, "<opaque-bash-wrapper>");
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
// rest, or the fallback state. A key "<agent>: <command>" holds the rule of one
// agent, and a key "<surface> <path>" the rule of a path. A value is a state,
// or a full answer.
function policy(states, fallback = "ask") {
  const state = (surface, value, agent) =>
    surface === "bash" ? (agent ? states[`${agent}: ${value}`] : states[value]) : states[`${surface} ${value}`];
  return {
    checkPermission: (surface, value, agent) => {
      const answer = state(surface, value, agent) ?? fallback;
      return typeof answer === "string" ? { state: answer } : answer;
    },
  };
}
