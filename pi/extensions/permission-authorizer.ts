import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type ExtensionAPI, getAgentDir } from "@earendil-works/pi-coding-agent";

type Verdict = { kind: "allow" | "deny" | "defer" } | { kind: "allow_units"; units: string[] };
type Query = {
  checkPermission(
    surface: string,
    value?: string,
    agentName?: string,
  ): { state: string; matchedPattern?: string; executedUnit?: string };
};
type Details = {
  agentName?: string | null;
  accessIntent?: { askingUnits?: readonly { command: string; matchedPattern?: string }[] };
  payload?: { request?: { value?: string; matchedPattern?: string | null; executedUnit?: string | null } };
};

const LINK = "permission-authorizer";
const WRAPPER_FLOORS = ["<indirection-bash-wrapper>", "<opaque-bash-wrapper>"];
// These spellings keep the wrapper floor in gotgenes: a computed word, a
// redirect, or a wrapper that runs a shell.
const HIDDEN_COMMAND = /[$`\\<>]|(^|\s)(watch|parallel|rush|rust-parallel)(\s|$)/;
// The rules of the policy that ask for a name with a backslash, a quote or a
// full path.
const SPELLING_RULES = ["", "command ", "exec "].flatMap((prefix) =>
  ["\\*", "'*", '"*', "?\\*", "?'*", '?"*', "/*"].map((rule) => prefix + rule),
);
// It stands for a character of the name that the shell computes.
const COMPUTED = "\0";
const ASSIGNMENT = /^[A-Za-z_]\w*=/;
const LITERAL_PATH = /^\/[\w.@%+=:,/-]+$/;
const OUTSIDE_PATH = /^[~/]|(^|\/)\.\.(\/|$)/;
const SCRATCH_BY_NAME = /^"\/tmp\/scratch\/\$\{[A-Za-z_]\w*:\?\}"$/;
// Lower case, because the disk of a Mac ignores letter case.
const TEMP_ROOTS = ["/tmp", "/private/tmp", tmpdir(), "/tmp/scratch", "/private/tmp/scratch"].map((root) => root.toLowerCase());

export function decide(details: Details, query: Query): Verdict {
  const units = details.accessIntent?.askingUnits ?? [];
  const allowed: string[] = [];
  for (const { command, matchedPattern } of units) {
    const state = removesTempOnly(command) ? "allow" : unitState(command, matchedPattern, details, query);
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

// A unit whose name is not a plain word takes the decision of its plain name.
// A wrapper by its plain name takes the decision of the command that it runs.
function unitState(command: string, matchedPattern: string | undefined, details: Details, query: Query): string {
  const plain = plainSpelling(command);
  if (plain === command) return wrappedState(command, details, query);
  if (plain === undefined) return "ask";
  return respelledState(commandState(plain, details.agentName ?? undefined, query), matchedPattern);
}

// The policy state of a command. A wrapper takes the state of the command
// that it runs. Each wrapper runs a shorter text, so the walk ends.
function commandState(command: string, agent: string | undefined, query: Query): string {
  const plain = plainSpelling(command);
  if (plain === undefined) return "ask";
  const check = query.checkPermission("bash", plain, agent);
  const floored = WRAPPER_FLOORS.includes(check.matchedPattern ?? "") && check.executedUnit;
  return floored ? innerState(plain, check.executedUnit ?? "", agent, query) : check.state;
}

// The state of a plain name, for the name as typed. A deny decides. An allow
// counts only when one of SPELLING_RULES asked for the typed name. A rule such
// as `/*/rm -r*` asks on purpose, so its ask stays.
function respelledState(state: string, typedPattern: string | undefined): string {
  if (state === "deny") return "deny";
  return state === "allow" && SPELLING_RULES.includes(typedPattern ?? "") ? "allow" : "ask";
}

// The command with a plain name for its program, after `command` or `exec`.
// The name has no quote, no backslash and no folder. It is undefined when the
// shell computes the name. A command that starts with a variable assignment
// comes back as it is.
function plainSpelling(command: string): string | undefined {
  const start = command.match(/^\s*((command|exec)\s+)?/)?.[0].length ?? 0;
  let name = "";
  let quote = "";
  let end = start;
  for (; end < command.length && (quote || !/\s/.test(command[end])); end++) {
    const char = command[end];
    const computed = quote ? /[$`]/ : /[$`*?[{(<>;&|]/;
    if (char === quote) quote = "";
    else if (!quote && (char === "'" || char === '"')) quote = char;
    else if (char === "\\" && quote !== "'" && command[end + 1] === "\n") end++;
    else if (char === "\\" && quote !== "'" && (!quote || /[\\"$`]/.test(command[end + 1] ?? ""))) name += command[++end] ?? "";
    else name += quote !== "'" && computed.test(char) ? COMPUTED : char;
  }
  if (ASSIGNMENT.test(command.slice(start, end))) return command;
  const base = name.slice(name.lastIndexOf("/") + 1);
  if (quote || !base || base.includes(COMPUTED)) return undefined;
  return command.slice(0, start) + base + command.slice(end);
}

// The policy state of the command that a wrapper unit runs. gotgenes names
// that command only for the unit that its ask is about. For each other unit,
// the link queries the policy.
function wrappedState(command: string, details: Details, query: Query): string {
  const request = details.payload?.request;
  const agent = details.agentName ?? undefined;
  const check = command === request?.value ? request : query.checkPermission("bash", command, agent);
  if (!check?.executedUnit) return "ask";
  if (![...WRAPPER_FLOORS, ...SPELLING_RULES].includes(check.matchedPattern ?? "")) return "ask";
  return innerState(command, check.executedUnit, agent, query);
}

// A deny of the plain name of the command decides, whatever the spelling.
function innerState(command: string, executed: string, agent: string | undefined, query: Query): string {
  const plain = plainSpelling(executed);
  const state = commandState(executed, agent, query);
  const words = shellWords(executed);
  const paths = !words ? "ask" : command.endsWith(` ${executed}`) ? "allow" : pathState(words, agent, query);
  const layers = layerState(command, executed, agent, query);
  if ([state, paths, layers].includes("deny")) return "deny";
  if (HIDDEN_COMMAND.test(command) || paths !== "allow" || layers !== "allow") return "ask";
  if (plain === executed) return state;
  return respelledState(state, query.checkPermission("bash", executed, agent).matchedPattern);
}

// Each wrapper between the outer wrapper and the command keeps its own rule.
// The link queries the plain spelling of the text from each later word. That
// text is such a wrapper when it runs the same command.
function layerState(command: string, executed: string, agent: string | undefined, query: Query): string {
  const states = laterWords(command)
    .flatMap((text) => plainSpelling(text) ?? [])
    .map((text) => query.checkPermission("bash", text, agent))
    .filter((check) => check.executedUnit === executed)
    .map((check) => (WRAPPER_FLOORS.includes(check.matchedPattern ?? "") ? "allow" : check.state));
  return strictest(states);
}

// The text that starts at each later word of the command. A space inside
// quotes does not start a word.
function laterWords(command: string): string[] {
  const texts: string[] = [];
  let quote = "";
  for (let i = 1; i < command.length; i++) {
    const char = command[i - 1];
    if (quote) quote = char === quote ? "" : quote;
    else if (char === "'" || char === '"') quote = char;
    else if (/\s/.test(char) && !/\s/.test(command[i])) texts.push(command.slice(i));
  }
  return texts;
}

// A wrapper such as `bash -c '...'` runs a shell program. The policy sees that
// program as one text, and a rule matches it as one command. So `ls *` would
// allow `ls; rm -rf build`. A `;`, `&`, `|` or new line outside quotes makes
// this return nothing, which keeps the ask.
function shellWords(text: string): string[] | undefined {
  const words = [""];
  let quote = "";
  for (const char of text) {
    if (quote && char === quote) quote = "";
    else if (!quote && (char === "'" || char === '"')) quote = char;
    else if (!quote && ";&|\n".includes(char)) return undefined;
    else if (!quote && /\s/.test(char)) words.push("");
    else words[words.length - 1] += char;
  }
  return words.filter(Boolean);
}

// gotgenes checks no path in the program of `bash -c`. So the link checks each
// word as a path. A word that starts with `~` or `/`, or climbs with `..`, is
// also an external path. The text after the first `=` counts, as in
// `--file=/x`, and so does the text after a short option, as in `-f/x`.
function pathState(words: string[], agent: string | undefined, query: Query): string {
  const states = words
    .flatMap((word) => [word, word.slice(word.indexOf("=") + 1), word.replace(/^-\w/, "")])
    .flatMap((path) => [
      query.checkPermission("path", path, agent).state,
      ...(OUTSIDE_PATH.test(path) ? [query.checkPermission("external_directory", path, agent).state] : []),
    ]);
  return strictest(states);
}

function strictest(states: string[]): string {
  return states.includes("deny") ? "deny" : states.every((state) => state === "allow") ? "allow" : "ask";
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
