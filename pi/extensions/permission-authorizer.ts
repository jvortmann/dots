import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type ExtensionAPI, getAgentDir } from "@earendil-works/pi-coding-agent";

type Verdict = { kind: "allow" | "deny" | "defer" } | { kind: "allow_units"; units: string[] };
type Query = { checkPermission(surface: string, value?: string, agentName?: string): { state: string } };
type Details = {
  agentName?: string | null;
  accessIntent?: { askingUnits?: readonly { command: string }[] };
  payload?: { request?: { value?: string; matchedPattern?: string | null; executedUnit?: string | null } };
};

const LINK = "permission-authorizer";
const WRAPPER_FLOORS = ["<indirection-bash-wrapper>", "<opaque-bash-wrapper>"];
// These spellings keep the wrapper floor in gotgenes: a computed word, a
// redirect, or a wrapper that runs a shell.
const HIDDEN_COMMAND = /[$`\\<>]|(^|\s)(watch|parallel|rush|rust-parallel)(\s|$)/;
const LITERAL_PATH = /^\/[\w.@%+=:,/-]+$/;
const SCRATCH_BY_NAME = /^"\/tmp\/scratch\/\$\{[A-Za-z_]\w*:\?\}"$/;
// Lower case, because the disk of a Mac ignores letter case.
const TEMP_ROOTS = ["/tmp", "/private/tmp", tmpdir(), "/tmp/scratch", "/private/tmp/scratch"].map((root) => root.toLowerCase());

export function decide(details: Details, query: Query): Verdict {
  const units = details.accessIntent?.askingUnits ?? [];
  const allowed: string[] = [];
  for (const { command } of units) {
    const state = removesTempOnly(command) ? "allow" : wrappedState(command, details, query);
    if (state === "deny") return { kind: "deny" };
    if (state === "allow") allowed.push(command);
  }
  if (allowed.length === 0) return { kind: "defer" };
  return allowed.length === units.length ? { kind: "allow" } : { kind: "allow_units", units: allowed };
}

export default function (pi: ExtensionAPI) {
  const links = new Map<string, Promise<(() => void) | undefined>>();
  pi.events.on("permissions:ready", (data) => {
    const sessionId = (data as { sessionId?: string | null } | undefined)?.sessionId;
    if (!sessionId) return;
    if (!links.has(sessionId)) links.set(sessionId, register(sessionId));
    return links.get(sessionId);
  });
  pi.on("session_shutdown", async () => {
    for (const link of links.values()) (await link)?.();
    links.clear();
  });
}

// pi installs gotgenes in its npm folder, which an extension in this folder
// cannot import by name.
async function register(sessionId: string): Promise<(() => void) | undefined> {
  try {
    const file = createRequire(join(getAgentDir(), "npm", "package.json")).resolve("@gotgenes/pi-permission-system");
    const { getPermissionsService } = await import(pathToFileURL(file).href);
    return getPermissionsService(sessionId)?.registerAuthorizer(LINK, decide);
  } catch {
    return undefined;
  }
}

// The policy state of the command that a wrapper unit runs. gotgenes names
// that command only for the unit that its ask is about.
function wrappedState(command: string, details: Details, query: Query): string {
  const request = details.payload?.request;
  if (command !== request?.value || !request.executedUnit) return "ask";
  if (!WRAPPER_FLOORS.includes(request.matchedPattern ?? "") || HIDDEN_COMMAND.test(command)) return "ask";
  if (holdsSeveralCommands(request.executedUnit)) return "ask";
  return query.checkPermission("bash", request.executedUnit, details.agentName ?? undefined).state;
}

// A wrapper such as `bash -c '...'` runs a shell program. The policy sees that
// program as one text, and a rule matches it as one command. So `ls *` would
// allow `ls; rm -rf build`. A `;`, `&`, `|` or new line outside quotes keeps
// the ask.
function holdsSeveralCommands(text: string): boolean {
  let quote = "";
  for (const char of text) {
    if (quote) quote = char === quote ? "" : quote;
    else if (char === "'" || char === '"') quote = char;
    else if (";&|\n".includes(char)) return true;
  }
  return false;
}

function removesTempOnly(command: string): boolean {
  const [name, ...args] = command.trim().split(/\s+/);
  const first = args.findIndex((arg) => arg === "--" || !arg.startsWith("-"));
  const targets = first < 0 ? [] : args.slice(args[first] === "--" ? first + 1 : first);
  return name === "rm" && targets.length > 0 && targets.every((target) => SCRATCH_BY_NAME.test(target) || isTempPath(target));
}

function isTempPath(target: string): boolean {
  const path = target.toLowerCase();
  const segments = path.split("/").slice(1);
  return (
    LITERAL_PATH.test(path) &&
    segments.every((segment) => !["", ".", ".."].includes(segment) && !segment.startsWith("pi-agent-")) &&
    !TEMP_ROOTS.includes(path) &&
    TEMP_ROOTS.some((root) => path.startsWith(`${root}/`))
  );
}
