// Herdr gives this handler each Cmd-click on a file path. A path that Herdr
// could not resolve, or a relative path with no folder, goes on to the usual
// opener. So does a file that is not text. An empty file counts as text.
// A stopped nvim keeps its label, and a send to it does not end. So the send
// stops after one second, and the file opens in a new pane.

import { exec, panes, run, spaces, terminals } from "herdr";
import { open } from "./open.js";

export async function handleLink({ link, source }) {
  const step = open(link, source, panes(), terminals(), spaces());
  if (!step) return "pass";
  const type = await exec("/usr/bin/file", ["--brief", "--mime", step.file]);
  if (!/charset=(?!binary)|^inode\/x-empty/.test(type.stdout)) return "pass";
  const sent = step.exec && (await exec(...step.exec, { timeout: 1000 }).catch(() => null));
  if (sent?.code === 0) run(...step.focus);
  else run(...step.run);
  return "handled";
}
