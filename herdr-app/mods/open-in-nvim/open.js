// Decides how a click on a file opens it in nvim. The app reads the line and
// the column from the end of the path. So this module reads no suffix.
//
// The file goes only to an nvim with the label nvim.server. Its pane must be in
// the space of the click. The space comes from spaces(), by the tabs of that
// space. An nvim in the tab of the click comes first. Then the first nvim
// in the order of panes() gets the file. The app gives a mod no focus history,
// so the module cannot pick the nvim that had focus most recently.
//
// With no such nvim in the space, or when the send fails, a new nvim opens the
// file. The new pane goes to the right of the clicked pane.
//
// A relative path joins the folder of the terminal, and open() returns null
// when the terminal has no folder. An nvim on another machine has a terminal
// address such as mac/t9. The module skips it, because the path of its server
// is a path on that machine.
//
// A terminal from the core gets the PATH /usr/bin:/bin:/usr/sbin:/sbin. So the
// new nvim starts from sh, with the PATH of copy-mode/view.sh.

const NVIM = "/opt/homebrew/bin/nvim";
const SHELL = ["/bin/sh", "-c", 'PATH=$PATH:$HOME/.local/bin:/opt/homebrew/bin exec nvim "$@"', "nvim"];

export function open(link, source, panes, terminals, spaces) {
  const file = link.path?.startsWith("/") ? link.path : link.path && source.cwd && `${source.cwd}/${link.path}`;
  if (!file) return null;
  const jump = link.line && `call cursor(${link.line}, ${link.column ?? 1})`;
  const argv = [...SHELL, ...(jump ? [`+${jump}`] : []), "--", file];
  const run = ["pane.split", { direction: "right", pane: source.pane, argv }];
  const tabs = spaces.find((space) => space.id === source.space)?.tabs.map((tab) => tab.id) ?? [];
  const inSpace = (pane) => pane.terminal && !pane.terminal.includes("/") && tabs.includes(pane.tab);
  const server = (pane) => inSpace(pane) && terminals.find((t) => t.address === pane.terminal)?.labels?.["nvim.server"];
  const nvim = panes.find((p) => p.tab === source.tab && server(p)) ?? panes.find(server);
  if (!nvim) return { file, run };
  const name = `fnameescape('${file.replaceAll("'", "''")}')`;
  const expr = jump ? `execute('drop ' .. ${name} .. ' | ${jump}')` : `execute('drop ' .. ${name})`;
  return { file, exec: [NVIM, ["--server", server(nvim), "--remote-expr", expr]], focus: ["pane.focus", { pane: nvim.pane }], run };
}
