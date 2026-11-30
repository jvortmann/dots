import assert from "node:assert/strict";
import { test } from "node:test";
import { skip, decide, wrapperAsk, shellAsk, openPaths, floored, policy } from "./fixtures.mjs";

test("a wrapper still asks when the policy allows only the whole text of its shell program", { skip }, () => {
  const payloads = ["ls; rm -rf build", "ls && rm -rf build", "ls || rm -rf build", "ls | sh", "ls & rm -rf build", "ls\nrm -rf build"];
  for (const executed of payloads) {
    const command = `timeout 9 bash -c '${executed}'`;
    assert.deepEqual(decide(wrapperAsk(command, executed), policy({ [executed]: "allow" })), { kind: "defer" }, command);
  }
});

test("a wrapper is denied when the policy denies a path that its shell program names", { skip }, () => {
  const states = { "cat /etc/x": "allow", "external_directory /etc/x": "deny" };
  assert.deepEqual(decide(wrapperAsk("bash -c 'cat /etc/x'", "cat /etc/x"), policy(states)), { kind: "deny" });
});

test("a shell program runs when the policy allows each of its commands", { skip }, () => {
  const states = { ls: "allow", pwd: "allow", ...openPaths("ls", "pwd") };
  assert.deepEqual(decide(shellAsk("ls; pwd"), policy(states)), { kind: "allow" });
});

test("a shell program splits at each separator outside quotes", { skip }, () => {
  const programs = ["cd x && make", "cat a | grep b", "ls || pwd", "ls & pwd", "ls\npwd", "ls |& pwd"];
  const states = { "cd x": "allow", make: "allow", "cat a": "allow", "grep b": "allow", ls: "allow", pwd: "allow" };
  const paths = openPaths("cd", "x", "make", "x/make", "cat", "a", "grep", "b", "ls", "pwd");
  for (const program of programs) {
    assert.deepEqual(decide(shellAsk(program), policy({ ...states, ...paths })), { kind: "allow" }, program);
  }
});

test("a shell program runs when its separator is quoted", { skip }, () => {
  const states = { 'echo "a; b"': "allow", ...openPaths("echo", "a; b") };
  assert.deepEqual(decide(shellAsk('echo "a; b"'), policy(states)), { kind: "allow" });
});

test("a shell program asks when the policy asks for one of its commands", { skip }, () => {
  const states = { ls: "allow", "rm -rf build": "ask", ...openPaths("ls", "rm", "-rf", "build") };
  assert.deepEqual(decide(shellAsk("ls; rm -rf build"), policy(states)), { kind: "defer" });
});

test("a shell program is denied when the policy denies one of its commands", { skip }, () => {
  const states = { ls: "allow", "git commit -m x": "deny", ...openPaths("ls", "git", "commit", "-m", "x") };
  assert.deepEqual(decide(shellAsk("ls && git commit -m x"), policy(states)), { kind: "deny" });
});

test("a shell program asks when the policy asks for a path that one of its commands names", { skip }, () => {
  const states = { ls: "allow", "cat ~/.ssh/x": "allow", ...openPaths("ls", "cat", "~/.ssh/x") };
  assert.deepEqual(decide(shellAsk("ls; cat ~/.ssh/x"), policy(states)), { kind: "defer" });
});

test("a shell program runs when its only redirects join two output streams or use /dev/null", { skip }, () => {
  const program = "ls 2>&1 | head >&2; pwd >/dev/null 2>/dev/null; cat a </dev/null; make &>/dev/null";
  const states = { ls: "allow", head: "allow", pwd: "allow", "cat a": "allow", make: "allow" };
  const paths = openPaths("ls", "head", "pwd", "cat", "a", "make");
  assert.deepEqual(decide(shellAsk(program), policy({ ...states, ...paths })), { kind: "allow" });
});

test("a shell program checks each path from the folder that a cd before it enters", { skip }, () => {
  const states = { "external_directory /Users/someone/.ssh/x": "deny" };
  // A cd that fails, or runs in a pipe or in the background, leaves the folder as it was.
  const programs = [
    "cd /Users/someone && cat .ssh/x",
    "cd /Users/someone; cd /nonexistent; cat .ssh/x",
    "cd /Users/someone && cd /tmp | cat .ssh/x",
    "cd /Users/someone && cd /tmp & cat .ssh/x",
  ];
  for (const program of programs) {
    assert.deepEqual(decide(shellAsk(program), policy(states, "allow")), { kind: "deny" }, program);
  }
});

test("a shell program checks the paths of a shell program after a cd from the folder that it enters", { skip }, () => {
  const states = { 'bash -c "cat .ssh/x"': floored("cat .ssh/x"), "external_directory /Users/someone/.ssh/x": "deny" };
  const program = 'cd /Users/someone && bash -c "cat .ssh/x"';
  assert.deepEqual(decide(shellAsk(program), policy(states, "allow")), { kind: "deny" });
});

test("a shell program that the link cannot split is denied when the policy denies the whole program", { skip }, () => {
  assert.deepEqual(decide(shellAsk("(git commit -m x)"), policy({ "(git commit -m x)": "deny" })), { kind: "deny" });
});

test("a shell program still asks when the link cannot tell the folder that a cd enters", { skip }, () => {
  const forms = ["cd", "cd -", "cd -P /x", "cd a b", "A=1 cd /x", "command cd /x", "builtin cd /x", "pushd /x", "popd"];
  const targets = ["cd /U*rs/someone", "cd ~someone", "CDPATH=/Users; cd someone", "export CDPATH=/Users; cd someone"];
  for (const program of [...forms, ...targets].map((cd) => `${cd} && cat .ssh/x`)) {
    assert.deepEqual(decide(shellAsk(program), policy({}, "allow")), { kind: "defer" }, program);
  }
});

test("a shell program still asks when the link cannot split it as the shell does", { skip }, () => {
  const programs = [
    "echo 'a; b",
    "(cd /; rm -rf x)",
    "{ ls; rm -rf x; }",
    "f() { rm -rf x; }; f",
    "f () { rm -rf x; }; f",
    "if true; then rm -rf x; fi",
    "for f in a; do rm -rf x; done",
    "while true; do rm -rf x; done",
    "case a in a) rm -rf x;; esac",
    "! ls; rm -rf x",
    "time ls; rm -rf x",
    "eval ls; rm -rf x",
    "command eval rm -rf x",
    "builtin eval rm -rf x",
    "A=1 eval rm -rf x",
    "ls # it's\nrm -rf x",
    'ls #"\nrm -rf x\n"',
    "ls; echo $(rm -rf x)",
    "ls; echo `rm -rf x`",
    "ls; cat <<EOF\nx\nEOF",
    "ls && \\\nrm -rf x",
    "ls > x; rm -rf x",
    "ls 2>&-; rm -rf x",
    "ls >/dev/null.x; rm -rf x",
    "ls 2>&1x; rm -rf x",
  ];
  // gotgenes asks for each whole program, because it holds `rm -rf x`.
  for (const program of programs) {
    assert.deepEqual(decide(shellAsk(program), policy({ [program]: "ask" }, "allow")), { kind: "defer" }, program);
  }
});
