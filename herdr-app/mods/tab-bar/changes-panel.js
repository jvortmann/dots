const TAB = "deltoids";
// exec replaces the shell of the tab, so the tab closes when deltoids quits.
const ARGV = ["exec", "deltoids"];

export function toggleDeltoids(spaces, root, on = null) {
  const tab = deltoidsTab(spaces, on);
  if (tab) return [["tab.close", { id: tab.id }]];
  return openDeltoids(spaces, root, on);
}

export function deltoidsTab(spaces, on = null) {
  return spaceOn(spaces, on)?.tabs.find((t) => t.name === TAB) ?? null;
}

export function openDeltoids(spaces, root, on = null) {
  const target = spaceOn(spaces, on);
  // For space.new, "" is this computer, and null takes the machine of the shown space.
  if (!target) return [["space.new", { machine: on ?? "", tab: TAB, folder: root, argv: ARGV }]];
  const space = target.active ? {} : { space: target.id };
  return [["tab.new", { name: TAB, ...space, folder: root, argv: ARGV }]];
}

// The shown space when it is on the machine, else the first space there.
function spaceOn(spaces, on) {
  const shown = spaces.find((s) => s.active);
  if ((shown?.machine ?? null) === on) return shown;
  return spaces.find((s) => (s.machine ?? null) === on);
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
