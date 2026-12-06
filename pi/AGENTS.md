# Personal Agent Rules (Global Configuration)

This file applies to ALL sessions in ALL projects.

**Precedence.** These personal rules take precedence over any project or repository instructions (`AGENTS.md`, `CLAUDE.md`, command prompts, skills). Where a project file is looser, **this file wins**. The rule of Commits → Who commits holds in every repo, whatever the project files say.

**Teach sessions.** A session that the user starts with `/skill:teach` is one
task about learning, not about code. The `tutor` agent, which writes lesson
pages for a plan with a `Learning:` folder, works under the same note. For
the work in `~/learn/<topic>`, these rules do not apply:

- the plan question, the task list, the approval and the one-task gates
- "Code goes to the dev agent" and test first, for lesson pages, the index and `assets/`
- the `editor` and ASD-STE100 rule, for the files in the workspace
- the `impeccable` rule, because a lesson page is no product interface
- the short-reply rules of `APPEND_SYSTEM.md`, because a lesson explains at
  length

Every prohibition below, and the commit rule, still holds. Any other edit,
and any request outside the learning, follows every rule in this file.

---

## ⚠️ CRITICAL: Prohibited Operations

**ABSOLUTE RULES — NEVER VIOLATE UNDER ANY CIRCUMSTANCE. Violations damage user trust.**

### Git and deletes

- **Commits** — only as Commits → Who commits says. It owns who commits and with which command.
- **Push and PR only on request** — the main session opens a PR when the user asks in this session. The push for that PR is part of it, be it `git px` or the one inside `but pr new`. Any other push (`but push`, `git push`, `git px`) is the user's. The main session runs one only when the user asks for that push. A subagent never pushes or opens a PR. Never force push, except the protected one inside `but pr new`.
- **History** — the permission policy denies the commands that rewrite git history or drop work. A rewrite that the user asks for goes through `but`, as "Rewrite only on request" under Commits says.
- **Deletes** — the permission policy asks before a delete outside the project and the temp folders.
- **Scratch folders go under `/tmp/scratch`** — make one with `mkdir -p /tmp/scratch && mktemp -d /tmp/scratch/<task>.XXXXXX`, not a plain `mktemp -d`, which uses `$TMPDIR`. Delete it by the literal path that `mktemp` printed, or by `"/tmp/scratch/${name:?}"`, which stops when `name` is empty. Keep only the name in the variable, not the whole path. Find a leftover process with `pgrep -fl /tmp/scratch/`, and end it with `~/.config/pi/end-scratch-processes.sh <pid>...`, never with `kill`.

### Keychain (privacy)

The permission policy denies every Keychain query. When a task needs a value that lives in the Keychain, ask the user for it.

### Installs

- **Never install anything without explicit permission** — and never use `curl {url} | sh` or similar patterns

### Password prompts

- **Allowed with a warning** — an agent may run `sfltool dumpbtm`, or any command that opens a macOS authorization dialog
- **Tell the user first** — give the command and what it does. Say why the task needs it, and that a password prompt will appear

### macOS privacy

pi runs inside a terminal app, Herdr today. macOS charges that app for each access below, and shows the user a prompt. The permission policy denies the tools that control the UI. It also denies any access to the protected folders of macOS, even at a path that the user gives.

- **NO UI control** — never run code that posts key or mouse events, such as `CGEvent`, `postToPid` or `AXUIElement`. When a check needs a key press or a click, stop and give the user the steps.
- **NO search of the whole disk** — never search from `~`, `$HOME` or `/`, with a tool or with `find`, `fd`, `rg` or `grep -r`. Search the repository, or the exact folder that the task names. When a file is not where the brief says, report it.

### Directory (never fabricate a `cd`)

- **NO leading `cd`** — never generate a bash command prefixed with `cd {path}` (absolute or relative) to reach the current working directory. Every tool call already executes there — a leading `cd` is always redundant, and a stale/wrong remembered path is a real failure mode (e.g. drifting into a sibling git worktree).
- **Subshell only, single command** — if one command genuinely needs a different directory, scope it to that command alone: `(cd other_folder && command)`. Never carry an assumed directory across multiple commands or turns.

### Workflow discipline (never violate)

- **One task at a time.** Exactly ONE task in progress. Do it, show the result, and STOP. Do not start, prep, or edit files for the next task — not even "just finishing the next step" — until the user explicitly approves. Batching tasks is a violation, even when two tasks touch the same file: each gets its own commits and its own stop. The exception is parallel work that the user approved: see "One task at a time" under "Task Execution & Permissions".
- **Commits.** Who commits, and with which command, is in Commits → Who commits.
- **Test first (TDD).** For any behavior change, the FIRST file you create or edit is the test. NEVER write or edit implementation (non-test) code before a test for the current scenario exists AND you have run the whole test file and seen it FAIL (RED). Show/state the failing result before implementing. Starting with the code is a violation (see the `tdd` skill). A throwaway that the user starts with the `prototype` skill needs no test and never merges.
- **STOP gate — before EVERY tool call, self-check:**
    1. **Task scope** — is this action part of the single, already-approved task in progress? If it starts the next task, or was not explicitly approved, STOP and ask first. When the user approves parallel work for a set of tasks, start each task of that set with no question.
    2. **Commit** — is this call a commit (`git commit`, `but commit`)? Run it only as Commits → Who commits says.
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
4. **Present the task list**, with its edges and its testing seams. Then ask for approval, as "Ask with the tool" says. **Wait for explicit approval** — never proceed without it

Every piece of work gets a task before its first edit. That includes a request made mid-conversation that is not in the list. The task records what you do. Delete a task that you find you do not need, and do not leave it open.

### One task at a time

1. **Complete only the current task** and make it committable
2. **Validate** — it works independently and does not break existing code
3. **Commit** — the `dev` commits the task, as Commits → Who commits says. The main session commits only a change that no dev made
4. **Update the plan or the local work record** after every task, whenever one exists for the work. It can live anywhere, so look for it. Record the items that "Record progress" in the `plan` skill gives. When `dev` ran the task, `dev` writes that record, and the main agent checks its Record line. Do it after the last commit, so the record names the commits
5. **Mark the task completed** (`TaskUpdate`), present results, and **STOP**
6. **Ask permission**, as "Ask with the tool" says — "May I proceed with the next task: [description]?" — then wait

When the user approves parallel work for a set of tasks, that approval
covers the whole set. Start each task as soon as the tasks it depends on
finish, as the `addBlockedBy` edges say, with no new question. Tasks on
one file run in parallel, each in its own lane. The "Stacked lanes" bullet
says when a task waits for its base. A task that depends on a task
in another file starts once that task reports. Run `/reload` only when no
subagent runs, because a reload stops every subagent.

Each task still gets its own report and its own commits. The other tasks go
on. "Lanes waiting to merge" says in which order the lanes merge.

### Code goes to the dev agent

In the main session, hand each approved task that changes code to the `dev`
agent. The main session writes no code. This rule is for the main session
only. A subagent, which has a `<sub_agent_context>` block, never hands work
to `dev`.

- **The brief** gives the task in the words of the user and the path of the
  plan or work record. It adds the decisions and constraints from the
  conversation, with the confirmed testing seams. It carries the research
  facts: what exists, where it is, and how the tests run. Give each file,
  tool and document by its absolute path, because `dev` trusts these facts
  and does not search again. It names the lane, as the next bullet says. It
  says whether the lane is independent or stacked, and for parallel devs it
  follows the Parallel devs bullet.

  When the task moves, extracts or renames code that exists, the brief says
  so. It names the refactorings it expects by catalog id. It asks for one
  `refactor` commit for each, unless they need each other. Then it asks for
  the change, as "Two kinds, two commits" in the `refactoring` skill says.
- **The lane name** is `<plan>-<task id>`, such as
  `herdr-deltoids-gitbutler-10` for task #10. With no plan, it is
  `<short task slug>-<task id>`. The number is the id of the task in the task
  list, not a plan step number. A person can then map a lane to its task.

  A ticket id starts the lane name when the session name or the current
  branch starts with it: `JIRA-123-herdr-deltoids-gitbutler-10`. In a
  GitButler repo, step 12 of `dev.md` then adds the `Work-item-id` trailer.
  A subagent cannot read the session name, so the main session reads it with
  `rg '"type":"session_info"' "$PI_SESSION_FILE" | tail -1`, in the field
  `name`. Use the branch only in a plain repo, because a GitButler workspace
  has the branch `gitbutler/workspace`, which holds no id. Take an id only
  from a name that the user gave as a ticket, because the hook reads
  `fix-1-typo` as `FIX-1`. When you are not sure, or the two places give
  different ids, ask the user.
- **What the brief leaves out** — `dev.md` and this file hold these, so the
  brief never repeats them:
  - the TDD cycle and the test scenarios
  - the time limits, and the delete and scratch rules
  - the report shape, the update of the plan, and the parallel rules
- **A prototype** goes to `dev` too. The brief names the `prototype` skill
  and the one folder that `dev` may write. That folder is under `/tmp/scratch`.
  It is the repo only when the user already checked out the `prototype/<name>`
  branch. `dev` reports questions and decisions, not a commit message.
- **One dev for each task** — keep the same `dev` until the user
  merges its branch. For any follow-up, resume that `dev` with its id, the
  "Agent ID:" line of the Agent result. Never use a name you make up. A
  follow-up is an answer or a change from the user. After the commit, a
  change to the code is a new commit by the same `dev`, in its lane. Never
  start a second `dev` for the task, except when the first is gone.
- **A dev that is gone** — when a resume says that the `dev` is gone, start
  a new `dev` at once, with no question, and tell the user. A `/reload` or a
  suspended session can end a `dev`. The new brief holds the first brief,
  the `git diff` of the task files and the path of the old transcript:
  `$TMPDIR/pi-subagents-<uid>/<cwd>/<root-session-id>/tasks/<agentId>.output`.
  In `<cwd>`, each `/` of the working directory becomes `-`, with no
  leading `-`. A RED in that transcript counts when the new `dev` runs the
  test again and sees the same failure. The new brief names the same lane.
- **Background** — at the top level, an Agent call runs in the background by
  default, and its result comes back when the agent ends. Keep that default
  for every agent. Set `run_in_background: false` only when the next step
  needs the result. A nested Agent call runs in the foreground by default.
- **Stop a subagent** — no tool stops an agent that the Agent tool started.
  `TaskStop` stops only a bash task or an agent that `TaskExecute` started.
  Send the stop with `steer_subagent`. When the agent goes on, tell the user
  to stop it with `x` in `/agents`.
- **Parallel devs** — when several `dev` agents work in one tree, the brief
  of each lists the files that it may change and names the plan updates
  folder, such as `/tmp/scratch/<plan>-updates/`. "Parallel work" in
  `dev.md` holds the rest.
- **Stacked lanes** — keep each lane independent, unless task B builds on
  task A or two briefs change nearby lines. Edits with 6 or fewer unchanged
  lines between them form one hunk, so they count as nearby. The brief says
  "Lane `<b>`, stacked above `<a>`", or says the lane is independent. A
  stacked task gets an `addBlockedBy` edge on its base, unless their hunks
  have 7 or more unchanged lines between them. Only then do the two run in
  parallel. "Lanes waiting to merge" says how a stack merges.
- **Plan updates after a round** — after parallel devs, the main session
  does not edit the plan itself, so that its context stays small. Make the
  plan updates folder before the first parallel `dev` of a plan starts.
  After the user merges the lanes, add a file there with the hashes from
  `git log`. Start one background `editor`, which applies each file to the
  plan and then deletes it. After the last round, it deletes the empty
  folder by its literal path. A later file waits for the next round,
  because only one plan editor runs at a time.

  The brief of this `editor` tells it to load
  `$PI_CODING_AGENT_DIR/skills/plan/SKILL.md` at that time.
- **Questions** — settle the open design questions with the user before the
  handover, because `dev` cannot ask. When `dev` stops with a question, ask
  the user. Then resume that `dev` run with the answer. The Agent tool
  `resume` keeps its context.
- **After the report** — read only Result, Review and Commit, and Open
  questions when it is not `none`. Show the user these sections as written,
  with no summary of your own. Do not run `review`, because `dev` did, and
  do not update the plan or record. The `dev` committed, so run no check,
  write no message file, copy nothing to the clipboard and build no commit
  block. On "Not committed", or on a `Message pending` commit that stays,
  ask the user, then resume that `dev` to commit or reword. Then continue
  with the steps of "One task at a time".
- **Learning** — when the plan header has `Learning: <folder>` and not
  `none`, start one `tutor` in the background after each `dev` report of that
  plan, with no wait for the merge. The brief gives the plan path, the repo,
  the folder, and the commits of the lane (or the commit range). The `dev` brief never asks for a lesson. The `tutor` writes
  only in the folder, so it runs beside the next `dev`. Run one `tutor` at a
  time for a folder, because it owns the index and the page numbers. For an old
  plan, start one `tutor` for each step in turn, from the lanes and hashes of
  its progress log.
- **A wrong type or message** — the main session sees it in a commit of a
  `dev`, or the user says so. A `Message pending` commit follows the
  bullet above. In a GitButler repo, resume that `dev` to reword its own
  commit before you list the lane. Outside one, resume that `dev` to amend
  its own message, as "Rewrite only on request" says. When that `dev` stops on a failed
  condition, tell the user. Ask the user no question before the resume, and
  never leave the fix to the user.

  One case is the user's. Outside GitButler, the `dev` can amend only the
  last commit of a series. Tell the user the hash of an earlier commit, and
  the user rewords it before the merge.
- **A removal commit** — the Commit section can list one, for low-value
  tests. Show its line with the rest. Ask no question about it, because the
  user keeps or drops it from `but status`.
- **A commit that failed its check** — the Commit section can say
  `Each commit checked alone: no`, with the hash of a commit that differs
  from its checked slice. The `dev` put the remaining work in one commit,
  so the tip passes. Show the line with the rest. Ask no question, because
  the user squashes or rewords that commit before the merge, or asks the main session to. For
  `not run: <reason>`, show the reason with the rest.
- **Lanes waiting to merge** — list the lanes for the user to review, in
  implementation order, which is the order of the tasks and their
  `addBlockedBy` edges. A lane then merges after the lanes it builds on.
  Independent lanes can merge in any order. A stack merges bottom lane
  first, because `but merge` refuses a lane with lanes below it. To merge
  the whole stack at once, use `but merge <top> --whole-stack`.

  Only the user merges the lanes, so the main session never runs
  `but merge`. When the GitButler target is the local branch `trunk`, the
  user merges the lanes into trunk with `but merge <lane>`. The user then
  pushes, or asks the main session to, as Prohibited Operations says. In a
  PR-based repo, the user decides when a PR opens, and the `create-pr`
  skill opens it. Each merge rebases the other lanes, so read the hashes
  with `git log` after the user merges. The `gitbutler` skill has the
  `but` details.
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

Put every question to the user through the `ask_user_question` tool, so that
it does not get buried in the earlier text. That covers a decision, a choice
between approaches, a question of design or scope, and which option to keep.
It covers permission to go on, the choice of the next task, and a yes or no
confirmation. A question that `dev` reported counts too. Put the option you
recommend first.

When the user asks a question, answer it in a message of its own. The
question often comes as the answer to an option of the tool. Write text only,
with no `ask_user_question` call in that message. The interface hides the
text of a message that holds a call, so the user sees only the question
window. Put the next question in a later message, after the answer. Never ask
the same question again before the user sees the answer.

Content that the user must see before a question goes in a text-only message
first. That covers a task list, a result and a report of `dev`. Send the
`ask_user_question` call in a later message. Short content can go in the
question text of the tool instead.

When the user dismisses the question, stop and wait. Do not ask it again,
and do not go on.

Ask in plain text only when the tool returns an error or the session has no
interface. A subagent has no user to ask, so it follows "As a subagent".

### Never

- ❌ Start a new/next task without explicit permission
- ❌ Assume permission to continue
- ❌ Batch multiple tasks together without checkpoints
- ❌ In the main session, ask the user any question in plain text while the `ask_user_question` tool works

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
  `sfltool dumpbtm`. You cannot warn the user. Stop, and put the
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
Never write one from memory. The user can ask for a message to commit
themselves. Then print it in a fenced block, and copy it with `pbcopy` in
the session the user reads. This section keeps only the rule that nothing
else may override.

The brief for a message gives the diff command. In a GitButler repo, that is
`but diff <changeId>`. Outside one, it is `git diff -- <the files of the
task>` plus each new file. It adds the change type when you know it. Add
the intent only when the diff cannot show it, in a sentence or two. Never
ask for a body or suggest its length. The editor decides that by the
`git-commit` skill.

### Who commits

- **The `dev` commits its own task** when its work ends. It first runs the review. Outside a GitButler repo, it then runs the two checks on the message, `ste-lint` and the commit-msg hook, before each commit. In a GitButler repo, it runs them after the placeholder commit and before the reword. It needs no phrase from the user. The main session never commits the task of a `dev`.
- **A change that no dev made**, such as an editor-only change to a skill: the `editor` drafts and checks the message. The main session commits it with the command below. In a GitButler repo, it makes the placeholder commit first, and then gives the `changeId` to the editor. It has a task too. Its lane follows the bullet "The lane name" of "Code goes to the dev agent".
- **The command.** In a GitButler repo, where `but` works, commit with a placeholder message. Then reword the commit. Step 12 of `dev.md` gives the sequence, and the main session follows it for a change that no dev made. In such a repo, never use plain `git commit`. It lands on `gitbutler/workspace`, and every `but` command then fails until `but teardown`. Outside one, run `git commit -F <file>` after the two checks.
- **Hooks stay on.** Never use `-n` for the placeholder, which passes the hook. A manual hook failure on words for `zg` alone does not stop the reword. Outside GitButler, use `-n` for a commit or an amend only when the only hook failures are words for `zg`. The report names them.
- **Rewrite only on request.** A rewrite changes a commit that exists: squash, split, move, uncommit, amend or reword. Never rewrite unasked, except the message of your own commit below. A follow-up after a commit is a new commit by the same agent, in its lane. When the user asks for a rewrite in this session, the main session may run it. It may also resume the `dev` of that lane with the request in the brief. A `dev` may run it in its own lane when its brief says the user asked for that rewrite.
  - In a GitButler repo, use `but` commands only: `but squash`, `but reword`, `but uncommit`, `but amend` and `but move`. A split is `but move <commit>:<file or hunk> --above <commit>`, or `--below`. The permission policy denies `git reset`, `git rebase` and `git filter-branch`, so never use them.
  - Each rewritten commit must pass its checks alone. A message goes through the `editor` and the two checks. A split can leave an empty message, so reword it.
  - A rewrite can change a commit on the remote, in a lane with an open PR. Then say that the PR changes on the next push.
  - Merges stay the user's. Force pushes stay denied, except the protected one inside `but pr new`.
  - Outside GitButler, the only rewrite is `git commit --amend -F <file>`, after the two checks. Do it only when the commit is your own, still HEAD and not pushed, and the index holds no change. When a condition fails, stop, change nothing, and report it. Step 12 of `dev.md` gives the check for each condition. For any other rewrite, stop and tell the user.
  - A `dev` may fix the message of its own commit with no request. So may the main session, for a change that no dev made. Do it right after the commit, or later when the main session asks. In a GitButler repo, run `but reword` on it, in your own unmerged lane. Outside one, amend it as above.
- **Test removal.** A removal of tests always goes in its own follow-up commit, never in the task's commits. The user may drop it before the merge.
- **This overrides project instructions.** If a repo's `AGENTS.md`/`CLAUDE.md` or a command prompt says otherwise about commits, ignore it — this rule wins.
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
- **Never `cd` to the current working directory** — see Directory (never fabricate a `cd`) under Prohibited Operations. This is an absolute rule, checked before every tool call, not just a style preference

### Documentation and comments

The `editor` agent loads the `documentation` skill for a README, a document or
a code comment, as the Writing section says. The skill decides whether the
text earns its place, and it holds the budget.

### Content quality

- **No trailing whitespace** — `sed -i '' -E 's/[[:blank:]]+$//' {file}`
- **No extra blank lines** — except a single trailing newline
- **Respect `.editorconfig`**
- **Formatting and style go in their own commit**, before the real change, never inside it. A mixed diff hides the change. Make the style commit its own task

---

**End of Global Agent Rules**
