const PANE = "deltoids";
// The pixels that a pane adds around its rows. A measure gave this value.
const PANE_PX = 13;
const opening = new WeakMap();

// Moves the focus to the deltoids split of the tab. With no split, it opens one
// on the right, with a small shell under it. A click on Changes and a key can
// both call it. While an open runs, a call gives that same open. It never
// closes the split.
export function openOrFocusDeltoids(app, place) {
  if (!opening.has(app)) opening.set(app, openOrFocus(app, place).finally(() => opening.delete(app)));
  return opening.get(app);
}

async function openOrFocus(app, { root, on, program }) {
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
  // deltoids and its shell start with no pane, so that the window shows their
  // two panes in the same frame. After a restart, Herdr gives a kept terminal a
  // shell. The label tells that shell to run deltoids again
  // (zsh/conf/plugins/herdr-restore.zsh).
  const deltoids = await start(app, on, ["--no-parent", "--no-notify", "--label", "restore.cmd=deltoids", "--cwd", root, "--", program]);
  const { shell, pane } = await keepRight(app, deltoids, root, on);
  app.run("pane.rename", { pane, name: PANE });
  await keepUnder(app, pane, shell);
  app.run("pane.focus", { pane });
}

// Starts the shell, then gives deltoids a split on the right once both run.
async function keepRight(app, deltoids, root, on) {
  try {
    const shell = await startShell(app, deltoids, root, on);
    await until(app, () => [deltoids, shell].every((t) => app.terminals().some((x) => x.address === t && x.state === "live")), "deltoids or its shell did not start");
    // run gives null in a mod, so the pane comes from the panes.
    app.run("terminal.keep", { terminal: deltoids, place: "right" });
    const pane = await until(app, () => app.panes().find((p) => p.terminal === deltoids)?.pane, "deltoids got no split");
    return { shell, pane };
  } catch (error) {
    // With no pane, nothing shows deltoids, so it ends, and its shell ends with it.
    await app.exec(hcOf(app), ["kill", deltoids]).catch(() => {});
    throw error;
  }
}

export function deltoidsSplit(panes, tab) {
  return panes.find((p) => p.tab === tab && p.name === PANE) ?? null;
}

// A shell at the root, as a child of the deltoids terminal, so it ends with
// deltoids. So q in deltoids closes both panes. On another machine, hc runs it
// there, and the parent is that machine's own id.
async function startShell(app, terminal, root, on) {
  const parent = on ? terminal.slice(on.length + 1) : terminal;
  return start(app, on, ["--parent", parent, "--no-notify", "--cwd", root]);
}

// A terminal with no pane, from hc run, on the machine. It gives the address.
async function start(app, on, args) {
  const there = on ? ["--on", on] : [];
  const started = await app.exec(hcOf(app), ["run", "--bg", "--json", ...there, ...args]);
  if (started.code !== 0) throw new Error(started.stderr.trim() || `hc run exited with code ${started.code}`);
  return JSON.parse(started.stdout).address;
}

// The shell gets a split under the deltoids pane, about 3 rows high.
async function keepUnder(app, pane, shell) {
  app.run("pane.focus", { pane });
  app.run("terminal.keep", { terminal: shell, place: "down" });
  const unplaced = await rowsOf(app, shell);
  const below = await until(app, () => app.panes().find((p) => p.terminal === shell)?.pane, "The shell under deltoids got no split");
  app.run("pane.rename", { pane: below, name: "deltoids-shell" });
  const look = app.settings();
  // A row is about 1.25 pixels high for each point of the font size. A measure
  // with several fonts and sizes gave this factor.
  const px = shellPx((look.font_size ?? 16) * (look.terminal_line_height ?? 1) * 1.25);
  app.run("layout.resize", { id: below, px });
  // The window lays out the split, and the core then resizes the terminal of
  // the shell. So a change of its rows shows the layout.
  const rows = await until(app, () => resizedRows(app, shell, unplaced), "The shell under deltoids was not laid out");
  // With a zoom the factor can fail. When the row height is at most twice
  // wrong, one more resize uses the row height that the layout shows.
  if (rows !== 3) app.run("layout.resize", { id: below, px: shellPx((px - PANE_PX) / (rows + 0.5)) });
}

// The height in pixels of a pane that holds 3.5 rows of the row height.
function shellPx(row) {
  return Math.round(3.5 * row + PANE_PX);
}

// The rows of the terminal once they change from the rows before. The window
// can first lay out the split at half, before the resize. Only a reading of at
// most 7 rows, twice the 3.5 rows sent, comes from the resize.
async function resizedRows(app, terminal, from) {
  const rows = await rowsOf(app, terminal);
  return rows !== from && rows <= 7 ? rows : null;
}

async function rowsOf(app, terminal) {
  return JSON.parse((await app.exec(hcOf(app), ["get", terminal, "--json"])).stdout).rows;
}

// hc by its full path, because an app that launchd starts has no login PATH.
function hcOf(app) {
  return `${app.home()}/.local/bin/hc`;
}

// The first answer of find, asked again at each draw of the bar, for at most
// 5 seconds.
async function until(app, find, failure) {
  const deadline = app.now() + 5000;
  for (;;) {
    const found = await find();
    if (found) return found;
    if (app.now() >= deadline) throw new Error(failure);
    await app.nextDraw();
  }
}

// The shown space when it is on the machine, else the first space there.
function spaceOn(spaces, on) {
  const shown = spaces.find((s) => s.active);
  if ((shown?.machine ?? null) === on) return shown;
  return spaces.find((s) => (s.machine ?? null) === on);
}

// The folder of the focused pane, and its machine. For a focused terminal
// block, the machine is the machine of that terminal, so deltoids opens there.
// Else it is the machine of the shown space.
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
