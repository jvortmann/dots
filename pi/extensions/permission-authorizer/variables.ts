import type { Details, Query } from "./policy.ts";
import { DATA_QUOTE } from "./quoted-data.ts";
import { ASSIGNMENT, commandName, HARMLESS_REDIRECT, nextQuote, PLAIN_VARIABLE, RESERVED, shellWords } from "./shell-words.ts";
import { removesTempOnly } from "./temp-deletes.ts";
import { programUnitState } from "./wrappers.ts";

// The rules of the policy that ask for a recursive delete of a variable. Keep
// them equal to the policy. The link denies such a delete, except when the
// command sets the variable.
export const VARIABLE_DELETE_RULES = ["r", "R", "r?", "R?", "?r", "?R"].flatMap((flag) => [`*rm -${flag} $*`, `*rm -${flag} "$*`]);
// The text of such a delete. Only a command that holds it gets the check of
// its bash units at a path ask.
export const VARIABLE_DELETE = /rm -([rR].?|.[rR]) "?\$/;

// The state of a unit that reads a variable which the command sets. The link
// asks when it is unsure of a value. Otherwise it puts the values in and
// decides the result. A value that climbs with `..` turns an allow into an
// ask. It returns nothing for a unit that reads no such variable.
export function assignedState(command: string, full: string, details: Details, query: Query): string | undefined {
  const names = readNames(command).filter((name) => bindings(full, name) > 0);
  if (names.length === 0) return undefined;
  const values = knownValues(full, command);
  if (names.some((name) => !values.has(name) || bindings(full, name) > 1)) return "ask";
  const text = putValues(command, values);
  const state = removesTempOnly(text) ? "allow" : programUnitState(text, [], false, details.agentName ?? undefined, query);
  const climbs = names.some((name) => /(^|\/)\.\.(\/|$)/.test(values.get(name) ?? ""));
  return state !== "deny" && climbs ? "ask" : state;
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
    quote = nextQuote(quote, char);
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
    quote = nextQuote(quote, char);
    const ref = quote !== "'" && char === "$" ? text.slice(i).match(/^\$(?:\{(\w+)(:\?)?\}|(\w+))/) : null;
    const name = ref?.[1] ?? ref?.[3] ?? "";
    if (ref && values.has(name)) {
      out += values.get(name);
      i += ref[0].length - 1;
    } else out += char;
  }
  return out;
}
