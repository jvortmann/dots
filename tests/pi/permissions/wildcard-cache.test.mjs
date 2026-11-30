import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { test } from "node:test";

const CACHE = new URL("wildcard-cache.ts", import.meta.url).pathname;
const EXTENSION = new URL("../../../pi/npm/node_modules/@gotgenes/pi-permission-system", import.meta.url).pathname;
const skip = spawnSync("bun", ["--version"], { stdio: "ignore" }).status !== 0 && "needs bun";

test("keeps apart the match options of one pattern", { skip: skip || (!existsSync(EXTENSION) && "needs gotgenes") }, (t) => {
  const dir = scratch(t);
  const tsconfig = write(dir, "tsconfig.json", JSON.stringify({ compilerOptions: { paths: { "#src/*": [`${EXTENSION}/src/*`] } } }));
  const calls = [
    ["A*", "a", { caseInsensitive: true }], ["A*", "a"],
    ["x/*", "x\\y", { windowsSeparators: true }], ["x/*", "x\\y"],
  ];

  const run = load(dir, `${EXTENSION}/src/policy/wildcard-matcher.ts`,
    `console.log(${JSON.stringify(calls)}.map((call) => wildcardMatch(...call)).join(" "));`,
    [`--tsconfig-override=${tsconfig}`]);

  assert.equal(run.stdout, "true false true false\n");
});

test("refuses a wildcard matcher whose wildcardMatch changed", { skip }, (t) => {
  const dir = scratch(t);
  const matcher = write(dir, "src/policy/wildcard-matcher.ts", "export function wildcardMatch() { return true; }\n");

  const run = load(dir, matcher, "");

  assert.equal(run.status, 1);
  assert.match(run.stderr, /wildcardMatch changed in .*\/src\/policy\/wildcard-matcher\.ts/);
});

function scratch(t) {
  const dir = mkdtempSync(`${tmpdir()}/wildcard-cache-`);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function write(dir, name, text) {
  const file = `${dir}/${name}`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}

// Runs `code` in bun after the cache and the matcher load, in that order.
function load(dir, matcher, code, flags = []) {
  const entry = write(dir, "load.ts", `import ${JSON.stringify(CACHE)};
const { wildcardMatch } = await import(${JSON.stringify(matcher)});
${code}
`);
  return spawnSync("bun", [...flags, entry], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 10000 });
}
