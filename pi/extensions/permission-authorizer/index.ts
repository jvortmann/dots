import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { PermissionsReadyEvent, PermissionsService } from "@gotgenes/pi-permission-system";
import type { Details, Query, Verdict } from "./policy.ts";
import { withoutData } from "./quoted-data.ts";
import { removesTempOnly } from "./temp-deletes.ts";
import { assignedState, VARIABLE_DELETE, VARIABLE_DELETE_RULES } from "./variables.ts";
import { unitState } from "./wrappers.ts";

const LINK = "permission-authorizer";
// gotgenes keeps the service of each session in this map on globalThis.
const SERVICES = Symbol.for("@gotgenes/pi-permission-system:session-services");

export function decide(details: Details, query: Query): Verdict {
  const units = details.accessIntent?.askingUnits;
  if (!units) return VARIABLE_DELETE.test(details.command ?? "") ? bashDeny(details.command ?? "", details, query) : { kind: "defer" };
  const allowed: string[] = [];
  for (const { command, matchedPattern } of units) {
    const state = askState(command, matchedPattern, details, query);
    if (state === "deny") return { kind: "deny" };
    if (state === "allow") allowed.push(command);
  }
  if (allowed.length === 0) return { kind: "defer" };
  return allowed.length === units.length ? { kind: "allow" } : { kind: "allow_units", units: allowed };
}

export default function (pi: ExtensionAPI) {
  const links = new Map<string, (() => void) | undefined>();
  pi.events.on("permissions:ready", (data) => {
    const sessionId = (data as PermissionsReadyEvent | undefined)?.sessionId;
    if (sessionId && !links.has(sessionId)) links.set(sessionId, register(sessionId));
  });
  pi.on("session_shutdown", () => {
    for (const dispose of links.values()) dispose?.();
    links.clear();
  });
}

function register(sessionId: string): (() => void) | undefined {
  const services = (globalThis as Record<symbol, Map<string, PermissionsService> | undefined>)[SERVICES];
  try {
    return services?.get(sessionId)?.registerAuthorizer(LINK, decide);
  } catch {
    return undefined;
  }
}

// The evidence names the full command only when the unit is a part of it.
function askState(command: string, matchedPattern: string | undefined, details: Details, query: Query): string {
  const { evidence, request } = details.payload ?? {};
  const full = evidence?.find((item) => item.label === "full command")?.text ?? request?.value ?? "";
  const assigned = assignedState(command, full, details, query);
  if (assigned) return assigned;
  const visible = withoutData(command, full);
  if (visible !== command) {
    const check = query.checkPermission("bash", visible, details.agentName ?? undefined);
    return check.state === "ask" ? askState(visible, check.matchedPattern, details, query) : check.state;
  }
  if (VARIABLE_DELETE_RULES.includes(matchedPattern ?? "")) return "deny";
  return removesTempOnly(command) ? "allow" : unitState(command, matchedPattern, details, query);
}

// The path ask of a bash command comes before its bash ask, and it has no
// asking units. So decide the bash units here: a deny ends it, else defer.
function bashDeny(command: string, details: Details, query: Query): Verdict {
  const askingUnits = query.checkPermission("bash", command, details.agentName ?? undefined).askingUnits;
  const bash = { agentName: details.agentName, accessIntent: { askingUnits }, payload: { request: { value: command } } } as Details;
  return decide(bash, query).kind === "deny" ? { kind: "deny" } : { kind: "defer" };
}
