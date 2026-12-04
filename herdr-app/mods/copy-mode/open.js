// The steps that open copy mode, apart from the app, so that a test can run
// them. `app` holds the calls of the app that they use: exec, hc, run,
// terminals, theme and home.

// The label in which a warm nvim gives the address of its server.
const LABEL = "copy-mode.standby";

// The app shows the warm nvim in the pane first, so the keys that the user
// types right after ctrl-a [ go to nvim and not to the source terminal. nvim
// keeps them until copy mode has drawn the source terminal.
export async function openCopyMode(app, { source, pane, nvim }) {
  app.run("terminal.show", { terminal: nvim.address, pane });
  const t = app.theme();
  const selection = { fg: t.ansi8, bg: t.ansi3 };
  const result = await app.exec("nvim", ["--server", nvim.labels[LABEL], "--remote-expr", `v:lua.copy_mode_open(${JSON.stringify(source)}, ${JSON.stringify(selection)})`]);
  if (result.code !== 0) {
    await app.hc(["kill", nvim.address]);
    throw new Error((result.stderr || result.stdout || `nvim exited with code ${result.code}`).split("\n")[0]);
  }
}

// The copy nvim of each pane. A pane.focus onto the pane in copy mode shows the
// source terminal again. This holds for a focus by pane id, by terminal, or one
// that comes back. The nvim would then run on hidden, so this class ends it. A
// focus move to another pane, pane.go and a tab switch keep copy mode shown.
export class CopyModes {
  constructor(app) {
    this.app = app;
    this.nvims = new Map();
  }

  opened(pane, nvim) {
    this.nvims.set(pane, nvim);
  }

  // The mod calls it at each render with focused(). When the focused pane shows
  // another terminal than its nvim, it ends that nvim, once. It skips the kill
  // when the app no longer lists the nvim as live, because q or Esc can have
  // ended it already.
  async check(focus) {
    const nvim = this.nvims.get(focus?.pane);
    if (!nvim || focus.shown === nvim) return;
    this.nvims.delete(focus.pane);
    if (this.app.terminals().some((t) => t.address === nvim && t.state === "live")) await this.app.hc(["kill", nvim]);
  }
}

export class Standby {
  constructor(app, view) {
    this.app = app;
    this.view = view;
    this.used = new Set();
    this.started = new Set();
  }

  // Takes the warm nvim for one open. When none is ready, it waits for one
  // until the promise `limit` ends.
  async take(limit) {
    const nvim = this.ready() ?? (await Promise.race([new Promise((found) => (this.waiting = found)), limit]));
    this.waiting = null;
    if (!nvim) {
      this.starting = false;
      throw new Error("no warm nvim is ready for copy mode");
    }
    this.used.add(nvim.address);
    return nvim;
  }

  // Returns a ready warm nvim, and gives it to an open that waits. The mod
  // calls it each time the terminals change. It also calls it when a warm
  // nvim sends the command `ready` after it sets its label.
  ready() {
    const [nvim] = this.warm();
    if (nvim) {
      this.starting = false;
      this.waiting?.(nvim);
    }
    return nvim;
  }

  // True when the mod must start a warm nvim, because none is ready or
  // starting. It then marks one as starting.
  shouldStart() {
    if (this.ready() || this.starting) return false;
    return (this.starting = true);
  }

  // Starts a warm nvim. It has no space label, no tab label and no parent, so
  // no tab, list or picker of the app shows it.
  async start() {
    const result = await this.app.hc(["run", "--bg", "--json", "--no-parent", "--no-notify", "--rm", "--cwd", this.app.home, "--", "/bin/sh", this.view]);
    if (result.code !== 0) {
      this.starting = false;
      throw new Error(result.stderr || result.stdout);
    }
    this.started.add(JSON.parse(result.stdout).address);
  }

  // Ends the warm nvims: the ready ones, and the ones it started that no open
  // took, also when they are not ready yet.
  async close() {
    const warm = new Set([...this.warm().map((t) => t.address), ...[...this.started].filter((a) => !this.used.has(a))]);
    for (const address of warm) await this.app.hc(["kill", address]);
  }

  warm() {
    return this.app.terminals().filter((t) => t.state === "live" && t.labels?.[LABEL] && !this.used.has(t.address));
  }
}
