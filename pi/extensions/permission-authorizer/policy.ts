export type {
  AuthorizerVerdict as Verdict,
  PermissionQuery as Query,
  PromptPermissionDetails as Details,
} from "@gotgenes/pi-permission-system";

export function strictest(states: string[]): string {
  return states.includes("deny") ? "deny" : states.every((state) => state === "allow") ? "allow" : "ask";
}
