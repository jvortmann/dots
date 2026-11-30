import { pathState, programStates, shellUnits, wholeProgramState } from "./bash-program.ts";
import { type Details, type Query, strictest } from "./policy.ts";
import { withoutData } from "./quoted-data.ts";
import { nextQuote, shellWords } from "./shell-words.ts";
import { plainSpelling, respelledState, SPELLING_RULES } from "./spelling.ts";

const WRAPPER_FLOORS = ["<indirection-bash-wrapper>", "<opaque-bash-wrapper>"];
// These spellings keep the wrapper floor in gotgenes: a computed word, a
// redirect, or a wrapper that runs a shell.
const HIDDEN_COMMAND = /[$`\\<>]|(^|\s)(watch|parallel|rush|rust-parallel)(\s|$)/;

// The policy state of a command. A wrapper takes the state of the command
// that it runs. Each wrapper runs a shorter text, so the walk ends.
export function commandState(command: string, agent: string | undefined, query: Query, folders: string[] = []): string {
  const plain = plainSpelling(command);
  if (plain === undefined) return "ask";
  const check = query.checkPermission("bash", plain, agent);
  const respelled = SPELLING_RULES.includes(check.matchedPattern ?? "") && check.executedUnit !== plain;
  const floored = (WRAPPER_FLOORS.includes(check.matchedPattern ?? "") || respelled) && check.executedUnit;
  return floored ? innerState(plain, check.executedUnit ?? "", agent, query, folders) : check.state;
}

// The policy state of the command that a wrapper unit runs. gotgenes names
// that command only for the unit that its ask is about. For each other unit,
// the link queries the policy.
export function wrappedState(command: string, details: Details, query: Query): string {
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
  const split = units ? programStates(units, folders, (unit, from) => programUnitState(unit, from, gated, agent, query)) : ["ask"];
  const unsure = !units || units.some((unit) => HIDDEN_COMMAND.test(withoutData(unit)));
  const states = shell && unsure && strictest(split) === "ask" ? [wholeProgramState(executed, folders, agent, query)] : split;
  const layers = layerState(command, executed, agent, query);
  const whole = query.checkPermission("bash", executed, agent).state;
  if ([whole, layers, ...states].includes("deny")) return "deny";
  if (HIDDEN_COMMAND.test(command.replace(executed, "")) || layers !== "allow") return "ask";
  return strictest(states);
}

// The state of one command of the program, as if typed alone, paths included.
// gotgenes already split and gated the command of a wrapper such as `env`.
export function programUnitState(unit: string, folders: string[], gated: boolean, agent: string | undefined, query: Query): string {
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
    if (!quote && /\s/.test(char) && !/\s/.test(command[i])) texts.push(command.slice(i));
    quote = nextQuote(quote, char);
  }
  return texts;
}
