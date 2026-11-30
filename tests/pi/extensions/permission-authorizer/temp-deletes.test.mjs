import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { skip, decide, chainAsk, policy } from "./fixtures.mjs";

test("a cleanup that removes only temp files runs", { skip }, () => {
  const ask = chainAsk(
    "rm -r /tmp/scratch/changelog.pJhk7X /tmp/scratch/pi161-probe.axDgr4",
    "rm /tmp/commit-16-bump-3.3.0.txt /tmp/commit-16-changelog-3.3.0.txt /tmp/commit-20-changelog-headings.txt /tmp/commit-21-fallback-host.txt",
  );
  assert.deepEqual(decide(ask, policy({})), { kind: "allow" });
});

test("in a chain only the units that remove temp files run, and the rest still ask", { skip }, () => {
  const ask = chainAsk("rm -r /tmp/scratch/a.X", "rm -r build", "rm -f /tmp/b.txt");
  assert.deepEqual(decide(ask, policy({})), { kind: "allow_units", units: ["rm -r /tmp/scratch/a.X", "rm -f /tmp/b.txt"] });
});

test("a delete still asks when a target is not a literal path", { skip }, () => {
  const commands = ["rm -r /tmp/$name", "rm -r /tmp/*.txt", "rm /tmp/a?", "rm /tmp/{a,b}", "rm /tmp/`x`", "rm /tmp/a\\ b"];
  for (const command of [...commands, 'rm -rf "/tmp/${name:?}"']) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete still asks when a target climbs out of the temp folder", { skip }, () => {
  for (const command of ["rm -r /tmp/x/../..", "rm -rf /tmp/..", "rm -rf /tmp/../Users"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete below each temp folder runs", { skip }, () => {
  for (const command of ["rm -rf /private/tmp/a.X", `rm -r ${tmpdir()}/b.Y/c`, "rm -rf -- /tmp/d.Z"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "allow" }, command);
  }
});

test("a delete still asks when a target is a temp folder itself", { skip }, () => {
  const roots = ["/tmp/", "/tmp//", "/tmp/.", "/private/tmp/", `${tmpdir()}/`, "/tmp/scratch", "/tmp/scratch/", "/private/tmp/scratch"];
  // The disk of a Mac ignores letter case, so /tmp/SCRATCH is /tmp/scratch.
  roots.push("/tmp/SCRATCH", "/TMP/", "/private/tmp/Scratch");
  for (const root of roots) {
    assert.deepEqual(decide(chainAsk(`rm -rf ${root}`), policy({})), { kind: "defer" }, root);
  }
});

// The rm of macOS reads no option after the first target.
test("a delete still asks when a word after -- or after a target starts with a dash", { skip }, () => {
  for (const command of ["rm -- /tmp/a.X -foo", "rm /tmp/a.X -rf", "rm -rf -- -x"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

// rm follows a link that a slash ends, and other users can write to /tmp.
test("a delete still asks when a target ends in a slash", { skip }, () => {
  for (const command of ["rm -rf /tmp/a.X/", `rm -r ${tmpdir()}/b.Y/`]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete still asks inside the worktree of a subagent", { skip }, () => {
  for (const command of [`rm -r ${tmpdir()}/pi-agent-1a2b-x/build`, "rm -rf /tmp/pi-agent-3c4d-y", "rm -rf /tmp/PI-Agent-5e6f-z"]) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});

test("a delete of a scratch folder named by a variable that must be set runs", { skip }, () => {
  assert.deepEqual(decide(chainAsk('rm -rf "/tmp/scratch/${name:?}"'), policy({})), { kind: "allow" });
});

test("a delete of scratch targets that hold a variable or a glob runs", { skip }, () => {
  const commands = [
    "rm -rf /tmp/scratch/${C:?}.txt /tmp/scratch/lastC_*", 'rm -rf "/tmp/scratch/$x" /tmp/scratch/${y}', "rm -r /tmp/scratch/a.X /tmp/scratch/b*",
    "rm -rf /private/tmp/scratch/$x",
  ];
  for (const command of commands) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "allow" }, command);
  }
});

test("a delete of a scratch target still asks when it climbs, ends in a slash, globs every folder or computes its name", { skip }, () => {
  const targets = [
    "/tmp/scratch/$x/..", "/tmp/scratch/a.X/", "/tmp/scratch/*", "/tmp/scratch/*/x", "/tmp/scratch//x", '"/tmp/scratch/${x:-y}"',
    "/tmp/scratch/$(x)", "/tmp/scratch/`x`", "/tmp/scratch/pi-agent-1a2b", "'/tmp/scratch/$x'", '"/tmp/scratch/x',
    "/tmp/scratch/{.,}./{.,}./x", "/tmp/scratch/*.*", "/tmp/scratch/[a-z]*", "/tmp/scratch/{*,}",
  ];
  for (const target of targets) {
    assert.deepEqual(decide(chainAsk(`rm -rf /tmp/scratch/a.X ${target}`), policy({})), { kind: "defer" }, target);
  }
});

test("a delete still asks when a target lies outside the temp folders", { skip }, () => {
  const commands = ["rm -r build", "rm -f ~/x", "rm -rf /tmp/a.X /Users/someone/x", "rm -rf /tmp/a.X build", "rmdir /tmp/a.X", "rm -rf"];
  for (const command of commands) {
    assert.deepEqual(decide(chainAsk(command), policy({})), { kind: "defer" }, command);
  }
});
