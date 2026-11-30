// The adapter for @gotgenes/pi-permission-system. It prints
// "<decision> <argument>" for each argument, as the extension decides under the
// policy file. It loads the real src/index.ts with a fake pi and a fake UI, and
// it never runs a command. It also loads our authorizer link,
// pi/extensions/permission-authorizer/, on the same fake pi. An opened
// prompt is "ask", a block with no prompt is "deny", and no block is "allow".
//
// An argument such as `write:/path` checks that path for that tool (write,
// edit, grep, find or ls), and `external_directory:/path` checks a read. A
// prefix `cwd=<folder> ` runs the check in a session that works in that
// folder. A prefix `status ` runs the check in a TUI session, as in the
// window, and prints "blocked" in place of the decision when the prompt asks
// pi to report it as blocked, "unblocked" when not, and "noprompt" when no
// prompt opens. Herdr shows "needs attention" for a blocked pi. A first prefix
// `subagent ` checks as a subagent does. Its link is vacant, so the policy
// alone decides, and the main session gets each ask.
// Env: EXTENSION is the package folder, POLICY the policy file, and SCRATCH
// an empty folder.
import { mkdirSync, symlinkSync } from "node:fs";

const CWD = "/permissions-test/project";
const agentDir = process.env.SCRATCH + "/agent";
mkdirSync(agentDir + "/extensions/pi-permission-system", { recursive: true });
symlinkSync(process.env.POLICY!, agentDir + "/extensions/pi-permission-system/config.json");
// The link imports the package from the npm folder of the agent folder.
mkdirSync(agentDir + "/npm/node_modules/@gotgenes", { recursive: true });
symlinkSync(process.env.EXTENSION!, agentDir + "/npm/node_modules/@gotgenes/pi-permission-system");
process.env.PI_CODING_AGENT_DIR = agentDir;
// A test that runs inside a subagent must not forward its asks.
for (const key of Object.keys(process.env)) {
  if (/^PI_(SUBAGENT|AGENT_ROUTER|IS_SUBAGENT)/.test(key)) delete process.env[key];
}

const factory = (await import(process.env.EXTENSION + "/src/index.ts")).default;
const { getPermissionsService } = await import(process.env.EXTENSION + "/src/service.ts");
const link = (await import("../../../pi/extensions/permission-authorizer/index.ts")).default;
const { createEventBus } = await import("@earendil-works/pi-coding-agent");

const tools = ["read", "write", "edit", "bash", "ls", "grep", "find"];
type Handler = (event: unknown, ctx: unknown) => unknown;
const handlers = new Map<string, Handler[]>();
const events = createEventBus();
const pi = {
  events,
  on: (event: string, handler: Handler) => handlers.set(event, [...(handlers.get(event) ?? []), handler]),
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
// The link registers after an import. Its handlers return that work, so the
// adapter waits for it before the first check.
const registrations: unknown[] = [];
let linked = true;
link({
  ...pi,
  events: {
    ...events,
    on: (channel: string, handler: (data: unknown) => unknown) =>
      events.on(channel, (data: unknown) => {
        unlinkable(data);
        registrations.push(handler(data));
      }),
  },
});

let prompts = 0;
let blockedPrompts = 0;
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
    custom: async (_factory: unknown, options?: { blocked?: { kind?: unknown; message?: unknown } }) => {
      prompts++;
      if (typeof options?.blocked?.kind === "string" && typeof options.blocked.message === "string") blockedPrompts++;
      return undefined;
    },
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
async function fire(event: string, input: unknown) {
  let result;
  for (const handler of handlers.get(event) ?? []) result = (await handler(input, ctx)) ?? result;
  return result;
}
await fire("session_start", { type: "session_start", reason: "startup" });
await Promise.all(registrations);
// pi warms the bash parser before the first tool call. Without it, a bash
// query of the link matches the whole command, and sees no wrapper.
await (await import(process.env.EXTENSION + "/src/access-intent/bash/parser.ts")).warmBashParser();

let id = 0;
for (const argument of process.argv.slice(2)) {
  linked = !argument.startsWith("subagent ");
  const unprefixed = linked ? argument : argument.slice("subagent ".length);
  const status = unprefixed.startsWith("status ");
  const rest = status ? unprefixed.slice("status ".length) : unprefixed;
  const session = rest.match(/^cwd=(\S+) (.*)$/s);
  ctx.cwd = session ? session[1] : CWD;
  ctx.mode = status ? "tui" : "rpc";
  const check = session ? session[2] : rest;
  const path = check.match(/^(external_directory|write|edit|grep|find|ls):(\/.*)$/);
  const toolName = !path ? "bash" : path[1] === "external_directory" ? "read" : path[1];
  const input = !path ? { command: check }
    : toolName === "write" ? { path: path[2], content: "x" }
    : toolName === "edit" ? { path: path[2], edits: [{ oldText: "a", newText: "b" }] }
    : toolName === "grep" ? { pattern: "x", path: path[2] }
    : toolName === "find" ? { pattern: "*", path: path[2] }
    : { path: path[2] };
  prompts = 0;
  blockedPrompts = 0;
  const result = (await fire("tool_call", { type: "tool_call", toolCallId: "call-" + id++, toolName, input })) as
    | { block?: boolean }
    | undefined;
  const decision = status ? (blockedPrompts ? "blocked" : prompts ? "unblocked" : "noprompt")
    : prompts ? "ask" : result?.block ? "deny" : "allow";
  console.log(decision + " " + argument.replaceAll("\\", "\\\\").replaceAll("\n", "\\n"));
}
// The forwarding and heartbeat timers keep the event loop alive.
process.exit(0);

// The link registers with the service of the session. Its decision applies only
// while `linked` holds, so a check with the prefix `subagent ` gets a defer.
function unlinkable(data: unknown) {
  const service = getPermissionsService((data as { sessionId?: string } | undefined)?.sessionId ?? "");
  if (!service) return;
  const register = service.registerAuthorizer.bind(service);
  service.registerAuthorizer = (name: string, authorize: (...args: unknown[]) => unknown) =>
    register(name, (...args: unknown[]) => (linked ? authorize(...args) : { kind: "defer" }));
}
