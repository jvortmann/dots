import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { resolvePiCodingAgent, SUBAGENTS_DIR } from "./extensions/pi-packages.mjs";

process.env.PI_CODING_AGENT_DIR = new URL("../../pi", import.meta.url).pathname;

const skip = (!resolvePiCodingAgent() && "needs pi installed with mise")
  || (!existsSync(`${SUBAGENTS_DIR}/dist/custom-agents.js`) && "needs the subagents package installed");
const { loadCustomAgents } = skip ? {} : await import(`${SUBAGENTS_DIR}/dist/custom-agents.js`);
const { preloadSkills } = skip ? {} : await import(`${SUBAGENTS_DIR}/dist/skill-loader.js`);
const { settingsFilePath, SETTING_DEFAULTS } = skip ? {} : await import(`${SUBAGENTS_DIR}/dist/settings.js`);

test("each skill that an agent preloads is found", { skip }, () => {
  const missing = [];
  for (const [name, agent] of agents()) {
    if (!Array.isArray(agent.skills)) continue;
    for (const skill of preloadSkills(agent.skills, import.meta.dirname)) {
      if (skill.content.startsWith(`(Skill "${skill.name}"`)) missing.push(`${name}: ${skill.name}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("each agent that the main session reaches can start its allowed subagents", { skip }, () => {
  const file = settingsFilePath("global");
  const set = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).maxSubagentDepth : undefined;
  const maxDepth = set ?? SETTING_DEFAULTS.maxSubagentDepth;
  const all = agents();
  const blocked = [];
  const walk = (path) => {
    const allowed = all.get(path.at(-1)).allowedSubagents;
    if (!allowed) return;
    if (path.length >= maxDepth) blocked.push(`main > ${path.join(" > ")}`);
    const children = allowed === "all" ? [...all.keys()] : allowed;
    for (const child of children) {
      if (all.has(child) && !path.includes(child)) walk([...path, child]);
    }
  };
  for (const name of all.keys()) walk([name]);
  assert.deepEqual(blocked, []);
});

function agents() {
  return loadCustomAgents(import.meta.dirname, false, { packageDirs: [], packageFiles: [] });
}
