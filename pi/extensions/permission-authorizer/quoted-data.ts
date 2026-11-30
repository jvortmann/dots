import { ASSIGNMENT, rawWords } from "./shell-words.ts";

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
export const DATA_QUOTE = /'[^']*'|"[^"$`\\]*"/g;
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
export function withoutData(command: string, full = command): string {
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
