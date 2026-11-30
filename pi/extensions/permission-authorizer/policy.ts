// The verdict of the link, and the ask and the policy query that gotgenes
// gives it.
export type Verdict = { kind: "allow" | "deny" | "defer" } | { kind: "allow_units"; units: string[] };
export type Units = readonly { command: string; matchedPattern?: string }[];
export type Query = {
  checkPermission(
    surface: string,
    value?: string,
    agentName?: string,
  ): { state: string; matchedPattern?: string; executedUnit?: string; askingUnits?: Units };
};
export type Details = {
  agentName?: string | null;
  command?: string;
  accessIntent?: { askingUnits?: Units };
  payload?: {
    request?: { value?: string; matchedPattern?: string | null; executedUnit?: string | null };
    evidence?: readonly { label: string; text: string }[];
  };
};

export function strictest(states: string[]): string {
  return states.includes("deny") ? "deny" : states.every((state) => state === "allow") ? "allow" : "ask";
}
