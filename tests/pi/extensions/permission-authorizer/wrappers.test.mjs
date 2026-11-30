import assert from "node:assert/strict";
import { test } from "node:test";
import { skip, decide, wrapperAsk, openPaths, floored, policy } from "./fixtures.mjs";

test("a wrapper runs when the policy allows the command it runs", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("env FOO=bar make", "make"), policy({ make: "allow" })), { kind: "allow" });
});

test("a wrapper is denied when the policy denies the command it runs", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("env FOO=bar git push", "git push"), policy({ "git push": "deny" })), { kind: "deny" });
});

test("a wrapper still asks when the policy asks for the command it runs", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("env FOO=bar rm -rf build", "rm -rf build"), policy({ make: "allow" })), { kind: "defer" });
});

test("the command a wrapper runs is checked against the rules of the agent that asked", { skip }, () => {
  const ask = { ...wrapperAsk("env FOO=bar make", "make"), agentName: "Explore" };
  assert.deepEqual(decide(ask, policy({ make: "allow", "Explore: make": "deny" })), { kind: "deny" });
});

test("a wrapper that a rule asks for still asks", { skip }, () => {
  assert.deepEqual(decide(wrapperAsk("sudo ls", "ls", "sudo*"), policy({ ls: "allow" })), { kind: "defer" });
});

test("a wrapper still asks when its words could hide another command", { skip }, () => {
  const asks = [
    ["timeout $T cat x", "cat x"],
    ["env FOO=`id` cat x", "cat x"],
    ["watch cat x \\; rm y", "cat x \\; rm y"],
    ["parallel cat ::: x", "cat"],
    ["timeout 9 bash -c 'cat x > /etc/hosts'", "cat x > /etc/hosts"],
    ["timeout 9 bash -c 'cat < x'", "cat < x"],
    ["timeout 9 bash -c 'echo \\\"; rm -rf build'", "echo \\\"; rm -rf build"],
  ];
  for (const [command, executed] of asks) {
    assert.deepEqual(decide(wrapperAsk(command, executed), policy({ [executed]: "allow" })), { kind: "defer" }, command);
  }
});

test("a wrapper runs when only a quoted word of the command that it runs holds a separator", { skip }, () => {
  const executed = "make 'a|b' \"c; d\"";
  assert.deepEqual(decide(wrapperAsk(`env FOO=1 ${executed}`, executed), policy({ [executed]: "allow" })), { kind: "allow" });
});

test("a wrapper runs a command whose words hold a brace", { skip }, () => {
  const executed = "ps -o pid -p {}";
  assert.deepEqual(decide(wrapperAsk(`xargs -I{} ${executed}`, executed), policy({ [executed]: "allow" })), { kind: "allow" });
});

test("a wrapper inside the shell program of a wrapper takes the decision of the command that it runs", { skip }, () => {
  const states = { make: "allow", "env B=1 make": floored("make"), ...openPaths("env", "B=1", "1", "make") };
  assert.deepEqual(decide(wrapperAsk("timeout 5 bash -c 'env B=1 make'", "env B=1 make"), policy(states)), { kind: "allow" });
});

test("a wrapper inside the shell program of a wrapper is denied when the policy denies the command that it runs", { skip }, () => {
  const states = { "git stash": "deny", "env B=1 git stash": floored("git stash") };
  assert.deepEqual(decide(wrapperAsk("bash -c 'env B=1 git stash'", "env B=1 git stash"), policy(states)), { kind: "deny" });
});

test("a wrapper that a rule asks for still asks when another wrapper runs it", { skip }, () => {
  const sudo = { state: "ask", matchedPattern: "sudo*", executedUnit: "make" };
  const states = { make: "allow", "sudo make": sudo, ...openPaths("sudo", "make") };
  const asks = [
    ["env A=1 sudo make", "make"],
    ["timeout 5 sudo make", "make"],
    ["bash -c 'sudo make'", "sudo make"],
  ];
  for (const [command, executed] of asks) {
    assert.deepEqual(decide(wrapperAsk(command, executed), policy(states)), { kind: "defer" }, command);
  }
});

test("a wrapper that the policy denies is denied when another wrapper runs it", { skip }, () => {
  const doas = { state: "deny", matchedPattern: "doas*", executedUnit: "make" };
  const states = { make: "allow", "doas make": doas, ...openPaths("doas", "make") };
  const denies = [
    ["env A=1 doas make", "make"],
    ["timeout 5 doas make", "make"],
    ["env A=1 /usr/bin/doas make", "make"],
    ["bash -c 'doas make'", "doas make"],
  ];
  for (const [command, executed] of denies) {
    assert.deepEqual(decide(wrapperAsk(command, executed), policy(states)), { kind: "deny" }, command);
  }
});

test("a wrapper that another wrapper runs by its full path takes the decision of its plain name", { skip }, () => {
  const states = {
    make: "allow",
    "/usr/bin/nice make": { state: "ask", matchedPattern: "/*", executedUnit: "make" },
    "nice make": { state: "allow", matchedPattern: "*", executedUnit: "make" },
  };
  assert.deepEqual(decide(wrapperAsk("env A=1 /usr/bin/nice make", "make"), policy(states)), { kind: "allow" });
});

test("a wrapper runs a command whose words name a wrapper that the policy denies", { skip }, () => {
  const states = { "echo doas make": "allow", "doas make": { state: "deny", matchedPattern: "doas*", executedUnit: "make" } };
  assert.deepEqual(decide(wrapperAsk("env A=1 echo doas make", "echo doas make"), policy(states)), { kind: "allow" });
});
