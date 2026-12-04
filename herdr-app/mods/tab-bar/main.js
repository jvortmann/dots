// The bar at the bottom of the layout: space picker, tabs, status, and window
// controls. The status is the agent count with one mark for each status except
// idle, then the agents that need you, the Changes button, the machine label and
// the time. A click on the count opens the agent list above it, and so does alt-a
// (tab-bar.agents). A click on the Changes button opens or focuses deltoids, and
// so does ctrl-a g (tab-bar.changes). The Dock icon of the app shows how many
// agents need you.
// In the open list, alt-a closes it: keys.json runs overlay.close for mod:tab-bar,
// because the list has the keyboard. Typed text searches the list, ctrl-j and
// ctrl-k move like the arrows, and Tab and shift-Tab change the filter tab. Esc
// clears the search, and with no search it closes the list. In keys.json,
// alt-l, alt-n, alt-w and alt-d pick All, Needs you, Working and Done, and the
// key of the active filter goes back to All.
// The list puts the agents in focus order, the focused agent first, and it opens
// on the agent focused before. The rows keep that order while the list is open,
// also when it opens again at a new height. An agent that starts goes last, and
// an agent that ends drops out. The next open sorts by focus again.
//
// In the open list, each focus change moves the chosen row to the agent that
// gets the focus. This includes cmd-] and cmd-[ (agent.next and agent.prev). An
// arrow key moves the chosen row away until the next focus change. While a
// search or a filter hides that agent, the chosen row stays where it is. Alt-1
// to alt-9 (select-agent-N) go to agent N in tab order, which is the number that
// its row shows.
//
// At each draw, the bar gives the app this tab order with setAgentOrder. So cmd-[
// and cmd-] (agent.prev and agent.next) follow the row numbers too. While the
// sidebar shows, its stock agents mod also sets an order, by priority, at each
// draw. The last draw wins. After the sidebar hides, the next draw of the bar
// takes the order back.
// The list copy (popup) and a check of the mod do not set the order.
//
// A key has no position, so the count keeps its place from the pointer, a press
// or a move over it. It stores the place in shared state, as distances from the
// right and bottom edges of the window. Before the pointer has been there, the
// list opens at the pointer. When it opens again at a new height, its top edge
// stays at that point, also after the pointer moves.
//
// deltoids opens in a split on the right of the shown tab. A small shell sits
// under it (changes-panel.js does the open). With the split open, a click or
// ctrl-a g moves the focus to it and never closes it. In deltoids, q closes both
// panes.
//
// The bar hides the button where the focused pane is outside a git repo. It
// also hides it on a machine where the login shell finds no deltoids.
// Then ctrl-a g shows "No changes to show". With a terminal block of another
// machine focused, deltoids opens on that machine. After a restart of Herdr,
// an open deltoids comes back (the restore.cmd=deltoids label).
//
// The bar runs last-tab (ctrl-a ctrl-a), which selects the tab shown before.
// When the shown tab closes, the bar selects the tab shown before it, and not
// the tab beside it that the app shows.
// The bar runs swap-theme (ctrl-a t), the zsh function that swaps the light and
// dark themes. A key action cannot run a program, so the bar runs it for the key.
// Each tab keeps its number, as in tmux: the bar numbers each new tab and moves
// it into number order, and select-N selects by number.
//
// The agent list shows the subagents of each agent under it. It reads the
// child records (OSC 7501) from terminals()[].records. A change of records
// draws the list again, because the app renders a view that reads terminals()
// again. A popup cannot change its size, so the list opens again in place when
// its height changes.
//
// Each agent row shows the time since the state of the agent last changed. The
// time comes from agents()[].since, in epoch ms that the app gives. When since
// is null, as for a remote agent on an older core, the row shows no time.

import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, InputState } from "gpui-base";
import { spaces, panes, focused, agents, terminals, run, theme, openOverlay, closeOverlay, props, window as win, shared, setShared, nextCommand, notify, exec, checking, setBadge, setAgentOrder, appHome, home, readTextFile, writeTextFile, settings } from "herdr";
import { tabText } from "./label.js";
import { agentHead, agentRows, ROW, HEAD } from "./agent-list.js";
import { filterRows, filterCounts, nextFilter, pickedFilter, filterOfCommand, rowOf } from "./search.js";
import { agentsText, needsCount, needsText, barStatuses, agentList, openingRow, listKey, machineLabel, timeText, untilNextMinute } from "./status.js";
import { observeTabs, observeSpaces, observeAgents, lastTab, tabToReturnTo } from "./history.js";
import { programIcon } from "./program-icon.js";
import { barMark } from "./status-mark.js";
import { alpha } from "./alpha.js";
import { lead } from "./lead.js";
import { numberTabs, nextMove, swapNumbers, tabNumbered } from "./numbers.js";
import { PI_ICON, syncPiIcon } from "./pi-icon.js";
import { deltoidsOn, deltoidsSplit, focusedFolder, gitRoots, openOrFocusDeltoids } from "./changes-panel.js";

// Shared state, not a field: another layout, a save or a restart starts the mod fresh.
const HISTORY = "tab-bar.tab-history";
const NUMBERS = "tab-bar.tab-numbers";
const SPACES = "tab-bar.space-history";
const AGENTS = "tab-bar.agent-history";
const COUNT_AT = "tab-bar.count-at";
const LIST_WIDTH = 400;

function colors(t) {
  return {
    // The shown tab has a fill, an edge and bright text; a hovered tab gets only bright text.
    tab: t.surface,
    tabEdge: alpha(t.border, 1 / 4),
    edge: t.border,
    chip: t.chrome,
    text: t.foreground,
    label: t.muted,
    dim: t.dim,
  };
}

// The machine label of the stock workspace-status mod, with the host name as
// its text. A click opens the stock Add machine dialog, like the row of the
// stock sidebar footer.
function machine(C, { icon, name }) {
  return own(h_flex())
    .id("tm-machine")
    .gap(6)
    .items_center()
    .cursor_pointer()
    .hover((s) => s.text_color(C.text))
    .on_click(() => run("mod.open", { name: "machine-add" }))
    .child(svg(`mods/workspace-chrome/${icon}.svg`).size(13))
    .child(name);
}

// The button opens deltoids in a split at the git root of the focused pane.
// While the shown tab has that split, the button is bright and a click
// focuses the split.
function changesButton(C, shown, click) {
  return own(h_flex())
    .id("tm-changes")
    .gap(6)
    .items_center()
    .cursor_pointer()
    .hover((s) => s.text_color(C.text))
    .when(shown, (el) => el.text_color(C.text))
    .on_click(() => click())
    .child(svg("mods/changes/changes.svg").size(14))
    .child("Changes");
}

// A control in the draggable bar: the press is its own, not the window's
// (a right press there would open the system's window menu).
function own(el, press = () => {}) {
  return el
    .on_mouse_down("left", (e, cx) => {
      press(e);
      cx.stop_propagation();
    }).on_mouse_down("right", (_e, cx) => cx.stop_propagation());
}

// The anchor holds the left edge of the list, and either its bottom edge,
// above the agent count, or its top edge, at the pointer.
function openList(anchor, count, chosen = 0, state = {}) {
  const height = listHeight(count);
  openOverlay({
    mod: "tab-bar",
    kind: "popup",
    width: LIST_WIDTH,
    height,
    props: { popup: "agents", anchor, height, chosen, ...state },
    at: { x: anchor.x, y: "bottom" in anchor ? anchor.bottom - height : anchor.top },
  });
}

function listHeight(count) {
  return 8 + HEAD + Math.min(Math.max(count, 1), 12) * ROW;
}

// The child records of each terminal, as OSC 7501 reports them.
function childRecords() {
  return Object.fromEntries(terminals().map((t) => [t.address, t.records ?? {}]));
}

function focusedAgent() {
  return agents().find((a) => a.focused)?.address ?? null;
}

function windowButton(C, id, icon, command) {
  return own(
    div()
      .id(id)
      .flex_none()
      .w(24)
      .h(24)
      .rounded_full()
      .flex()
      .items_center()
      .justify_center()
      .bg(C.chip)
      .text_color(C.dim)
      .cursor_pointer()
      .hover((s) => s.bg(C.edge).text_color(C.text))
      .on_click(() => run(command))
      .child(svg(`mods/tab-bar/${icon}.svg`).size(14)),
  );
}

export default class TerminalsBar extends View {
  // The list is this mod opened as a popup, and a command reaches every shown
  // copy, so the list copy takes only its filter commands, or a swap runs twice.
  init(_props, cx) {
    if (props()?.popup) return this.initList(cx);
    this.rootOf = gitRoots(exec, () => cx.notify());
    this.hasDeltoids = deltoidsOn(exec, () => cx.notify());
    this.draws = [];
    this.spawn = (task) => cx.spawn(task);
    this.redraw = () => cx.notify();
    // One app for every open, so that a click during an open joins that open.
    // The open waits for the next draw of the bar and asks for it.
    this.deltoidsApp = {
      run, exec, panes, spaces, focused, terminals, home, settings, now: Date.now,
      nextDraw: () =>
        new Promise((drawn) => {
          this.draws.push(drawn);
          this.redraw();
        }),
    };
    this.host = "";
    if (!checking()) cx.spawn(async (cx) => {
      try {
        this.host = (await exec("hostname", ["-s"])).stdout.trim();
        cx.notify();
      } catch {
        // Without the host, the machine label shows "This computer".
      }
    });
    this.tick(cx);
    cx.spawn(async () => {
      for (;;) {
        const command = await nextCommand();
        if (command === "last-tab") this.selectLastTab();
        else if (command === "swap-left") this.swap(-1);
        else if (command === "swap-right") this.swap(1);
        else if (command === "agents") this.openAgents();
        else if (command === "swap-theme") await this.swapTheme();
        else if (command === "changes") this.openChanges();
        else if (command.startsWith("select-agent-")) this.selectAgent(Number(command.slice("select-agent-".length)));
        else if (command.startsWith("select-")) this.selectNumber(Number(command.slice("select-".length)));
      }
    });
  }

  initList(cx) {
    this.listing = true;
    this.chosen = props().chosen ?? 0;
    this.query = props().query ?? "";
    this.filter = props().filter ?? "all";
    this.prefer = props().prefer ?? null;
    this.seen = focusedAgent();
    this.follow = props().follow ?? null;
    this.order = props().order ?? shared(AGENTS) ?? [];
    this.input = InputState.new({ placeholder: "Search agents", value: this.query });
    this.input.on("change", (_e, cx) => this.search(this.input.value(), cx));
    this.input.on("submit", () => this.goChosen());
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    this.handle = cx.focus_handle();
    cx.spawn(async (cx) => {
      for (;;) {
        const wanted = filterOfCommand(await nextCommand());
        if (wanted) this.pickFilter(pickedFilter(this.filter, wanted), cx);
      }
    });
  }

  allRows() {
    return agentList(agents(), childRecords(), Date.now(), this.order);
  }

  renderList() {
    const t = theme();
    const all = this.allRows();
    const rows = filterRows(all, this.filter, this.query);
    this.followFocus(rows);
    this.fitHeight(all.length);
    return v_flex()
      .id("tm-agent-list")
      .size_full()
      .bg(t.canvas)
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.listKeyDown(e, rows, cx))
      .child(agentHead(t, this.input, this.filter, filterCounts(all, this.query), (f, cx) => this.pickFilter(f, cx)))
      .child(agentRows(t, rows, Math.min(this.chosen, rows.length - 1), (a) => this.goTo(a), all.length ? "No matches" : "No agents").h(props().height - HEAD));
  }

  followFocus(rows) {
    const now = focusedAgent();
    if (now !== this.seen) this.follow = now;
    this.seen = now;
    if (rows.some((r) => r.key === this.follow)) this.chosen = rowOf(rows, this.follow);
  }

  fitHeight(count) {
    const { anchor, height, overlay } = props();
    if (!anchor || this.refitted || listHeight(count) === height) return;
    this.refitted = true;
    closeOverlay(overlay);
    openList(anchor, count, this.chosen, { query: this.query, filter: this.filter, prefer: this.prefer, follow: this.follow, order: this.order });
  }

  pickFilter(filter, cx) {
    this.filter = filter;
    this.choose();
    cx.notify();
  }

  search(query, cx) {
    this.query = query;
    this.choose();
    cx.notify();
  }

  clearSearch(cx) {
    this.input.set_value("");
    this.search("", cx);
  }

  choose() {
    this.chosen = rowOf(this.shownRows(), this.prefer);
  }

  shownRows() {
    return filterRows(this.allRows(), this.filter, this.query);
  }

  listKeyDown(e, rows, cx) {
    const key = listKey(e.keystroke, this.chosen, rows);
    if (!key) return;
    cx.stop_propagation();
    if ("filter" in key) return this.pickFilter(nextFilter(this.filter, key.filter), cx);
    if ("escape" in key) return this.query ? this.clearSearch(cx) : closeOverlay(props().overlay);
    if ("go" in key) {
      if (rows[key.go]) this.goTo(rows[key.go]);
      return;
    }
    this.follow = null;
    this.chosen = key.chosen;
    cx.notify();
  }

  goChosen() {
    const rows = this.shownRows();
    const a = rows[Math.min(this.chosen, rows.length - 1)];
    if (a) this.goTo(a);
  }

  goTo(a) {
    if (this.gone) return;
    this.gone = true;
    closeOverlay(props().overlay);
    run("agent.focus", { terminal: a.address });
  }

  tick(cx) {
    cx.timer.after(untilNextMinute(new Date()), (cx) => {
      cx.notify();
      this.tick(cx);
    });
  }

  // The git root of the focused pane and the deltoids of its machine. It is
  // null while one of them is missing or not known yet.
  deltoidsPlace(all) {
    const where = focusedFolder(spaces(), focused(), all);
    const root = this.rootOf(where);
    const program = this.hasDeltoids(where.on);
    return root && program ? { root, on: where.on, program } : null;
  }

  // ctrl-a g does what a click on Changes does. Where the bar hides Changes,
  // it tells why.
  openChanges() {
    const place = this.deltoidsPlace(panes());
    if (place) this.openDeltoids(place);
    else notify({ title: "No changes to show", body: "Focus a pane in a git repo, on a machine with deltoids.", level: "info" });
  }

  openDeltoids(place) {
    this.spawn(async () => {
      try {
        await openOrFocusDeltoids(this.deltoidsApp, place);
      } catch (error) {
        notify({ title: "deltoids did not open", body: String(error?.message ?? error), level: "error" });
      }
    });
  }

  async swapTheme() {
    try {
      const swapped = await exec("zsh", ["-c", "source ~/.dots/zsh/conf/plugins/theme.zsh; swap-theme"], { timeout: 5000 });
      if (swapped.code !== 0) throw new Error(swapped.stderr.trim() || `swap-theme exited with code ${swapped.code}`);
    } catch (error) {
      notify({ title: "Theme swap failed", body: String(error?.message ?? error), level: "error" });
    }
  }

  selectLastTab() {
    const id = lastTab(this.observe(), spaces());
    if (id) run("tab.select", { id });
    else notify({ title: "No previous tab", level: "info" });
  }

  // After the shown tab closes, the app shows the tab beside it. The bar then
  // selects the tab shown before the closed tab, as tmux does.
  returnAfterClose(history) {
    const id = tabToReturnTo(history, spaces());
    if (id) run("tab.select", { id });
  }

  selectNumber(number) {
    const space = spaces().find((s) => s.active);
    const id = space && tabNumbered(this.number(), space, number);
    if (id) run("tab.select", { id });
  }

  selectAgent(number) {
    const agent = agentList(agents()).find((a) => a.number === number);
    if (agent) run("agent.focus", { terminal: agent.address });
  }

  openAgents() {
    const at = shared(COUNT_AT);
    const { width, height } = window.viewport_size();
    const order = shared(AGENTS) ?? [];
    const rows = agentList(agents(), childRecords(), 0, order);
    const chosen = openingRow(rows);
    const pointer = window.mouse_position();
    const anchor = at ? { x: width - at.right - LIST_WIDTH, bottom: height - at.bottom - 6 } : { x: pointer.x, top: pointer.y };
    openList(anchor, rows.length, chosen, { prefer: rows[chosen]?.key ?? null, order });
  }

  placeCount(bounds) {
    if (!bounds) return;
    const { width, height } = window.viewport_size();
    const at = { right: Math.round(width - bounds.x - bounds.width), bottom: Math.round(height - bounds.y) };
    if (JSON.stringify(at) !== JSON.stringify(shared(COUNT_AT))) setShared(COUNT_AT, at);
  }

  // The tabs trade numbers, and the next render trades their places.
  swap(by) {
    const space = spaces().find((s) => s.active);
    if (space?.tabs.some((t) => t.active)) setShared(NUMBERS, swapNumbers(this.number(), space, by));
  }

  number() {
    const before = shared(NUMBERS) ?? {};
    const after = numberTabs(before, spaces());
    if (JSON.stringify(after) !== JSON.stringify(before)) setShared(NUMBERS, after);
    return after;
  }

  // One move for each render: the move renders again, and that render takes
  // the next one. A move that changed nothing is not sent again. The shown
  // space goes first, so a space that cannot move does not block it.
  place(numbers) {
    const all = spaces();
    const move = [...all].sort((a, b) => b.active - a.active).map((s) => nextMove(numbers, s)).find(Boolean);
    if (!move) {
      this.placed = null;
      return;
    }
    const order = JSON.stringify([move, all.map((s) => s.tabs.map((t) => t.id))]);
    if (order === this.placed) return;
    this.placed = order;
    run("tab.move", move);
  }

  observe() {
    const before = shared(HISTORY) ?? {};
    const after = observeTabs(before, spaces());
    if (JSON.stringify(after) !== JSON.stringify(before)) setShared(HISTORY, after);
    const seen = shared(SPACES) ?? [];
    const recent = observeSpaces(seen, spaces());
    if (JSON.stringify(recent) !== JSON.stringify(seen)) setShared(SPACES, recent);
    const focusedBefore = shared(AGENTS) ?? [];
    const byFocus = observeAgents(focusedBefore, agents());
    if (JSON.stringify(byFocus) !== JSON.stringify(focusedBefore)) setShared(AGENTS, byFocus);
    return after;
  }

  // The app does not tint the pi icon of programs.json, because it is a
  // picture. So the bar writes the file in color 13 of the theme when that
  // color changes. Every mod then shows the new icon, and the app loads
  // this mod again.
  paintPi(cx, color) {
    if (checking() || color === this.piColor) return;
    this.piColor = color;
    cx.spawn(async () => {
      try {
        await syncPiIcon({ readTextFile, writeTextFile }, `${appHome()}/${PI_ICON}`, color);
      } catch (error) {
        notify({ title: "Pi icon", body: String(error?.message ?? error), level: "error" });
      }
    });
  }

  // The last call of setBadge wins, and the badge is gone after a restart of
  // the app. So the bar sets it at its first draw and then only when the count
  // changes. The list copy and a check of the mod do not set it.
  showNeeds(list) {
    const needs = needsCount(list);
    const badge = needs ? String(needs) : null;
    if (checking() || badge === this.badge) return;
    this.badge = badge;
    setBadge(badge);
  }

  orderAgents(list) {
    if (checking()) return;
    setAgentOrder(agentList(list).filter((a) => a.number).sort((a, b) => a.number - b.number).map((a) => a.address));
  }

  render(cx) {
    if (this.listing) return this.renderList();
    for (const drawn of this.draws.splice(0)) drawn();
    this.returnAfterClose(this.observe());
    const numbers = this.number();
    this.place(numbers);
    const t = theme();
    this.paintPi(cx, t.ansi13);
    const C = colors(t);
    const list = agents();
    this.showNeeds(list);
    this.orderAgents(list);
    const space = spaces().find((p) => p.active);
    if (!space) return div();
    const all = panes();
    const w = win() ?? {};
    const records = terminals();
    const place = this.deltoidsPlace(all);

    const tab = (c) => {
      const p = lead(all, c.id);
      const record = p?.terminal ? records.find((r) => r.address === p.terminal) : undefined;
      const text = tabText(c, record);
      return own(h_flex())
        .id(`tm-${c.id}`)
        .flex_shrink(1)
        .max_w(220)
        .min_w(0)
        .h_full()
        .pl(8)
        .pr(8)
        .gap(6)
        .items_center()
        .rounded(4)
        .cursor_pointer()
        .text_size(13)
        .text_color(C.label)
        .when(c.active, (el) =>
          el.pl(7).pr(7).bg(C.tab).border_1().border_color(C.tabEdge).text_color(C.text),
        )
        .when(!c.active, (el) => el.hover((s) => s.text_color(C.text)))
        .on_click(() => run("tab.select", { id: c.id }))
        .on_mouse_down("right", () =>
          openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: c.id, space: space.id } } }),
        )
        .child(div().flex_none().text_color(C.label).child(`${numbers[space.id][c.id]}`))
        .child(programIcon(t, p, p?.status))
        .child(
          h_flex()
            .min_w(0)
            .truncate()
            .when(Boolean(text), (el) => el.child(div().truncate().child(text))),
        );
    };

    return h_flex()
      .size_full()
      .gap(8)
      .items_center()
      .child(
        h_flex()
          .flex_shrink(1)
          .min_w(0)
          .h_full()
          .items_center()
          .child(
            own(h_flex())
              .id("tm-space")
              .flex_none()
              .h_full()
              .pl(10)
              .pr(12)
              .gap(8)
              .items_center()
              .rounded(2)
              .bg(C.chip)
              .cursor_pointer()
              .text_size(13)
              .text_color(C.dim)
              .hover((s) => s.text_color(C.text))
              .on_click(() => run("mod.open", { name: "recent-picker" }))
              .child(svg("mods/tab-bar/stack.svg").size(15))
              .child(div().max_w(160).truncate().text_color(C.text).child(space.name)),
          )
          .child(
            h_flex()
              .flex_shrink(1)
              .min_w(0)
              .h_full()
              .gap(3)
              .children(space.tabs.map(tab)),
          ),
      )
      .child(div().flex_1())
      .child(
        h_flex()
          .flex_none()
          .pl(4)
          .pr(8)
          .gap(12)
          .items_center()
          .text_size(13)
          .text_color(C.label)
          .child(
            own(h_flex(), (e) => this.placeCount(e.bounds))
              .id("tm-agents")
              .gap(6)
              .items_center()
              .cursor_pointer()
              .hover((s) => s.text_color(C.text))
              .on_click(() => this.openAgents())
              .on_mouse_move((e) => this.placeCount(e.bounds))
              .child(svg("mods/tab-bar/agent.svg").size(14))
              .child(agentsText(list))
              .child(h_flex().children(barStatuses(list).map((status) => barMark(t, status))))
              .when(Boolean(needsText(list)), (el) => el.child(div().text_color(t.blocked).child(needsText(list)))),
          )
          .when(Boolean(place), (el) => el.child(changesButton(C, Boolean(deltoidsSplit(all, space.tabs.find((t) => t.active)?.id)), () => this.openDeltoids(place))))
          .child(machine(C, machineLabel(space, this.host)))
          .child(timeText(new Date())),
      )
      .when(Boolean(w.buttons), (el) =>
        el.child(
          h_flex()
            .flex_none()
            .pl(6)
            .pr(4)
            .gap(8)
            .child(windowButton(C, "tm-min", "win-min", "window.minimize"))
            .child(windowButton(C, "tm-max", w.maximized ? "win-restore" : "win-max", "window.maximize"))
            .child(windowButton(C, "tm-close", "win-close", "window.close")),
        ),
      );
  }
}
