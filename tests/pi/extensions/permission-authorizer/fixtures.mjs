import { resolvePiCodingAgent } from "../pi-packages.mjs";

export const skip = !resolvePiCodingAgent() && "needs pi from mise";
const EXTENSION = new URL("../../../../pi/extensions/permission-authorizer/index.ts", import.meta.url).href;
export const { decide, default: extension } = skip ? {} : await import(EXTENSION);

export const INDIRECTION = "<indirection-bash-wrapper>";

// The ask of a bash chain whose units each ask on a rule.
export function chainAsk(...commands) {
  const units = commands.map((command) => ({ command, matchedPattern: "rm -* * ?*" }));
  return {
    agentName: null,
    accessIntent: { surface: "bash", askingUnits: units },
    payload: { request: { value: commands[0], matchedPattern: "rm -* * ?*", executedUnit: null } },
  };
}

// The ask of one unit of a longer command, which gotgenes gives as evidence.
export function commandAsk(full, unit, pattern = "rm -* * ?*") {
  return {
    agentName: null,
    accessIntent: { surface: "bash", askingUnits: [{ command: unit, matchedPattern: pattern }] },
    payload: {
      request: { value: unit, matchedPattern: pattern, executedUnit: null },
      evidence: [{ label: "full command", text: full, detail: null }],
    },
  };
}

// The ask of a wrapper unit, as the bash gate of gotgenes raises it.
export function wrapperAsk(command, executed, pattern = INDIRECTION) {
  return {
    agentName: null,
    accessIntent: { surface: "bash", askingUnits: [{ command, matchedPattern: pattern }] },
    payload: { request: { value: command, matchedPattern: pattern, executedUnit: executed } },
  };
}

// The ask of a `bash -c` unit that runs the given program.
export function shellAsk(program) {
  return wrapperAsk(`bash -c '${program}'`, program, "<opaque-bash-wrapper>");
}

// The rules of the policy that allow each path.
export function openPaths(...paths) {
  return Object.fromEntries(paths.map((path) => [`path ${path}`, "allow"]));
}

// The answer of the policy for a wrapper that runs the given command.
export function floored(executed) {
  return { state: "ask", matchedPattern: INDIRECTION, executedUnit: executed };
}

// A policy query that answers each bash command from a table, and ask for the
// rest, or the fallback state. A key "<agent>: <command>" holds the rule of one
// agent, and a key "<surface> <path>" the rule of a path. A value is a state,
// or a full answer.
export function policy(states, fallback = "ask") {
  const state = (surface, value, agent) =>
    surface === "bash" ? (agent ? states[`${agent}: ${value}`] : states[value]) : states[`${surface} ${value}`];
  return {
    checkPermission: (surface, value, agent) => {
      const answer = state(surface, value, agent) ?? fallback;
      return typeof answer === "string" ? { state: answer } : answer;
    },
  };
}
