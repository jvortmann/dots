import { type Query, strictest } from "./policy.ts";
import { commandName, HARMLESS_REDIRECT, nextQuote, RESERVED, shellWords } from "./shell-words.ts";

const OUTSIDE_PATH = /^[~/]|(^|\/)\.\.(\/|$)/;
// A regex address of sed, as in `/^a/`.
const SED_ADDRESS = /\/(?:[^/\\\n]|\\.)*\//g;
// What is left of a sed script that only prints, deletes or quits lines, once
// its regex addresses are gone. A script with a `$` or a backtick does not
// count, also in an address. The shell can put a variable or the output of a
// command there.
const READ_ONLY_SED = /^[\d\s,!;{}]*[pPdDnNqQl=][\d\s,!;{}pPdDnNqQl=]*$/;
const SED_OPTION = /^(-[nEsu]+|-e|--expression|--quiet|--silent|--regexp-extended)$/;

// For a program with a loop, a condition, a function, a `$` or a redirect.
// gotgenes decides each command of the whole program. The link then checks each
// word as a path, also a word after `;`, `|`, `>` or `(`. A program that
// changes its folder asks.
export function wholeProgramState(program: string, folders: string[], agent: string | undefined, query: Query): string {
  const whole = query.checkPermission("bash", program, agent).state;
  if (whole !== "allow") return whole === "deny" ? "deny" : "ask";
  if (/(^|[\s;&|({])(cd|pushd|popd)(\s|$)|CDPATH/.test(program)) return "ask";
  const words = pathWords(program).flatMap((word) => word.split(/[;&|<>()]+/)).filter(Boolean);
  return pathState(words, [".", ...folders], agent, query);
}

// A path in a command after a `cd` counts from each folder that the shell can
// be in. A `cd` can fail, or run in a pipe or in the background, and then the
// folder stays as it was.
export function programStates(units: string[], start: string[], unitState: (unit: string, folders: string[]) => string): string[] {
  let folders: string[] | undefined = start;
  return units.map((unit) => {
    if (folders === undefined) return "ask";
    const state = unitState(unit, folders);
    folders = enteredFolders(shellWords(unit), folders);
    return state;
  });
}

// The policy sees the program of `bash -c '...'` as one text, so `ls *` would
// allow `ls; rm -rf build`. This splits it at each `;`, `&`, `|` or new line
// outside quotes. It returns nothing for a program that it cannot split as the
// shell does, so the ask stays.
export function shellUnits(text: string): string[] | undefined {
  const units = [""];
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const redirect = !quote && /(^|\s)$/.test(units[units.length - 1]) && text.slice(i).match(HARMLESS_REDIRECT);
    if (redirect) {
      i += redirect[0].length - 1;
      continue;
    }
    quote = nextQuote(quote, char);
    if (!quote && /[(){}#]/.test(char)) return undefined;
    if (!quote && ";&|\n".includes(char)) units.push("");
    else units[units.length - 1] += char;
  }
  const commands = units.map((unit) => unit.trim()).filter(Boolean);
  return quote || commands.some((unit) => RESERVED.test(commandName(shellWords(unit)))) ? undefined : commands;
}

// gotgenes checks no path in the program of `bash -c`, so the link checks each
// word. The text after the first `=` counts, as in `--file=/x`, and so does the
// text after a short option, as in `-f/x`.
export function pathState(words: string[], folders: string[], agent: string | undefined, query: Query): string {
  const variants = words.flatMap((word) => [word, word.slice(word.indexOf("=") + 1), word.replace(/^-\w/, "")]);
  const states = [...new Set(variants)]
    .flatMap((path) => (/^[~/]/.test(path) ? [path] : [path, ...folders.map((folder) => `${folder}/${path}`)]))
    .flatMap((path) => [
      query.checkPermission("path", path, agent).state,
      ...(OUTSIDE_PATH.test(path) ? [query.checkPermission("external_directory", path, agent).state] : []),
    ]);
  return strictest(states);
}

// The words of a command that can be paths. A read-only sed script names no
// path, though its regex address can look like one.
export function pathWords(text: string): string[] {
  const words = shellWords(text);
  const readOnly = (word: string) => !/[$`]/.test(word) && READ_ONLY_SED.test(word.replace(SED_ADDRESS, ""));
  return words.filter((word, i) => !readOnly(word) || !runsSed(words, i));
}

// Undefined for a change of folder that the link does not follow.
function enteredFolders(words: string[], folders: string[]): string[] | undefined {
  if (words.some((word) => word.startsWith("CDPATH="))) return undefined;
  if (!/^(cd|pushd|popd)$/.test(commandName(words))) return folders;
  const [first, target, ...rest] = words;
  if (first !== "cd" || !target || /^-|^~[^/]|[*?[]/.test(target) || rest.length) return undefined;
  if (/^[~/]/.test(target)) return [...folders, target];
  return [...folders, target, ...folders.map((folder) => `${folder}/${target}`)];
}

// True when the word at `at` is the script of a `sed` command, after its options.
function runsSed(words: string[], at: number): boolean {
  let i = at - 1;
  while (i >= 0 && SED_OPTION.test(words[i])) i--;
  return /(^|[(`])sed$/.test(words[i] ?? "");
}
