// The inline form of each interpreter that reads its program from a heredoc.
const INLINE_FORMS: Record<string, string> = {
  "python3 -": "python3 -c",
  python3: "python3 -c",
  "node -": "node -e",
  node: "node -e",
  "bun -": "bun -e",
  "ruby -": "ruby -e",
  "perl -": "perl -e",
  bash: "bash -c",
  "bash -s": "bash -c",
  sh: "sh -c",
};
// Output redirects after the marker, then the end of the line or a `|`, `;`
// or `&`. A word or an input redirect there changes what the interpreter runs.
const SAFE_TAIL = /^(\s*(\d*>>?|&>>?|\d*>&)\s*[\w./@%+=:,-]+)*\s*([|;&][\s\S]*)?$/;

type Heredoc = { command: number; operator: number; end: number; delimiter: string };

// The text with each quoted heredoc that feeds an interpreter rewritten as
// inline code, as in `python3 -c '...'`. A quoted heredoc runs nothing in its
// body before the interpreter reads it. Undefined when the text has no such
// heredoc, or has a part that the link cannot read.
export function inlineHeredocs(text: string): string | undefined {
  let out = "";
  let at = 0;
  let found = false;
  while (at < text.length) {
    const line = scanLine(text, at);
    if (!line) return undefined;
    if (!line.heredoc) {
      out += text.slice(at, line.end + 1);
      at = line.end + 1;
      continue;
    }
    const { command, operator, end, delimiter } = line.heredoc;
    const owner = text.slice(command, operator);
    const form = INLINE_FORMS[owner.trim().split(/\s+/).join(" ")];
    const tail = text.slice(end, line.end);
    const body = bodyOf(text, line.end + 1, delimiter);
    if (!form || !SAFE_TAIL.test(tail) || !body) return undefined;
    out += `${text.slice(at, command)}${owner.match(/^\s*/)?.[0]}${form} ${singleQuoted(body.text)}${tail}${body.next > text.length ? "" : "\n"}`;
    at = body.next;
    found = true;
  }
  return found ? out : undefined;
}

// One line of the program, up to a new line outside quotes. It notes the one
// heredoc of the line, and the start of the command that owns it. Undefined
// for a substitution, a comment, a line that goes on, a second heredoc or an
// unquoted heredoc.
function scanLine(text: string, from: number): { end: number; heredoc?: Heredoc } | undefined {
  let quote = "";
  let command = from;
  let heredoc: Heredoc | undefined;
  for (let i = from; i < text.length; i++) {
    const char = text[i];
    const pair = text.slice(i, i + 2);
    if (quote === "'") {
      if (char === "'") quote = "";
    } else if (char === "\\") {
      if (text[i + 1] === "\n") return undefined;
      i++;
    } else if (char === "`" || pair === "$(") {
      return undefined;
    } else if (quote) {
      if (char === '"') quote = "";
    } else if (char === "\n") {
      return { end: i, heredoc };
    } else if (char === "'" || char === '"') {
      quote = char;
    } else if (pair === "<(" || pair === ">(" || (char === "#" && /^$|[\s;&|]/.test(text[i - 1] ?? ""))) {
      return undefined;
    } else if (pair === "<<") {
      const delimiter = text.slice(i + 2).match(/^[ \t]*('(\w+)'|"(\w+)"|\\(\w+))(?=$|[\s;&|<>)])/);
      if (heredoc || !delimiter) return undefined;
      heredoc = { command, operator: i, end: i + 2 + delimiter[0].length, delimiter: delimiter[2] ?? delimiter[3] ?? delimiter[4] };
      i = heredoc.end - 1;
    } else if (/[;&|]/.test(char) && !/[<>]/.test(text[i - 1] ?? "") && text[i + 1] !== ">") {
      command = i + 1;
    }
  }
  return quote ? undefined : { end: text.length, heredoc };
}

// The body from `from` up to the line that holds only the delimiter, and the
// index after that line.
function bodyOf(text: string, from: number, delimiter: string): { text: string; next: number } | undefined {
  for (let start = from; start <= text.length; ) {
    const end = text.indexOf("\n", start) < 0 ? text.length : text.indexOf("\n", start);
    if (text.slice(start, end) === delimiter) return { text: text.slice(from, Math.max(from, start - 1)), next: end + 1 };
    if (end === text.length) return undefined;
    start = end + 1;
  }
  return undefined;
}

function singleQuoted(text: string): string {
  return `'${text.replaceAll("'", "'\\''")}'`;
}
