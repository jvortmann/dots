// The panel of the layout, found and toggled by the ids of the stock tabs mod: panel, panel-body and changes.
export function changesShown(root) {
  const panel = find(root, "panel");
  return Boolean(panel && !panel.hidden && find(root, "panel-body")?.active === "changes");
}

export function toggleChanges(root) {
  if (changesShown(root)) return [["layout.hide", { id: "panel" }]];
  return [["layout.select", { stack: "panel-body", child: "changes" }], ["layout.show", { id: "panel" }]];
}

const TAB = "deltoids";

export function toggleDeltoids(spaces, root) {
  const tab = deltoidsTab(spaces);
  if (tab) return [["tab.close", { id: tab.id }]];
  return openDeltoids(root);
}

export function deltoidsTab(spaces) {
  return spaces.find((s) => s.active)?.tabs.find((t) => t.name === TAB) ?? null;
}

export function openDeltoids(root) {
  return [["tab.new", { name: TAB, folder: root, argv: ["exec", "deltoids"] }]];
}

export function focusedFolder(spaces, focused, panes) {
  const pane = panes.find((p) => p.pane === focused?.pane);
  const space = spaces.find((s) => s.active);
  const on = focused?.pane === null ? machineOf(focused.terminal) : space?.machine ?? null;
  return { cwd: pane?.cwd || focused?.cwd || space?.folder, on };
}

export function gitRoots(exec, changed) {
  const roots = new Map();
  return (where) => {
    const key = JSON.stringify(where);
    if (!roots.has(key)) {
      roots.set(key, undefined);
      // A git that cannot run gives no redraw, because a redraw runs it again at once.
      exec("git", ["rev-parse", "--show-toplevel"], where).then(
        (result) => {
          roots.set(key, result.code === 0 ? result.stdout.trim() : null);
          changed();
        },
        () => roots.delete(key),
      ).catch(() => {}); // A bar that the app loaded again cannot redraw.
    }
    return roots.get(key);
  };
}

// A remote terminal address is machine/terminal.
function machineOf(address) {
  return address?.includes("/") ? address.split("/")[0] : null;
}

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}
