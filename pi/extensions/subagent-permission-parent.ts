// pi-subagents runs each subagent in the process of the main session. The
// permission extension of a subagent reads PI_SUBAGENT_PARENT_SESSION to send
// its asks to that session. Each start of a session with a UI sets the
// variable to the id of that session. A session with no UI, such as a
// subagent, keeps the value.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function subagentPermissionParent(pi: ExtensionAPI): void {
  pi.on("session_start", (_event, ctx) => {
    if (!ctx.hasUI) return;
    process.env.PI_SUBAGENT_PARENT_SESSION = ctx.sessionManager.getSessionId();
  });
}
