export const ASSIGNMENT = /^[A-Za-z_]\w*=/;
// The words that start a construct of the shell, and `eval`, which runs its
// words as a program.
export const RESERVED = /^(!|case|coproc|do|done|elif|else|esac|eval|fi|for|function|if|select|then|time|until|while)$/;
// A redirect that only joins two output streams, or reads or writes /dev/null.
export const HARMLESS_REDIRECT = /^(\d*(>>?|&>>?|<) *\/dev\/null|\d*>&\d)(?=$|[\s;&|])/;
export const PLAIN_VARIABLE = /\$\{\w+(:\?)?\}/g;

// The quote that is open after the character, when `quote` is open before it.
// Inside one kind of quote, the other kind is text.
export function nextQuote(quote: string, char: string): string {
  if (quote) return char === quote ? "" : quote;
  return char === "'" || char === '"' ? char : "";
}

// The words of a command, split at a space outside quotes, without their quotes.
export function shellWords(text: string): string[] {
  return splitWords(text, false);
}

// The words of a command, split at a space outside quotes, with their quotes.
export function rawWords(text: string): string[] {
  return splitWords(text, true);
}

// The name of the program that the shell runs, after any assignments and after
// `builtin`, `command` or `exec`.
export function commandName(words: string[]): string {
  return words.find((word) => !ASSIGNMENT.test(word) && !/^(builtin|command|exec)$/.test(word)) ?? "";
}

function splitWords(text: string, withQuotes: boolean): string[] {
  const words = [""];
  let quote = "";
  for (const char of text) {
    const next = nextQuote(quote, char);
    if (!quote && /\s/.test(char)) words.push("");
    else if (withQuotes || next === quote) words[words.length - 1] += char;
    quote = next;
  }
  return words.filter(Boolean);
}
