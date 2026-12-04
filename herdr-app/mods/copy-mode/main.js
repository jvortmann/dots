// Copy mode: ctrl-a [ shows the text of the focused terminal, with its colors,
// in a read-only nvim in the same pane. The design comes from the tmux-compat
// mod of herdr-term (https://github.com/cristianoliveira/herdr-term).

import { View, div } from "gpui-kit";
import { appHome, checking, exec, focused, hc, home, nextCommand, notify, run, terminals, theme } from "herdr";
import { CopyModes, Standby, openCopyMode } from "./open.js";

const app = {
  exec,
  hc,
  run,
  terminals,
  theme,
  get home() {
    return home();
  },
};

export default class CopyMode extends View {
  init(_props, cx) {
    this.standby = new Standby(app, `${appHome()}/mods/copy-mode/view.sh`);
    this.copies = new CopyModes(app);
    this.opening = Promise.resolve();
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        // A warm nvim sends `ready` after it sets its label. An open that
        // waits for a warm nvim then goes on, also when no window renders.
        if (command === "ready") this.standby.ready();
        if (command !== "open") continue;
        // One open runs at a time, so a second ctrl-a [ finds copy mode open.
        // The loop does not wait for the open. It can still get the `ready`
        // of the warm nvim that the open waits for.
        this.opening = this.opening.then(() => this.open(cx)).catch(fail);
      }
    });
  }

  async open(cx) {
    const { terminal: source, pane, shown } = focused() ?? {};
    // Copy mode already shows in this pane.
    if (shown) return;
    if (!source || !pane) {
      notify({ title: "Copy mode", body: "Focus a terminal first.", level: "info" });
      return;
    }
    this.keepWarm(cx);
    const nvim = await this.standby.take(cx.sleep(3000));
    // Start the next warm nvim now, so it is ready when copy mode ends. A
    // covered window does not render, so a render can come too late.
    this.keepWarm(cx);
    await openCopyMode(app, { source, pane, nvim });
    this.copies.opened(pane, nvim.address);
  }

  // The app renders the mod again each time the terminals change. It renders
  // the mod again on a focus change only because render reads focused(). Keep
  // that read, or check() misses a focus change.
  render(cx) {
    this.keepWarm(cx);
    this.copies.check(focused()).catch(fail);
    return div().size_full();
  }

  keepWarm(cx) {
    if (checking() || !this.standby.shouldStart()) return;
    cx.spawn(async () => {
      try {
        await this.standby.start();
      } catch (error) {
        fail(error);
      }
    });
  }

  async close() {
    await this.standby.close();
  }
}

function fail(error) {
  notify({ title: "Copy mode failed", body: String(error?.message ?? error), level: "error" });
}
