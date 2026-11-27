// The adapter for the fork of pi-permission-system. It prints
// "<decision> <argument>" for each argument, as the extension decides under the
// policy file. It checks each command and never runs it. An argument such as
// `write:/path` checks that path for that tool, in the form of a policy key.
// Env: EXTENSION is the extension folder, POLICY the policy file, and SCRATCH
// an empty folder.
const { PermissionManager } = await import(process.env.EXTENSION + "/src/permission-manager.ts");
const manager = new PermissionManager({
  globalConfigPath: process.env.POLICY,
  agentsDir: process.env.SCRATCH + "/agents",
  legacyGlobalSettingsPath: process.env.SCRATCH + "/settings.json",
  globalMcpConfigPath: process.env.SCRATCH + "/mcp.json",
  mcpServerNames: [],
});
for (const command of process.argv.slice(2)) {
  const path = command.match(/^(external_directory|write|edit):(\/.*)$/);
  const check = path
    ? manager.checkPermission(path[1], { path: path[2], cwd: process.env.SCRATCH })
    : manager.checkPermission("bash", { command });
  console.log(check.state + " " + command.replaceAll("\\", "\\\\").replaceAll("\n", "\\n"));
}
