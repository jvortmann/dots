// The adapter for @gotgenes/pi-permission-system. It prints
// "<decision> <argument>" for each argument, as the extension decides under the
// policy file. It loads the real src/index.ts with a fake pi and a fake UI, and
// it never runs a command. An opened prompt is "ask", a block with no prompt is
// "deny", and no block is "allow".
//
// An argument such as `write:/path` checks that path for that tool (write,
// edit, grep, find or ls), and `external_directory:/path` checks a read. A
// prefix `cwd=<folder> ` runs the check in a session that works in that
// folder.
// Env: EXTENSION is the package folder, POLICY the policy file, and SCRATCH
// an empty folder.
import { mkdirSync, symlinkSync } from "node:fs";

const CWD = "/permissions-test/project";
const agentDir = process.env.SCRATCH + "/agent";
mkdirSync(agentDir + "/extensions/pi-permission-system", { recursive: true });
symlinkSync(process.env.POLICY!, agentDir + "/extensions/pi-permission-system/config.json");
process.env.PI_CODING_AGENT_DIR = agentDir;
// A test that runs inside a subagent must not forward its asks.
for (const key of Object.keys(process.env)) {
  if (/^PI_(SUBAGENT|AGENT_ROUTER|IS_SUBAGENT)/.test(key)) delete process.env[key];
}

const factory = (await import(process.env.EXTENSION + "/src/index.ts")).default;
const { createEventBus } = await import("@earendil-works/pi-coding-agent");

const tools = ["read", "write", "edit", "bash", "ls", "grep", "find"];
const handlers = new Map<string, (event: unknown, ctx: unknown) => unknown>();
const pi = {
  events: createEventBus(),
  on: (event: string, handler: (event: unknown, ctx: unknown) => unknown) => handlers.set(event, handler),
  registerCommand: () => {},
  registerProvider: () => {},
  registerTool: () => {},
  registerShortcut: () => {},
  registerFlag: () => {},
  getFlag: () => undefined,
  exec: async () => ({ stdout: "", stderr: "", code: 0 }),
  getAllTools: () => tools.map((name) => ({ name, description: name, parameters: {} })),
  getActiveTools: () => [...tools],
  setActiveTools: () => {},
  sendMessage: () => {},
  appendEntry: () => {},
};
factory(pi);

let prompts = 0;
const ctx = {
  cwd: CWD,
  hasUI: true,
  mode: "rpc",
  isProjectTrusted: () => true,
  ui: {
    setStatus: () => {},
    setWidget: () => {},
    notify: () => {},
    select: async () => { prompts++; return undefined; },
    input: async () => undefined,
    confirm: async () => { prompts++; return false; },
    custom: async () => { prompts++; return undefined; },
  },
  sessionManager: {
    getEntries: () => [],
    getBranch: () => [],
    getSessionDir: () => process.env.SCRATCH + "/sessions",
    getSessionId: () => "permissions-test",
    getSessionFile: () => undefined,
    getSessionName: () => undefined,
    getCwd: () => ctx.cwd,
    addEntry: () => {},
  },
  model: undefined,
  signal: undefined,
};
const fire = (event: string, input: unknown) => handlers.get(event)!(input, ctx);
await fire("session_start", { type: "session_start", reason: "startup" });

let id = 0;
for (const argument of process.argv.slice(2)) {
  const session = argument.match(/^cwd=(\S+) (.*)$/s);
  ctx.cwd = session ? session[1] : CWD;
  const check = session ? session[2] : argument;
  const path = check.match(/^(external_directory|write|edit|grep|find|ls):(\/.*)$/);
  const toolName = !path ? "bash" : path[1] === "external_directory" ? "read" : path[1];
  const input = !path ? { command: check }
    : toolName === "write" ? { path: path[2], content: "x" }
    : toolName === "edit" ? { path: path[2], edits: [{ oldText: "a", newText: "b" }] }
    : toolName === "grep" ? { pattern: "x", path: path[2] }
    : toolName === "find" ? { pattern: "*", path: path[2] }
    : { path: path[2] };
  prompts = 0;
  const result = (await fire("tool_call", { type: "tool_call", toolCallId: "call-" + id++, toolName, input })) as
    | { block?: boolean }
    | undefined;
  const decision = prompts ? "ask" : result?.block ? "deny" : "allow";
  console.log(decision + " " + argument.replaceAll("\\", "\\\\").replaceAll("\n", "\\n"));
}
// The forwarding and heartbeat timers keep the event loop alive.
process.exit(0);
