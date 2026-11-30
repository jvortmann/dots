import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type ExtensionAPI, getAgentDir } from "@earendil-works/pi-coding-agent";
import type { Details, Query, Verdict } from "./policy.ts";
import { withoutData } from "./quoted-data.ts";
import { plainSpelling, respelledState } from "./spelling.ts";
import { removesTempOnly } from "./temp-deletes.ts";
import { assignedState, VARIABLE_DELETE, VARIABLE_DELETE_RULES } from "./variables.ts";
import { commandState, wrappedState } from "./wrappers.ts";

const LINK = "permission-authorizer";

export function decide(details: Details, query: Query): Verdict {
  const command = details.command ?? "";
  if (!details.accessIntent?.askingUnits && VARIABLE_DELETE.test(command)) return bashDeny(command, details, query);
  const units = details.accessIntent?.askingUnits ?? [];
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
  const links = new Map<string, Promise<(() => void) | undefined>>();
  pi.events.on("permissions:ready", (data) => {
    const sessionId = (data as { sessionId?: string | null } | undefined)?.sessionId;
    if (!sessionId) return;
    if (!links.has(sessionId)) links.set(sessionId, register(sessionId));
    return links.get(sessionId);
  });
  pi.on("session_shutdown", async () => {
    for (const link of links.values()) (await link)?.();
    links.clear();
  });
}

// pi installs gotgenes in its npm folder, which an extension in this folder
// cannot import by name.
async function register(sessionId: string): Promise<(() => void) | undefined> {
  try {
    const file = createRequire(join(getAgentDir(), "npm", "package.json")).resolve("@gotgenes/pi-permission-system");
    const { getPermissionsService } = await import(pathToFileURL(file).href);
    return getPermissionsService(sessionId)?.registerAuthorizer(LINK, decide);
  } catch {
    return undefined;
  }
}

// The state of one asking unit. The evidence names the full command only when
// the unit is a part of it. A variable that the command sets decides first.
// The link denies a recursive delete of another variable. Any other unit goes
// through the check of a temp delete and the check of its plain name.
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
// asking units. Decide the bash units now: a deny ends it, anything else
// defers.
function bashDeny(command: string, details: Details, query: Query): Verdict {
  const askingUnits = query.checkPermission("bash", command, details.agentName ?? undefined).askingUnits;
  if (!askingUnits) return { kind: "defer" };
  const bash = { agentName: details.agentName, accessIntent: { askingUnits }, payload: { request: { value: command } } };
  return decide(bash, query).kind === "deny" ? { kind: "deny" } : { kind: "defer" };
}

// A unit whose name is not a plain word takes the decision of its plain name.
// A wrapper by its plain name takes the decision of the command that it runs.
function unitState(command: string, matchedPattern: string | undefined, details: Details, query: Query): string {
  const plain = plainSpelling(command);
  if (plain === command) return wrappedState(command, details, query);
  if (plain === undefined) return "ask";
  return respelledState(commandState(plain, details.agentName ?? undefined, query), matchedPattern);
}
