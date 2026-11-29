import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type ExtensionAPI, getAgentDir } from "@earendil-works/pi-coding-agent";

type Verdict = { kind: "allow" | "deny" | "defer" } | { kind: "allow_units"; units: string[] };
type Units = readonly { command: string; matchedPattern?: string }[];
type Query = {
  checkPermission(
    surface: string,
    value?: string,
    agentName?: string,
  ): { state: string; matchedPattern?: string; executedUnit?: string; askingUnits?: Units };
};
type Details = {
  agentName?: string | null;
  command?: string;
  accessIntent?: { askingUnits?: Units };
  payload?: {
    request?: { value?: string; matchedPattern?: string | null; executedUnit?: string | null };
    evidence?: readonly { label: string; text: string }[];
  };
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
// The rules of the policy that ask for a recursive delete of a variable. Keep
// them equal to the policy. The link denies such a delete, except when the
// command sets the variable.
const VARIABLE_DELETE_RULES = ["r", "R", "r?", "R?", "?r", "?R"].flatMap((flag) => [`*rm -${flag} $*`, `*rm -${flag} "$*`]);
// The text of such a delete. Only a command that holds it gets the check of
// its bash units at a path ask.
const VARIABLE_DELETE = /rm -([rR].?|.[rR]) "?\$/;
// It stands for a character of the name that the shell computes.
const COMPUTED = "\0";
const ASSIGNMENT = /^[A-Za-z_]\w*=/;
// The words that start a construct of the shell, and `eval`, which runs its
// words as a program.
const RESERVED = /^(!|case|coproc|do|done|elif|else|esac|eval|fi|for|function|if|select|then|time|until|while)$/;
// A redirect that only joins two output streams, or reads or writes /dev/null.
const HARMLESS_REDIRECT = /^(\d*(>>?|&>>?|<) *\/dev\/null|\d*>&\d)(?=$|[\s;&|])/;
const LITERAL_PATH = /^\/[\w.@%+=:,/-]+$/;
const OUTSIDE_PATH = /^[~/]|(^|\/)\.\.(\/|$)/;
// A target in /tmp/scratch can hold a variable or a glob. An empty variable
// then deletes every scratch folder, and the user accepts that risk.
const SCRATCH_TARGET = /^\/(private\/)?tmp\/scratch\/[\w.@%+=:,\/\-*?[\]{}$]+$/;
const PLAIN_VARIABLE = /\$\{\w+(:\?)?\}/g;
// The words of the rules that catch control of the user interface, or the
// impeccable script, in any text.
const PROTECTED_TEXT = /System Events|CGEvent|postToPid|AXUIElement|skills\/impeccable/;
// A word that can come before the program: a wrapper such as `timeout`, an
// option, or a number.
const PREFIX_WORD = /^(timeout|time|nice|nohup|stdbuf|env|command|exec|builtin|-.*|\d+(\.\d+)?[smhd]?)$/;
const INTERPRETER = /^(node|bun|deno|python3?|ruby|perl|bash|sh|zsh)$/;
const SHELL = /^(bash|sh|zsh)$/;
// Quoted text that the shell passes as it stands: single quotes, or double
// quotes with no `$`, backtick or backslash.
const DATA_QUOTE = /'[^']*'|"[^"$`\\]*"/g;
// The option before the code that an interpreter runs, as in `node -e` or
// `python3 -c`. That code can act on what its text names. So the ask stays
// for a protected folder or a PROTECTED_TEXT word.
const INLINE_CODE = /^-(c|e|p|-eval|-print)$/;
// Code that starts a process runs its text as a command, so it is no data.
const STARTS_PROCESS = /child_process|exec(Sync|File)?\(|spawn|subprocess|os\.(system|popen)|system\(/;
const PROTECTED_CODE = new RegExp(`Pictures|\\.Trash|Library/(CloudStorage|Mobile|Containers)|${PROTECTED_TEXT.source}`);
const SCRIPT_FILE = /\.(sh|bash|zsh|m?js|cjs|ts|py|rb|pl)$/;
// The options of rg and grep that take the next word as their value. The `-E`
// of grep takes none.
const SEARCH_VALUE_OPTION =
  /^(-[gtTmABCMjEf]|--(glob|iglob|type|type-not|type-add|max-count|max-depth|context|after-context|before-context|encoding|max-columns|include|exclude|exclude-dir|file))$/;
// Lower case, because the disk of a Mac ignores letter case.
const TEMP_ROOTS = ["/tmp", "/private/tmp", tmpdir(), "/tmp/scratch", "/private/tmp/scratch"].map((root) => root.toLowerCase());

export function decide(details: Details, query: Query): Verdict {
  const command = details.command ?? "";
  if (!details.accessIntent?.askingUnits && VARIABLE_DELETE.test(command)) return bashDeny(command, details, query);
  const units = details.accessIntent?.askingUnits ?? [];
  const allowed: string[] = [];
  for (const { command, matchedPattern } of units) {
    const state = askState(command, matchedPattern, details, query);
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

// The state of one asking unit. The evidence names the full command only when
// the unit is a part of it. A variable that the command sets decides first.
// The link denies a recursive delete of another variable. Any other unit goes
// through the check of a temp delete and the check of its plain name.
function askState(command: string, matchedPattern: string | undefined, details: Details, query: Query): string {
  const { evidence, request } = details.payload ?? {};
  const full = evidence?.find((item) => item.label === "full command")?.text ?? request?.value ?? "";
  const assigned = assignedState(command, full, details, query);
  if (assigned) return assigned;
  const visible = withoutData(command, full);
  if (visible !== command) {
    const check = query.checkPermission("bash", visible, details.agentName ?? undefined);
    return check.state === "ask" ? askState(visible, check.matchedPattern, details, query) : check.state;
  }
  if (VARIABLE_DELETE_RULES.includes(matchedPattern ?? "")) return "deny";
  return removesTempOnly(command) ? "allow" : unitState(command, matchedPattern, details, query);
}

// The path ask of a bash command comes before its bash ask, and it has no
// asking units. Decide the bash units now: a deny ends it, anything else
// defers.
function bashDeny(command: string, details: Details, query: Query): Verdict {
  const askingUnits = query.checkPermission("bash", command, details.agentName ?? undefined).askingUnits;
  if (!askingUnits) return { kind: "defer" };
  const bash = { agentName: details.agentName, accessIntent: { askingUnits }, payload: { request: { value: command } } };
  return decide(bash, query).kind === "deny" ? { kind: "deny" } : { kind: "defer" };
}

// The state of a unit that reads a variable which the command sets. The link
// asks when it is unsure of a value. Otherwise it puts the values in and
// decides the result. A value that climbs with `..` turns an allow into an
// ask. It returns nothing for a unit that reads no such variable.
function assignedState(command: string, full: string, details: Details, query: Query): string | undefined {
  const names = readNames(command).filter((name) => bindings(full, name) > 0);
  if (names.length === 0) return undefined;
  const values = knownValues(full, command);
  if (names.some((name) => !values.has(name) || bindings(full, name) > 1)) return "ask";
  const text = putValues(command, values);
  const state = removesTempOnly(text) ? "allow" : programUnitState(text, [], false, details.agentName ?? undefined, query);
  const climbs = names.some((name) => /(^|\/)\.\.(\/|$)/.test(values.get(name) ?? ""));
  return state !== "deny" && climbs ? "ask" : state;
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
function commandState(command: string, agent: string | undefined, query: Query, folders: string[] = []): string {
  const plain = plainSpelling(command);
  if (plain === undefined) return "ask";
  const check = query.checkPermission("bash", plain, agent);
  const respelled = SPELLING_RULES.includes(check.matchedPattern ?? "") && check.executedUnit !== plain;
  const floored = (WRAPPER_FLOORS.includes(check.matchedPattern ?? "") || respelled) && check.executedUnit;
  return floored ? innerState(plain, check.executedUnit ?? "", agent, query, folders) : check.state;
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

// A deny of the plain name of the command decides, whatever the spelling. So
// does a deny of the whole program, which gotgenes splits as the shell does.
function innerState(command: string, executed: string, agent: string | undefined, query: Query, folders: string[] = []): string {
  const gated = command.endsWith(` ${executed}`);
  const units = gated ? [executed] : shellUnits(executed);
  // The wrapper is bash or sh, because gotgenes parses bash. zsh can run code
  // from a glob, for example.
  const shell = /(^|[\s/])(bash|sh)(\s+-\w+)*\s+-\w*c\s+['"]$/.test(command.slice(0, Math.max(command.indexOf(executed), 0)));
  // The link cannot split every program, and it cannot judge a command with a
  // `$` or a redirect alone. When the split asks, gotgenes judges the whole
  // program.
  const split = units ? programStates(units, folders, gated, agent, query) : ["ask"];
  const unsure = !units || units.some((unit) => HIDDEN_COMMAND.test(withoutData(unit)));
  const states = shell && unsure && strictest(split) === "ask" ? [wholeProgramState(executed, folders, agent, query)] : split;
  const layers = layerState(command, executed, agent, query);
  const whole = query.checkPermission("bash", executed, agent).state;
  if ([whole, layers, ...states].includes("deny")) return "deny";
  if (HIDDEN_COMMAND.test(command.replace(executed, "")) || layers !== "allow") return "ask";
  return strictest(states);
}

// The state of a shell program that the link cannot judge command by command.
// Such a program has a loop, a condition, a function, a `$` or a redirect.
// gotgenes decides each command of the whole program. The link then checks each
// word as a path, also a word after `;`, `|`, `>` or `(`. A program that
// changes its folder asks.
function wholeProgramState(program: string, folders: string[], agent: string | undefined, query: Query): string {
  const whole = query.checkPermission("bash", program, agent).state;
  if (whole !== "allow") return whole === "deny" ? "deny" : "ask";
  if (/(^|[\s;&|({])(cd|pushd|popd)(\s|$)|CDPATH/.test(program)) return "ask";
  const words = shellWords(program).flatMap((word) => word.split(/[;&|<>()]+/)).filter(Boolean);
  return pathState(words, [".", ...folders], agent, query);
}

// A path in a command after a `cd` counts from each folder that the shell can
// be in. A `cd` can fail, or run in a pipe or in the background, and then the
// folder stays as it was.
function programStates(units: string[], start: string[], gated: boolean, agent: string | undefined, query: Query): string[] {
  let folders: string[] | undefined = start;
  return units.map((unit) => {
    if (folders === undefined) return "ask";
    const state = programUnitState(unit, folders, gated, agent, query);
    folders = enteredFolders(shellWords(unit), folders);
    return state;
  });
}

// The state of one command of the program, as if typed alone, paths included.
// gotgenes already split and gated the command of a wrapper such as `env`.
function programUnitState(unit: string, folders: string[], gated: boolean, agent: string | undefined, query: Query): string {
  const raw = commandState(unit, agent, query, folders);
  const visible = raw === "ask" ? withoutData(unit) : unit;
  const state = visible === unit ? raw : commandState(visible, agent, query, folders);
  const paths = gated ? "allow" : pathState(shellWords(unit), folders, agent, query);
  if (state === "deny" || paths === "deny") return "deny";
  if (paths !== "allow" || HIDDEN_COMMAND.test(visible)) return "ask";
  if (plainSpelling(visible) === visible) return state;
  return respelledState(state, query.checkPermission("bash", visible, agent).matchedPattern);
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
// allow `ls; rm -rf build`. This splits the program at each `;`, `&`, `|` or
// new line outside quotes, and drops each harmless redirect. It returns nothing
// for a program that it cannot split as the shell does, which keeps the ask.
function shellUnits(text: string): string[] | undefined {
  const units = [""];
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const redirect = !quote && /(^|\s)$/.test(units[units.length - 1]) && text.slice(i).match(HARMLESS_REDIRECT);
    if (redirect) {
      i += redirect[0].length - 1;
      continue;
    }
    if (quote ? char === quote : `'"`.includes(char)) quote = quote ? "" : char;
    else if (!quote && /[(){}#]/.test(char)) return undefined;
    if (!quote && ";&|\n".includes(char)) units.push("");
    else units[units.length - 1] += char;
  }
  const commands = units.map((unit) => unit.trim()).filter(Boolean);
  return quote || commands.some((unit) => RESERVED.test(commandName(shellWords(unit)))) ? undefined : commands;
}

function shellWords(text: string): string[] {
  const words = [""];
  let quote = "";
  for (const char of text) {
    if (quote && char === quote) quote = "";
    else if (!quote && (char === "'" || char === '"')) quote = char;
    else if (!quote && /\s/.test(char)) words.push("");
    else words[words.length - 1] += char;
  }
  return words.filter(Boolean);
}

// gotgenes checks no path in the program of `bash -c`. So the link checks each
// word as a path. A word that starts with `~` or `/`, or climbs with `..`, is
// also an external path. The text after the first `=` counts, as in
// `--file=/x`, and so does the text after a short option, as in `-f/x`.
function pathState(words: string[], folders: string[], agent: string | undefined, query: Query): string {
  const variants = words.flatMap((word) => [word, word.slice(word.indexOf("=") + 1), word.replace(/^-\w/, "")]);
  const states = [...new Set(variants)]
    .flatMap((path) => (/^[~/]/.test(path) ? [path] : [path, ...folders.map((folder) => `${folder}/${path}`)]))
    .flatMap((path) => [
      query.checkPermission("path", path, agent).state,
      ...(OUTSIDE_PATH.test(path) ? [query.checkPermission("external_directory", path, agent).state] : []),
    ]);
  return strictest(states);
}

// The folders that the shell can be in after the command, besides the start
// folder. It gives nothing for a change of folder that the link does not follow.
function enteredFolders(words: string[], folders: string[]): string[] | undefined {
  if (words.some((word) => word.startsWith("CDPATH="))) return undefined;
  if (!/^(cd|pushd|popd)$/.test(commandName(words))) return folders;
  const [first, target, ...rest] = words;
  if (first !== "cd" || !target || /^-|^~[^/]|[*?[]/.test(target) || rest.length) return undefined;
  if (/^[~/]/.test(target)) return [...folders, target];
  return [...folders, target, ...folders.map((folder) => `${folder}/${target}`)];
}

// The name of the program that the shell runs, after any assignments and after
// `builtin`, `command` or `exec`.
function commandName(words: string[]): string {
  return words.find((word) => !ASSIGNMENT.test(word) && !/^(builtin|command|exec)$/.test(word)) ?? "";
}

// The names of the variables that the text reads.
function readNames(text: string): string[] {
  const literal = text.replace(DATA_QUOTE, (quoted) => (quoted.startsWith("'") ? "''" : quoted));
  return [...literal.matchAll(/\$\{?([A-Za-z_]\w*)/g)].map((match) => match[1]);
}

// How many words of the command can set the variable. Such a word is `x=1`,
// `x+=1`, `x[0]=1` or the bare name, as in `read x` or `for x in`. A bare name
// that sets nothing counts too, so the link errs toward the ask.
function bindings(full: string, name: string): number {
  return full
    .split(/[\s;&|()]+/)
    .map((word) => word.replace(/["']/g, ""))
    .filter((word) => word === name || new RegExp(`^${name}(\\+?=|\\[)`).test(word)).length;
}

// The values of the variables that statements of plain assignments set before
// the unit. A statement counts only with `;` or a new line on each side. Any
// other join can skip it or run it in a subshell. A value counts only when it
// has no quote and no `$`. A command with a loop, a condition, a function, a
// subshell or a command substitution has no known value. The same holds for a
// comment, `.`, `source` and a value for `IFS`.
function knownValues(full: string, unit: string): Map<string, string> {
  const values = new Map<string, string>();
  const list = statements(full);
  // gotgenes leaves a harmless redirect, such as `2>&1`, out of the unit. So
  // the match also tries the statement without it.
  const bare = (text: string) => text.replace(new RegExp(`\\s+${HARMLESS_REDIRECT.source.slice(1)}`, "g"), "");
  const at = list.findIndex((statement) => [statement.text, bare(statement.text)].includes(unit.trim()));
  // Quoted text that the shell passes as it stands cannot start such a
  // construct.
  if (/[(){}`\\#]/.test(full.replace(DATA_QUOTE, "''").replace(PLAIN_VARIABLE, "")) || bindings(full, "IFS") > 0) return values;
  const names = list.map((statement) => commandName(shellWords(statement.text)));
  if (names.some((name) => RESERVED.test(name) || name === "." || name === "source")) return values;
  for (const [i, statement] of list.slice(0, Math.max(at, 0)).entries()) {
    const words = shellWords(statement.text);
    const alone = ["", ";", "\n"].includes(statement.before) && [";", "\n"].includes(list[i + 1].before);
    if (!alone || words.length === 0 || !words.every((word) => ASSIGNMENT.test(word))) continue;
    for (const word of words) {
      const value = word.slice(word.indexOf("=") + 1);
      if (/^[\w.@%+=:,/-]*$/.test(value)) values.set(word.slice(0, word.indexOf("=")), value);
    }
  }
  return values;
}

// The statements of the command, split at each `;`, `&&`, `||`, `|`, `&` or new
// line outside quotes, each with the separator before it. A `&` or `|` in a
// redirect, such as `2>&1`, `&>` or `>|`, splits nothing. A new line after
// `&&`, `||` or `|` continues the statement.
function statements(text: string): { text: string; before: string }[] {
  const list = [{ text: "", before: "" }];
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const last = list[list.length - 1];
    const separator = quote ? "" : (text.slice(i).match(/^(&&|\|\||\|&?|;|\n|&(?!>))/)?.[0] ?? "");
    const goesOn = separator === "\n" && !last.text.trim() && /^(&&|\|\||\|&?)$/.test(last.before);
    if (separator && !goesOn && !/[<>]$/.test(last.text)) {
      list.push({ text: "", before: separator });
      i += separator.length - 1;
      continue;
    }
    if (quote ? char === quote : `'"`.includes(char)) quote = quote ? "" : char;
    last.text += char;
  }
  return list.map((statement) => ({ ...statement, text: statement.text.trim() }));
}

// The text with each known variable put in, as `$x`, `${x}` or `${x:?}`.
// Single quotes keep their text.
function putValues(text: string, values: Map<string, string>): string {
  let quote = "";
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote ? char === quote : `'"`.includes(char)) quote = quote ? "" : char;
    const ref = quote !== "'" && char === "$" ? text.slice(i).match(/^\$(?:\{(\w+)(:\?)?\}|(\w+))/) : null;
    const name = ref?.[1] ?? ref?.[3] ?? "";
    if (ref && values.has(name)) {
      out += values.get(name);
      i += ref[0].length - 1;
    } else out += char;
  }
  return out;
}

// The command with each text that it takes as data replaced by ''. A rule that
// matched only that text, such as a privacy word in a printed line, then
// matches no more. Such a text is a quoted part of an argument. The program is
// printf, echo, a search, a script file or a function that the full command
// defines. The text is also the value of an assignment, or the code of
// `node -e`. A script or a function runs code that the policy does not see
// anyway. Double quotes with a `$`, a backtick or a backslash stay, because the
// shell changes their text. A word that controls the user interface stays too,
// except in printed text and in a search pattern. Inline code also keeps the
// name of a protected folder. The paths of the words keep their own check.
function withoutData(command: string, full = command): string {
  const words = rawWords(command);
  const bare = words.map((word) => word.replace(/["']/g, ""));
  let at = 0;
  while (at < bare.length && (ASSIGNMENT.test(bare[at]) || PREFIX_WORD.test(bare[at]))) at++;
  const assigns = bare.every((word) => ASSIGNMENT.test(word)) || (/^\w+=\(/.test(words[0]) && command.trimEnd().endsWith(")"));
  // The target of a redirect is a path, never data.
  const targets = bare.flatMap((word, i) => (/^\d*(>>?|<|&>>?)/.test(word) ? [i, i + 1] : []));
  const data = (assigns ? bare.map((_, i) => i) : at < bare.length ? dataWords(bare, at, full) : []).filter((i) => !targets.includes(i));
  if (data.length === 0) return command;
  // Printed text and a search pattern run nothing, so they keep no word.
  const inert = !assigns && /^(printf|echo|rg|grep|egrep|fgrep)$/.test(bare[at] ?? "");
  const code = (i: number) => INLINE_CODE.test(bare[i - 1] ?? "") && INTERPRETER.test(bare[at] ?? "");
  const kept = (i: number) => (inert ? /$^/ : code(i) ? PROTECTED_CODE : PROTECTED_TEXT);
  return words.map((word, i) => (data.includes(i) ? blankQuotes(word, kept(i)) : word)).join(" ");
}

// The indexes of the words that the program at `at` takes as data. An
// interpreter with `-e` or `-c` takes its code as data, except a shell, whose
// code the link checks. A script file takes the words after it.
function dataWords(bare: string[], at: number, full: string): number[] {
  const name = bare[at];
  const after = (start: number) => bare.map((_, i) => i).filter((i) => i >= start);
  const escaped = name.replace(/[^\w-]/g, "\\$&");
  const defined = new RegExp(`(^|[\\s;&|(])(function\\s+)?${escaped}\\s*\\(\\)`).test(full);
  if (/^(printf|echo)$/.test(name) || (/^\$|\//.test(name) && SCRIPT_FILE.test(name)) || defined) return after(at + 1);
  if (/^(rg|grep|egrep|fgrep)$/.test(name)) return searchPatterns(bare, at);
  if (!INTERPRETER.test(name)) return [];
  const flag = bare.findIndex((word, i) => i > at && INLINE_CODE.test(word));
  const code = bare[flag + 1] ?? "";
  const spawns = STARTS_PROCESS.test(code) || (/^(perl|ruby)$/.test(name) && /`|qx/.test(code));
  if (flag > 0) return SHELL.test(name) || spawns ? [] : [flag + 1];
  const script = bare.findIndex((word, i) => i > at && !word.startsWith("-"));
  return script < 0 || !SCRIPT_FILE.test(bare[script]) ? [] : after(script + 1);
}

// The indexes of the patterns of a search: each value of `-e`, or else the
// first word that is no option. With `-f` the file holds the patterns, so no
// word is one.
function searchPatterns(bare: string[], at: number): number[] {
  if (bare.some((word) => /^--(files|type-list)$/.test(word))) return [];
  const patterns: number[] = [];
  let file = false;
  let i = at + 1;
  for (; i < bare.length && bare[i].startsWith("-") && bare[i] !== "--"; i++) {
    if (/^(-e|--regexp)$/.test(bare[i])) patterns.push(++i);
    else if (/^(-f|--file)$/.test(bare[i])) file = true;
    if (SEARCH_VALUE_OPTION.test(bare[i]) && !(bare[at] !== "rg" && bare[i] === "-E")) i++;
  }
  if (bare[i] === "--") i++;
  return patterns.length > 0 || file || i >= bare.length ? patterns : [i];
}

function blankQuotes(word: string, kept: RegExp): string {
  return word.replace(DATA_QUOTE, (text) => (kept.test(text) ? text : "''"));
}

// The words of a command, split at a space outside quotes, with their quotes.
function rawWords(text: string): string[] {
  const words = [""];
  let quote = "";
  for (const char of text) {
    if (quote && char === quote) quote = "";
    else if (!quote && (char === "'" || char === '"')) quote = char;
    if (!quote && /\s/.test(char)) words.push("");
    else words[words.length - 1] += char;
  }
  return words.filter(Boolean);
}

function strictest(states: string[]): string {
  return states.includes("deny") ? "deny" : states.every((state) => state === "allow") ? "allow" : "ask";
}

function removesTempOnly(command: string): boolean {
  const [name, ...args] = command.trim().split(/\s+/);
  const first = args.findIndex((arg) => arg === "--" || !arg.startsWith("-"));
  const targets = first < 0 ? [] : args.slice(args[first] === "--" ? first + 1 : first);
  return name === "rm" && targets.length > 0 && targets.every((target) => isScratchTarget(target) || isTempPath(target));
}

// A target that climbs, ends in a slash, or starts its name with a glob still
// asks. So does a brace or a parameter expansion such as `${name:-x}`.
function isScratchTarget(target: string): boolean {
  const path = target.replace(/^"(.*)"$/, "$1").toLowerCase();
  const name = path.slice(path.indexOf("/scratch/") + "/scratch/".length);
  return (
    SCRATCH_TARGET.test(path) &&
    !path.includes("..") &&
    !path.includes("pi-agent-") &&
    !path.endsWith("/") &&
    !/[{}]/.test(path.replace(PLAIN_VARIABLE, "")) &&
    !/^[*?[/]|^$/.test(name)
  );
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
