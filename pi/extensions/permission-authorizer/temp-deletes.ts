import { tmpdir } from "node:os";
import { PLAIN_VARIABLE } from "./shell-words.ts";

const LITERAL_PATH = /^\/[\w.@%+=:,/-]+$/;
// A target in /tmp/scratch can hold a variable or a glob. An empty variable
// then deletes every scratch folder, and the user accepts that risk.
const SCRATCH_TARGET = /^\/(private\/)?tmp\/scratch\/[\w.@%+=:,\/\-*?[\]{}$]+$/;
// Lower case, because the disk of a Mac ignores letter case.
const TEMP_ROOTS = ["/tmp", "/private/tmp", tmpdir(), "/tmp/scratch", "/private/tmp/scratch"].map((root) => root.toLowerCase());

export function removesTempOnly(command: string): boolean {
  const [name, ...args] = command.trim().split(/\s+/);
  const first = args.findIndex((arg) => arg === "--" || !arg.startsWith("-"));
  const targets = first < 0 ? [] : args.slice(args[first] === "--" ? first + 1 : first);
  return name === "rm" && targets.length > 0 && targets.every((target) => isScratchTarget(target) || isTempPath(target));
}

// A target that climbs, ends in a slash, or starts its name with a glob still
// asks. So does a brace or a parameter expansion such as `${name:-x}`.
function isScratchTarget(target: string): boolean {
  const path = target.replace(/^"(.*)"$/, "$1").toLowerCase();
  const name = path.slice(path.indexOf("/scratch/") + "/scratch/".length);
  return (
    SCRATCH_TARGET.test(path) &&
    !path.includes("..") &&
    !path.includes("pi-agent-") &&
    !path.endsWith("/") &&
    !/[{}]/.test(path.replace(PLAIN_VARIABLE, "")) &&
    !/^[*?[/]|^$/.test(name)
  );
}

function isTempPath(target: string): boolean {
  const path = target.toLowerCase();
  const segments = path.split("/").slice(1);
  return (
    LITERAL_PATH.test(path) &&
    segments.every((segment) => !["", ".", ".."].includes(segment) && !segment.startsWith("pi-agent-")) &&
    !TEMP_ROOTS.includes(path) &&
    TEMP_ROOTS.some((root) => path.startsWith(`${root}/`))
  );
}
