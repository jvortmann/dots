import { ASSIGNMENT, nextQuote } from "./shell-words.ts";

// The rules of the policy that ask for a name with a backslash, a quote or a
// full path.
export const SPELLING_RULES = ["", "command ", "exec "].flatMap((prefix) =>
  ["\\*", "'*", '"*', "?\\*", "?'*", '?"*', "/*"].map((rule) => prefix + rule),
);
// It stands for a character of the name that the shell computes.
const COMPUTED = "\0";

// The state of a plain name, for the name as typed. A deny decides. An allow
// counts only when one of SPELLING_RULES asked for the typed name. A rule such
// as `/*/rm -r*` asks on purpose, so its ask stays.
export function respelledState(state: string, typedPattern: string | undefined): string {
  if (state === "deny") return "deny";
  return state === "allow" && SPELLING_RULES.includes(typedPattern ?? "") ? "allow" : "ask";
}

// The command with a plain name for its program, after `command` or `exec`.
// The name has no quote, no backslash and no folder. It is undefined when the
// shell computes the name. A command that starts with a variable assignment
// comes back as it is.
export function plainSpelling(command: string): string | undefined {
  const start = command.match(/^\s*((command|exec)\s+)?/)?.[0].length ?? 0;
  let name = "";
  let quote = "";
  let end = start;
  for (; end < command.length && (quote || !/\s/.test(command[end])); end++) {
    const char = command[end];
    const computed = quote ? /[$`]/ : /[$`*?[{(<>;&|]/;
    const next = nextQuote(quote, char);
    if (next !== quote) quote = next;
    else if (char === "\\" && quote !== "'" && command[end + 1] === "\n") end++;
    else if (char === "\\" && quote !== "'" && (!quote || /[\\"$`]/.test(command[end + 1] ?? ""))) name += command[++end] ?? "";
    else name += quote !== "'" && computed.test(char) ? COMPUTED : char;
  }
  if (ASSIGNMENT.test(command.slice(start, end))) return command;
  const base = name.slice(name.lastIndexOf("/") + 1);
  if (quote || !base || base.includes(COMPUTED)) return undefined;
  return command.slice(0, start) + base + command.slice(end);
}
