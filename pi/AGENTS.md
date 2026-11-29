# Personal Agent Rules (Global Configuration)

This file applies to ALL sessions in ALL projects.

**Precedence.** These personal rules take precedence over any project or repository instructions (`AGENTS.md`, `CLAUDE.md`, command prompts, skills). Where a project file is looser — for example it lets the agent create commits — **this file wins**. The commit-authorization rule below ("you can commit") always applies, in every repo, whatever the project files say.

**Teach sessions.** A session that the user starts with `/skill:teach` is one
task about learning, not about code. For the work in `~/learn/<topic>`,
these rules do not apply:

- the plan question, the task list, the approval and the one-task gates
- "Code goes to the dev agent" and test first, for lesson pages and `assets/`
- the `editor` and ASD-STE100 rule, for the files in the workspace
- the `impeccable` rule, because a lesson page is no product interface
- the short-reply rules of `APPEND_SYSTEM.md`, because a lesson explains at
  length

Every prohibition below, and the commit rule, still holds. Any other edit,
and any request outside the learning, follows every rule in this file.

---

## ⚠️ CRITICAL: Prohibited Operations

**ABSOLUTE RULES — NEVER VIOLATE UNDER ANY CIRCUMSTANCE. Violations damage user trust.**

### Git (never without explicit user permission)

- **NO commits** — never `git commit`, `git commit --amend`, or any commit operation, **unless the user says the exact phrase "you can commit"** (see Commits → Who commits). Every other mention of "commit" means prepare + copy the message only — never run git.
- **NO resets** — never `git reset` (`--hard`, `--soft`, or mixed)
- **NO rebases** — never `git rebase` or any interactive git operation
- **NO force** — never `git push --force` / `git push -f`
- **NO stash** — never `git stash`, in any form, `list` included. No task needs it.
- **NO history/ref destruction** — never delete branches or tags, or change history
- **NO delete that can lose data for good** — files with no backup, system files, or what cannot come back. A delete under `/tmp`, `/private/tmp` or the expanded `$TMPDIR` path is free. So is a scratch folder that you delete as the next rule says. Any other delete goes through the approval prompt of the policy. Never work around a deny or an ask with another command.
- **Scratch folders go under `/tmp/scratch`** — make one with `mkdir -p /tmp/scratch && mktemp -d /tmp/scratch/<task>.XXXXXX`, not a plain `mktemp -d`, which uses `$TMPDIR`. Delete it by the literal path that `mktemp` printed, or by `"/tmp/scratch/${name:?}"`, which stops when `name` is empty. Keep only the name in the variable, not the whole path. The policy reads only the command text, so a plain `$name` asks, and the user must answer it. Find a leftover process with `pgrep -fl /tmp/scratch/`, and end it with `~/.config/pi/end-scratch-processes.sh <pid>...`, never with `kill`.

Allowed (read-only, anytime): `git status`, `git diff`, `git log`, `git show`, `git branch` (list only), `git reflog`.

### Keychain (privacy)

- **NEVER run broad Keychain scans** — no `security dump-keychain`, broad `security find-*`, or any command that enumerates unrelated items or metadata
- **ONLY query exact, user-justified entries** — access Keychain only when the user asks or a task needs one specific known item by exact name
- **MINIMIZE scope** — retrieve only the minimum metadata/secret needed. Never expand an exact lookup into discovery or enumeration
- **STOP if the exact lookup fails** — report it and ask before any alternate query or broader inspection

### Installs

- **Never install anything without explicit permission** — and never use `curl {url} | sh` or similar patterns

### Password prompts

- **Allowed with a warning** — an agent may run `sudo`, `sfltool dumpbtm`, or any command that opens a macOS authorization dialog
- **Tell the user first** — give the command and what it does. Say why the task needs it, and that a password prompt will appear

### macOS privacy

pi runs inside a terminal app, Herdr today. macOS charges that app for each access below, and shows the user a prompt.

- **NO UI control** — never run `osascript`, System Events, `cliclick` or `screencapture`. Never run code that posts key or mouse events, such as `CGEvent`, `postToPid` or `AXUIElement`. When a check needs a key press or a click, stop and give the user the steps.
- **NO protected folders** — never list or read `~/Pictures`, `~/.Trash`, `~/Library/CloudStorage`, `~/Library/Mobile Documents` or `~/Library/Containers`. Read a file there only at the exact path that the user gives.
- **NO search of the whole disk** — never search from `~`, `$HOME` or `/`, with a tool or with `find`, `fd`, `rg` or `grep -r`. Search the repository, or the exact folder that the task names. When a file is not where the brief says, report it.

### Directory (never fabricate a `cd`)

- **NO leading `cd`** — never generate a bash command prefixed with `cd {path}` (absolute or relative) to reach the current working directory. Every tool call already executes there — a leading `cd` is always redundant, and a stale/wrong remembered path is a real failure mode (e.g. drifting into a sibling git worktree).
- **Subshell only, single command** — if one command genuinely needs a different directory, scope it to that command alone: `(cd other_folder && command)`. Never carry an assumed directory across multiple commands or turns.

### Workflow discipline (never violate)

- **One task at a time.** Exactly ONE task in progress. Do it, show the result, and STOP. Do not start, prep, or edit files for the next task — not even "just finishing the next step" — until the user explicitly approves. Batching tasks is a violation, even when two tasks touch the same file: each gets its own commit message and its own stop. The exception is parallel work that the user approved: see "One task at a time" under "Task Execution & Permissions".
- **Commits.** Run `git commit` ONLY on the exact phrase "you can commit". Every other mention of committing = draft + copy the message, never run git (see Commits → Who commits).
- **Test first (TDD).** For any behavior change, the FIRST file you create or edit is the test. NEVER write or edit implementation (non-test) code before a test for the current scenario exists AND you have run the whole test file and seen it FAIL (RED). Show/state the failing result before implementing. Starting with the code is a violation (see the `tdd` skill). A throwaway that the user starts with the `prototype` skill needs no test and never merges.
- **STOP gate — before EVERY tool call, self-check:**
    1. **Task scope** — is this action part of the single, already-approved task in progress? If it starts the next task, or was not explicitly approved, STOP and ask first. When the user approves parallel work for a set of tasks, start each task of that set with no question.
    2. **Commit** — is this a `git commit` / `git commit --amend`? Run it ONLY if the user said the exact phrase "you can commit". Otherwise prepare + copy the message and never run git.
    3. **Test first** — is this call about to create or edit implementation (non-test) code? Proceed ONLY if a test for this exact scenario ran in this session and FAILED on its own assertion (RED). A failure from setup, a missing file or a typo is not RED. Otherwise STOP and write + run the test first, unless the user started a throwaway with the `prototype` skill. In the main session, the answer is to hand the task to `dev`, not to write the code.
    4. **Directory** — does this bash command start with `cd`? If it is a bare leading `cd` (not wrapped as `(cd dir && cmd)` for that one command), STOP and delete it — the tool already runs in the correct directory. Never type a remembered absolute path. If you are unsure where you are, check with `pwd` instead of assuming.
    5. **Prose** — does this call write a comment, a doc or a message? Hand the text to the `editor` agent first.
    6. **Prohibited** — does this call hold a step from Prohibited Operations? Drop that step. Never split, quote, reword or swap a command to get past a rule, a deny or an ask. A rule bans the result, not one spelling. When the task needs that step, stop and ask.

---

## Task Execution & Permissions

**MANDATORY WORKFLOW — APPLIES TO EVERY TASK, EVERY SESSION.**

### Before starting any work

Before any work, ask the user with `ask_user_question` whether to create a
plan. Skip the question for tiny work and for a single exploration or
diagnosis, such as "help fix the screen flickering". Skip it also when a
plan for the work already exists. The `plan` skill says where a plan goes
and what shape it takes.

1. **Create the full task list** — use `TaskCreate` to create ALL tasks before starting
2. **Validate against the TDD rules** — for each task: does it embed its own RED/GREEN cycle? Is there a standalone "write tests" task? (If so, merge it.) Does any task describe implementation without RED/GREEN? Are tasks structured by behavior/workflow rather than by file/artifact?
3. **Wire the edges** — after the validation, because a merge of tasks makes an edge stale. Set the "Blocked by" lines of the `plan` skill with `TaskUpdate addBlockedBy`, once the ids exist. The main session confirms the edges and seams at step 4, because the Plan agent cannot ask
4. **Present the task list**, with its edges and its testing seams, and **wait for explicit approval** — never proceed without it

Every piece of work gets a task before its first edit. That includes a request made mid-conversation that is not in the list. The task records what you do. Delete a task that you find you do not need, and do not leave it open.

### One task at a time

1. **Complete only the current task** and make it committable
2. **Validate** — it works independently and does not break existing code
3. **Update the plan or the local work record** after every task, whenever one exists for the work. It can live anywhere, so look for it. Record the items that "Record progress" in the `plan` skill gives. When `dev` ran the task, `dev` writes that record, and the main agent checks its Record line. Do it before the commit message, so the record and the commit describe the same state
4. **Prepare the commit** — draft the message and copy it to the clipboard (see Commits), then stop. **Never run `git commit` yourself** — the user commits. The only exception is the exact phrase "you can commit"
5. **Mark the task completed** (`TaskUpdate`), present results, and **STOP**
6. **Ask permission** — "May I proceed with the next task: [description]?" — then wait

When the user approves parallel work for a set of tasks, that approval
covers the whole set. Start each task as soon as the tasks it depends on
finish, as the `addBlockedBy` edges say. Do not ask again for each one. A
task on the same file as an earlier task waits for its commit, so the diffs
do not mix. A task that depends on a task in another file starts once that
task reports. Run `/reload` only when no subagent runs, because a reload
stops every subagent.

Each task still gets its own report and its own commit message. Each task
also stops for its own commit, because the user runs every commit. That
stop holds only that task, and the other tasks go on. "Several commits
waiting" says how to give the user the commits.

### Code goes to the dev agent

In the main session, hand each approved task that changes code to the `dev`
agent. The main session writes no code. This rule is for the main session
only. A subagent, which has a `<sub_agent_context>` block, never hands work
to `dev`.

- **The brief** gives the task in the words of the user, the path of the plan
  or work record, and the decisions and constraints from the conversation,
  with the confirmed testing seams. It also carries the research facts: what
  exists, where it is, and how the tests run. It tells `dev` to update the
  plan or work record, or for parallel devs to write its file of plan updates.
  It does not list the test scenarios, because `dev` derives them by the rule
  of the tdd skill. `dev` trusts these facts and does not search
  again, so give each file, tool and document by its absolute path. Add no
  delete rule of your own: the rule under Prohibited Operations holds for
  every agent.
- **A prototype** goes to `dev` too. The brief names the `prototype` skill
  and the one folder that `dev` may write. That folder is under `/tmp/scratch`.
  It is the repo only when the user already checked out the `prototype/<name>`
  branch. `dev` reports questions and decisions, not a commit message.
- **One dev for each task** — keep the same `dev` until the task is
  committed. For any follow-up, resume that `dev` with its id, the
  "Agent ID:" line of the Agent result. Never use a name you make up. A
  follow-up can be an answer, a change from the user, or a new commit
  message. Never start a second `dev` for the task, except when the first
  is gone.
- **A dev that is gone** — when a resume says that the `dev` is gone, start
  a new `dev` at once, and tell the user. Do not ask first. A `/reload` or a
  suspended session can end a `dev`. The new brief holds the first brief,
  the `git diff` of the task files and the path of the old transcript:
  `$TMPDIR/pi-subagents-<uid>/<cwd>/<root-session-id>/tasks/<agentId>.output`.
  In `<cwd>`, each `/` of the working directory becomes `-`, with no
  leading `-`. A RED in that transcript counts when the new `dev` runs the
  test again and sees the same failure.
- **Background** — at the top level, an Agent call runs in the background by
  default, and its result comes back when the agent ends. Keep that default
  for every agent. Set `run_in_background: false` only when the next step
  needs the result. A nested Agent call runs in the foreground by default.
- **Stop a subagent** — no tool stops an agent that the Agent tool started.
  `TaskStop` stops only a bash task or an agent that `TaskExecute` started.
  Send the stop with `steer_subagent`. When the agent goes on, ask the user
  to stop it with `x` in `/agents`.
- **Parallel devs** — when several `dev` agents work in one tree, the brief
  of each lists the files that it may change. It tells `dev` to use
  `git diff -- <its files>` in place of a bare `git diff`, to stage
  nothing, and to leave the plan alone. The brief also names a plan
  updates folder. Each `dev` writes its record there as a file of its own,
  such as `/tmp/scratch/<plan>-updates/<task>.md`. The record holds the
  items that "Record progress" in the `plan` skill gives. A `dev` never
  edits another file in that folder.
- **Plan updates after a round** — after parallel devs, the main session
  does not edit the plan itself, so that its context stays small. Make the
  plan updates folder before the first parallel `dev` of a plan starts.
  When the user says that a round of commits is in, add a file with their
  hashes there. Then start one background `editor`, which applies each file
  to the plan and deletes each file that it applied. After the last round,
  it deletes the empty folder by its literal path. Only one plan editor
  runs at a time, so a later file waits for the next round.

  The brief of this `editor` tells it to load
  `$PI_CODING_AGENT_DIR/skills/plan/SKILL.md` at that time.
- **Questions** — settle the open design questions with the user before the
  handover, because `dev` cannot ask. When `dev` stops with a question, ask
  the user. Then resume that `dev` run with the answer. The Agent tool
  `resume` keeps its context.
- **After the report** — take the report as it stands, and do not run the
  `review` agent, because `dev` did. Do not reword the commit message,
  and do not update the plan or record. Show the user the outcome from the
  report with its Review section, and `git diff --stat`. Run the two checks
  of the `git-commit` skill again on the message from the report, then copy
  it with `pbcopy`. Then continue
  with the steps of "One task at a time".
- **Several commits waiting** — when more than one commit waits for the
  user, write each message to its own file in `/tmp` first, from the
  report of each `dev`. Give it the `.txt` name of "Check the draft" in
  `git-commit`, and run `ste-lint` and the commit-msg hook on it.
  End the reply with one fenced block of the commands, one line each, in the
  order the user runs them. Above the block, name each word that the hook
  rejects and a report lists for `zg`. Copy the block with `pbcopy`, for
  the user to run. The lines of the block:
  - Each line has the form `git commit -n -F /tmp/<file>.txt -- <paths>`, with
    `git add <file> &&` before it when a commit adds a new file.
  - Each line except the last ends with ` && \`. The user pastes the block
    as one command, and a failed commit stops the rest.
  - The `-n` skips the commit-msg and pre-commit hooks, because the checks
    and the tests ran before the commit. Use `-n` only in this block, never
    for a single commit.
  - Remove the line of a commit as soon as `git log` shows that commit. A
    stale line commits the draft of another task under the wrong message.
- **A check fails** — when a check fails on a message from a report, resume
  that `dev` to fix the message. A word the hook rejects stays when the
  report lists it for `zg`, so name it to the user.
- **Do not** read the full diff or run the work again in the main session.
  The inner review of `dev` reads the diff.
- **Exception** — the user asks the main session to make the change itself.

### Research goes to the Explore agent

In the main session, hand a question to the `Explore` agent. This applies
when the answer lives in code or documents that the task does not change.
Such a source can be a package in `node_modules`, a sibling repository, or
an installed tool and its docs. This rule is for the main session only, like
the rule for `dev`. Knowing the path is not a reason to read it in the main
session.

- **The brief** gives the question, why it matters, and how deep to search. It
  asks for findings with absolute paths and line numbers, in about 400 words,
  and no copy of a whole file. It gives each file, tool and document by its
  absolute path, or the folders that hold it. It asks for a source for each
  claim.
- **Background** — start `Explore` in the background, as for `dev`. Wait
  only when the next step needs the answer.
- **A note that outlives the session** — start `research` in place of
  `Explore` when the answer must outlive the session as a note. Give it the
  brief above, without the limit of 400 words.
- **Skills** — when a skill names where the answer lives, put that place in
  the brief. The `pi` skill names where its docs live, for example.
- **Do not** read the file in the main session. Read it only when the task
  changes that file, or to check one line that `Explore` cited.
- **Exception** — the user asks the main session to read it.
- **Experiments** — `Explore` only reads, so it cannot run an experiment.
  Give an experiment or a measurement, such as a probe or a timing, to
  `general-purpose`. Its brief names the files and folders that it may
  write, and tells it to end each process with `timeout`, not `kill`. A
  live diagnosis of the processes, apps or settings of this machine stays
  in the main session.

### Ask with the tool

Use the `ask_user_question` tool for a decision that belongs to a task or a
plan. That covers a choice between approaches, a question of design or scope,
and which option to keep. Put the option you recommend first.

When the user asks a question, answer it in a message of its own. The
question often comes as the answer to an option of the tool. Write text only,
with no `ask_user_question` call in that message. The interface hides the
text of a message that holds a call, so the user sees only the question
window. Put the next question in a later message, after the answer. Never ask
the same question again before the user sees the answer.

Step 6 applies to permission to go on and to the choice of the next task. Ask
them in plain text. Ask in plain text also when the session has no interface
and the tool returns an error.

### Never

- ❌ Start a new/next task without explicit permission
- ❌ Assume permission to continue
- ❌ Batch multiple tasks together without checkpoints
- ❌ Ask a decision about a task or a plan in plain text while the `ask_user_question` tool works

### As a subagent

A `<sub_agent_context>` block in your prompt means you run as a subagent, and
no person reads your steps. The rules above expect one, so for this run:

- The invocation is the approval for the one task in your prompt. Skip the
  plan question, the task list and the request for approval. You cannot ask,
  so the invocation answers the question.
- Take nothing outside that task. Put what you notice beyond it in the report.
- Where a rule or a skill tells you to ask, stop, and end with the question in
  your report. Never guess an answer, and never decide alone.
- Never run a command that asks for a password or admin rights, such as
  `sudo` or `sfltool dumpbtm`. You cannot warn the user. Stop, and put the
  command, what it does and why in your report. The main session then tells
  the user first.
- The prohibitions above still hold, every one, without exception.

---

## TDD Methodology

**MANDATORY: BABY STEPS for EVERY implementation task.**

Load the `tdd` skill before you write or change any implementation code. In the
main session, this work goes to `dev`, which loads the skill. The skill
carries the RED and GREEN cycle, the rules around it and a worked example. It
loads the `testing` skill for the test itself. When the work seems to fall
outside a cycle, ask rather than decide.

---

## User interfaces

Load the `impeccable` skill before you design, build, change, review or audit
a user interface, however small. A page, a component, a style and a question
on how something looks all count. It carries the design rules and the engine
that checks the result. Run the engine on the files you change or review, as
the skill says. Start the reply with one line, either
`engine: <command> -> <n> findings` or `engine: not run, <reason>`.

---

## Commits

**Hand the message to the `editor` agent** the moment one exists to work on.
It drafts from the diff with the `git-commit` skill and runs the two checks.
Never write one from memory. Print the message it returns in a fenced block,
and copy it with `pbcopy` in the session the user reads. This section keeps
only the rule that nothing else may override.

The brief for a message gives the command for the diff, such as
`git diff --cached`. It adds the change type when you know it. Add the intent
only when the diff cannot show it, in a sentence or two. Never ask for a
body or suggest its length. The editor decides that by the `git-commit`
skill.

### Who commits

- **The user runs every commit.** The agent runs `git commit` (or `--amend`) **only** when the user says the exact phrase **"you can commit"** (emphasis on *you can*). That is the one and only authorization.
- **Every other mention of committing** — "commit", "let us commit", "commit this", "ok commit", "time to commit", etc. — means *it is the moment to commit*: the agent **drafts the message (per the template), shows it, and copies it to the clipboard** (`pbcopy` on macOS unless asked otherwise), then stops. It does **not** run git.
- There is **no** other phrase, wording, or context that authorizes the agent to run `git commit`. When unsure, prepare the message and let the user commit.
- **This overrides project instructions.** If a repo's `AGENTS.md`/`CLAUDE.md` or a command prompt says the agent may commit, ignore it — this rule wins.
- Never commit with unrelated changes staged or with tests failing.

### Pull requests

- **Load the `create-pr` skill** before you create a PR or draft its text. Do not restate PR formatting here

---

## Writing

Every text a person reads: commit messages, PR bodies, documentation, code
comments, task descriptions. Hand it to the `editor` agent, with the kind of
text, where it goes, and the intent. For a commit message, give the brief
that the Commits section describes. It loads `asd-ste100` and `documentation`,
and runs `ste-lint` until the text passes. Its loop stays out of your context.

For an instruction file, the editor also runs the `review` agent. Take its
report as it stands, as for `dev`, when its Review section shows that the
review ran. Run no `review` on it. Do not resume the editor with findings of
your own.

When you cannot start an agent, load the `asd-ste100` skill and follow it, and
check the text with `ste-lint <file>`.

A small fix to text that the editor already passed needs no new editor call.
That means one or two sentences. Check it yourself with `ste-lint`, and run
the commit-msg hook on a message.

---

## Code Style

### File organization

- **Helper functions last** — in order of call site
- **Single fallback at top** — immediate returns
- **Try/catch for unexpected errors** — handle edge cases appropriately
- **No `utils` bucket** — never place code in a folder or module named `utils` (or similar catch-all names). Name modules by what they do or own.
- **Limit `common`** — use `common` only for code genuinely shared across multiple services (a real cross-service shared package). Within a single service, do not create a `common` grab-bag.

### Tools

- **Search with `rg`** (ripgrep), never `grep`, for content search in bash
- **Keep a blocked command out of a bash line**. The policy parses the line and checks each command that the shell runs. It skips a comment, a quoted heredoc, a single-quoted string and a search argument, so `rg kill x` runs. It checks a command inside `$( )` or backticks, also in a double-quoted string. In an unquoted heredoc it checks `$( )` only. Put text that holds `$( )` or a backtick in a file with the write or edit tool
- **Keep test strings and command lists plain.** Test strings and probe commands, such as `~/Pictures` or `/usr/bin/git commit`, go in a file. Write the file with the write tool in your scratch folder and pass it. In an argument of `printf`, `node -e` or a script, the policy can read that text as a path or a command. Run a list of commands directly in the bash call, not inside `bash -c`. Use `bash -c` only when a tool needs one command string, as `xargs` does
- **Never `cd` to the current working directory** — see Directory (never fabricate a `cd`) under Prohibited Operations. This is an absolute rule, checked before every tool call, not just a style preference

### Documentation and comments

The `editor` agent loads the `documentation` skill for a README, a document or
a code comment, as the Writing section says. The skill decides whether the
text earns its place, and it holds the budget.

### Content quality

- **No trailing whitespace** — `sed -i '' -E 's/[[:blank:]]+$//' {file}`
- **No extra blank lines** — except a single trailing newline
- **Respect `.editorconfig`**
- **Formatting and style go in their own commit**, before the real change, never inside it. A mixed diff hides the change. Make the style commit its own task, and the user still runs it

---

**End of Global Agent Rules**
