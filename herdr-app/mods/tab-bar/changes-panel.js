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

const PANE = "deltoids";

// Moves the focus to the deltoids split of the tab. With no split, it opens one
// on the right, with a small shell under it. A click on Changes and a key can
// both call it.
export async function openOrFocusDeltoids(app, { root, on, program }) {
  const space = spaceOn(app.spaces(), on);
  if (!space) throw new Error(`No space on ${on} to open deltoids in`);
  const tab = space.tabs.find((t) => t.active).id;
  if (!space.active) app.run("space.select", { id: space.id });
  const open = deltoidsSplit(app.panes(), tab);
  if (open) return app.run("pane.focus", { pane: open.pane });
  // A split fails while a terminal block has the focus, so a pane of the tab takes it first.
  if (app.focused()?.pane === null) {
    const split = app.panes().find((p) => p.tab === tab && p.terminal);
    if (!split) throw new Error("No terminal pane in the tab to split for deltoids");
    app.run("pane.focus", { pane: split.pane });
  }
  const { pane, terminal } = app.run("terminal.open", { argv: [program], folder: root, place: "right" });
  app.run("pane.rename", { pane, name: PANE });
  await keepUnder(app, pane, await startShell(app, terminal, root, on));
  app.run("pane.focus", { pane });
}

export function deltoidsSplit(panes, tab) {
  return panes.find((p) => p.tab === tab && p.name === PANE) ?? null;
}

// A shell at the root, as a child of the deltoids terminal, so it ends with
// deltoids. On another machine, hc runs it there, and the parent is that
// machine's own id.
async function startShell(app, terminal, root, on) {
  const there = on ? ["--on", on] : [];
  const parent = on ? terminal.slice(on.length + 1) : terminal;
  const started = await app.exec(`${app.home()}/.local/bin/hc`, ["run", "--bg", "--json", ...there, "--parent", parent, "--no-notify", "--cwd", root]);
  if (started.code !== 0) throw new Error(started.stderr.trim() || `hc run exited with code ${started.code}`);
  return JSON.parse(started.stdout).address;
}

// The shell gets a split under the deltoids pane, about 3 rows high.
async function keepUnder(app, pane, shell) {
  await until(app, () => app.terminals().some((t) => t.address === shell && t.state === "live"), "The shell under deltoids did not start");
  app.run("pane.focus", { pane });
  app.run("terminal.keep", { terminal: shell, place: "down" });
  const below = await until(app, () => app.panes().find((p) => p.terminal === shell)?.pane, "The shell under deltoids got no split");
  app.run("pane.rename", { pane: below, name: "deltoids-shell" });
  app.run("pane.resize", { pane: below, direction: "down", px: 5000 });
  app.run("pane.resize", { pane: below, direction: "up", px: 60 });
}

// The first answer of find, asked again at each draw of the bar, for at most
// 20 draws.
async function until(app, find, failure) {
  for (let draws = 0; ; draws++) {
    const found = find();
    if (found) return found;
    if (draws === 20) throw new Error(failure);
    await app.nextDraw();
  }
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

// A split runs its program with no shell. The login shell of the user gives
// the full path of deltoids.
export function deltoidsOn(exec, changed) {
  return cached(async (on) => {
    const result = await exec("sh", ["-c", 'exec "${SHELL:-/bin/sh}" -lic "command -v deltoids"'], { on });
    const path = result.stdout.trim().split("\n").at(-1);
    return result.code === 0 && path.startsWith("/") ? path : null;
  }, changed);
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
