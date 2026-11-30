import assert from "node:assert/strict";
import { test } from "node:test";
import { skip, decide, commandAsk, policy } from "./fixtures.mjs";

test("a scratch delete still asks when the command sets its variable to a path that climbs out", { skip }, () => {
  const ask = commandAsk("x=../../Users/x; rm -rf /tmp/scratch/$x", "rm -rf /tmp/scratch/$x");
  assert.deepEqual(decide(ask, policy({})), { kind: "defer" });
});

test("a delete by a variable still asks when the link cannot be sure of the value that the command sets", { skip }, () => {
  const unsure = [
    "for i in 1; do :; W=/tmp/scratch/x; done; rm -rf $W/y", "f() { :; W=/tmp/scratch/x; }; f; rm -rf $W/y",
    "(:\nW=/tmp/scratch/x\n); rm -rf $W/y", "false && W=/tmp/scratch/x; rm -rf $W/y", "W=/tmp/scratch/x & rm -rf $W/y",
    "W=/tmp/scratch/x | :; rm -rf $W/y", "W=$(echo /tmp/scratch/x); rm -rf $W/y", "W=/tmp/scratch/x; read W; rm -rf $W/y",
    "W=/tmp/scratch/x; export W=/; rm -rf $W/y", "W=/tmp/scratch/x; W=/; rm -rf $W/y", "rm -rf $W/y; W=/tmp/scratch/x",
    "W=/tmp/scratch/x rm -rf $W/y", "W=/tmp/scratch/x; if :; then rm -rf $W/y; fi", "false &&\nW=/tmp/scratch/x; rm -rf $W/y",
    "echo |\nW=/tmp/scratch/x; rm -rf $W/y", "false && # c\nW=/tmp/scratch/x; rm -rf $W/y", "IFS=/; W=/tmp/scratch/x; rm -rf $W/y",
    "W=/tmp/scratch/x; . ./f; rm -rf $W/y", "W=/tmp/scratch/x; source ./f; rm -rf $W/y", "W=$HOME; rm -rf $W/y",
  ];
  for (const full of unsure) {
    const ask = commandAsk(full, "rm -rf $W/y", "*rm -r? $*");
    assert.deepEqual(decide(ask, policy({})), { kind: "defer" }, full);
  }
});
