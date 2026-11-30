export const ASSIGNMENT = /^[A-Za-z_]\w*=/;
// Words that start a shell construct, and `eval`, which runs its words as a program.
export const RESERVED = /^(!|case|coproc|do|done|elif|else|esac|eval|fi|for|function|if|select|then|time|until|while)$/;
// A redirect that only joins two output streams, or reads or writes /dev/null.
export const HARMLESS_REDIRECT = /^(\d*(>>?|&>>?|<) *\/dev\/null|\d*>&\d)(?=$|[\s;&|])/;
export const PLAIN_VARIABLE = /\$\{\w+(:\?)?\}/g;

// Inside one kind of quote, the other kind is text.
export function nextQuote(quote: string, char: string): string {
  if (quote) return char === quote ? "" : quote;
  return char === "'" || char === '"' ? char : "";
}

export function shellWords(text: string): string[] {
  return splitWords(text, false);
}

export function rawWords(text: string): string[] {
  return splitWords(text, true);
}

export function commandName(words: string[]): string {
  return words.find((word) => !ASSIGNMENT.test(word) && !/^(builtin|command|exec)$/.test(word)) ?? "";
}

function splitWords(text: string, withQuotes: boolean): string[] {
  const words = [""];
  let quote = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    // Inside double quotes, a backslash and the next character stay in the
    // word. That character cannot end the quote, as in "a\"b".
    if (quote === '"' && char === "\\" && i + 1 < text.length) {
      words[words.length - 1] += char + text[++i];
      continue;
    }
    const next = nextQuote(quote, char);
    if (!quote && /\s/.test(char)) words.push("");
    else if (withQuotes || next === quote) words[words.length - 1] += char;
    quote = next;
  }
  return words.filter(Boolean);
}
