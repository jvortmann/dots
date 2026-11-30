import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { AuthorizerVerdict, PermissionQuery, PermissionsReadyEvent, PermissionsService, PromptPermissionDetails } from "@gotgenes/pi-permission-system";

// gotgenes keeps the service of each session in this map on globalThis.
const SERVICES = Symbol.for("@gotgenes/pi-permission-system:session-services");
const WRAPPERS = ["<indirection-bash-wrapper>", "<opaque-bash-wrapper>"];
const UNPARSED = "<unparsed-bash-subtree>";

// gotgenes asks for a wrapper and for a command that it cannot parse, also
// when no rule asks. The link decides each such unit.
export function decide(details: PromptPermissionDetails, query: PermissionQuery): AuthorizerVerdict {
  const units = details.accessIntent?.askingUnits ?? [];
  const states = units.map(({ command, matchedPattern }) => unitState(command, matchedPattern, details.agentName ?? undefined, query));
  if (states.includes("deny")) return { kind: "deny" };
  const allowed = units.filter((_, i) => states[i] === "allow").map(({ command }) => command);
  if (allowed.length === 0) return { kind: "defer" };
  return allowed.length === units.length ? { kind: "allow" } : { kind: "allow_units", units: allowed };
}

export default function (pi: ExtensionAPI) {
  const links = new Map<string, (() => void) | undefined>();
  pi.events.on("permissions:ready", (data) => {
    const sessionId = (data as PermissionsReadyEvent | undefined)?.sessionId;
    const services = (globalThis as Record<symbol, Map<string, PermissionsService> | undefined>)[SERVICES];
    if (sessionId && !links.has(sessionId)) links.set(sessionId, services?.get(sessionId)?.registerAuthorizer("permission-authorizer", decide));
  });
  pi.on("session_shutdown", () => {
    for (const dispose of links.values()) dispose?.();
    links.clear();
  });
}

// A unit that a rule asks for keeps its ask. A floor allows, unless the
// command that gotgenes shows in the wrapper gets a deny or an ask.
function unitState(command: string, pattern: string | undefined, agent: string | undefined, query: PermissionQuery): string {
  if (pattern === UNPARSED) return "allow";
  if (!WRAPPERS.includes(pattern ?? "")) return "ask";
  const inner = query.checkPermission("bash", command, agent).executedUnit;
  if (!inner || inner === command) return "allow";
  const check = query.checkPermission("bash", inner, agent);
  if (check.state === "deny" || deniesPath(inner, agent, query)) return "deny";
  if (check.state !== "ask") return check.state;
  const verdict = decide({ agentName: agent, accessIntent: { askingUnits: check.askingUnits } } as PromptPermissionDetails, query).kind;
  return verdict === "allow" || verdict === "deny" ? verdict : "ask";
}

// gotgenes misses some paths in the program of `bash -c`. Text in single
// quotes is data, such as the pattern of rg.
function deniesPath(inner: string, agent: string | undefined, query: PermissionQuery): boolean {
  const words = inner.replace(/'[^']*'/g, " ").split(/[\s;&|<>()"]+/).filter(Boolean);
  return words.some((word) => query.checkPermission("path", word, agent).state === "deny");
}
