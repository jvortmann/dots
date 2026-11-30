// Test-only cache. gotgenes compiles the regex of a pattern again on each
// wildcardMatch call, which costs most of the permission test time.
// This bun plugin changes the source of wildcardMatch as bun loads it, so each
// pattern compiles once. The installed package and the live session stay as
// they are.
// Remove this file and its import when gotgenes caches its patterns. The
// plugin then throws, because the wildcardMatch text changed.
import { plugin } from "bun";

const UNCACHED = "return compileWildcardPattern(pattern, null, options).matches(value);";
const CACHED = `const key = (options?.caseInsensitive ? "i" : "-") + (options?.windowsSeparators ? "w" : "-") + pattern;
  let compiled = COMPILED_PATTERNS.get(key);
  if (!compiled) {
    const flags = { caseInsensitive: !!options?.caseInsensitive, windowsSeparators: !!options?.windowsSeparators };
    COMPILED_PATTERNS.set(key, (compiled = compileWildcardPattern(pattern, null, flags)));
  }
  return compiled.matches(value);`;

plugin({
  name: "wildcard-cache",
  setup(build) {
    build.onLoad({ filter: /\/policy\/wildcard-matcher\.ts$/ }, async ({ path }) => {
      const source = await Bun.file(path).text();
      if (!source.includes(UNCACHED)) throw new Error(`wildcardMatch changed in ${path}`);
      return { contents: `${source.replace(UNCACHED, CACHED)}\nconst COMPILED_PATTERNS = new Map();\n`, loader: "ts" };
    });
  },
});
