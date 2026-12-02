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
  return cached(async (where) => {
    const result = await exec("git", ["rev-parse", "--show-toplevel"], where);
    return result.code === 0 ? result.stdout.trim() : null;
  }, changed);
}

// The tab runs deltoids in the login shell of the user, so the check asks that same shell.
export function deltoidsOn(exec, changed) {
  return cached(async (on) => (await exec("sh", ["-c", 'exec "${SHELL:-/bin/sh}" -lic "command -v deltoids"'], { on })).code === 0, changed);
}

// The answer of ask for each input, or undefined until it comes. ask runs once
// for each input.
function cached(ask, changed) {
  const answers = new Map();
  return (input) => {
    const key = JSON.stringify(input);
    if (!answers.has(key)) {
      answers.set(key, undefined);
      // An ask that cannot run gives no redraw, because a redraw runs it again at once.
      ask(input).then(
        (answer) => {
          answers.set(key, answer);
          changed();
        },
        () => answers.delete(key),
      ).catch(() => {}); // A bar that the app loaded again cannot redraw.
    }
    return answers.get(key);
  };
}

// A remote terminal address is machine/terminal.
function machineOf(address) {
  return address?.includes("/") ? address.split("/")[0] : null;
}
