---
name: git-commit
description: Load whenever there is a commit message to work on, every time. Who runs the commit makes no difference, and neither do the words of the request. Writing one, revising one, or handing one over all count, as does a finished task that needs its message and a draft that ste-lint or the commit-msg hook rejected. It carries the two checks a draft must pass, and the handover. It points to AGENTS.md, "Who commits", for who runs the commit.
---

# Git commit

`~/.config/pi/AGENTS.md`, "Who commits", says who runs a commit. A `dev`
commits its task when its work ends, by step 12 of
`~/.config/pi/agents/dev.md`. When you do not run the commit, draft the
message, check it, show it, copy it, and stop.

## Read the change first

- The diff of the commit. In a GitButler repo, run `but diff <changeId>`. It
  shows only that commit. Before a commit, run `but diff <ids>` with the
  IDs of the files or hunks that it takes. Outside a GitButler repo, run
  `git diff -- <the files of the task>` and read each new file. Read it
  right before you draft, and write from that diff. Never write from memory
  of your edits, because the user can commit or change part of them in the
  meantime.
- `git log -5 --format='%B'` for the voice of the recent history.
- Never prepare a commit that holds unrelated changes, or one with a failing
  test.
- A task with several slices lands as several small commits, each with its own
  diff and its own message. A small task is one commit. Step 12 of
  `~/.config/pi/agents/dev.md` gives the order and the cuts.

## The message

Follow the template at `~/.config/git/message`. Read it once in a session,
and not again for each commit. Load the `asd-ste100` skill for the words.

- **Decide the body first: does the title say enough?** For a `config`,
  `deps`, `ci` or tooling change the answer is yes by default, so write no
  body. Write one only when the title cannot carry the why.
- **Title** — an uppercase first letter, the imperative mood, 50 characters
  or less, and no period. The hook rejects a title past 72.
- **Body, when there is one** — why the change exists, and what changes for a
  user or for the system. The diff shows how, so do not restate it. One
  paragraph, wrapped at 72. A second one only when the first cannot hold it.
- **The message states only the what and the why.** The title is the
  short what, and the body is the why. Never name another commit or a later
  one. Never give proof of work. That means a test run, a measurement, a
  comparison, what you checked, or what the change does not do. Proof goes
  in your report, not in the message.
- **No bullets by default.** A list needs three or more independent facts.
  Never one bullet for each file, each function or each step.
- **Name a mechanism only when it surprises.** Why the obvious approach
  failed, or a constraint the reader cannot see. When you cannot name the
  surprise, leave it out.
- **Change-type** — one value from the template, and the most specific one.
  - `feature`: a new or changed capability. `fix`: a defect.
  - `refactor`: structure and organization only, with no change in
    behavior. The `refactoring` skill holds the definition.
  - `config`: a change to configuration only, such as a setting, an option
    or a value. It can change behavior. A package list that keeps the same
    packages is `config` too, such as a Brewfile formula with a new name.
  - `deps`: only when the package change is the whole commit, such as a
    version bump or a plugin added or removed with nothing else. A commit
    that adds a capability is `feature`, even when it installs a package.
  - `ci`: the build, the CI pipeline and the scripts that run them. The
    settings of a tool, such as a linter rule, are `config`.
  - `docs`, `test` and `style` as named.
- **No `chore`.** The hook rejects it. Each change has a type above. A
  package change is `deps` or `config`. Build or tooling is `ci` or
  `config`. Dead code that you remove is `refactor`.
- **A file an agent reads as instruction is code, not documentation.** Pick
  the type by what changes in its behavior. A new behavior is `feature`, a
  broken one is `fix`, and one that holds is `refactor`. `docs` is right
  only when the text explains and nothing acts on it.
- **Copy-paste ready** — no heading for the title or the body.

```
Bad:  I compared nvim and bat with the variable unset and set. The next
      commit moves them to XDG_CONFIG_HOME.
Good: XDG_RUNTIME_DIR is for sockets only, so config paths now rest on
      XDG_CONFIG_HOME.
```

A version bump in a settings file needs no body:

```
Bad:  Raise the pi version in settings

      The settings file pins the version of pi. The new value makes
      the agent use the newer release.

      Change-type: deps
Good: Raise the pi version in settings

      Change-type: deps
```

## Check the draft

Write the draft to a temporary file with the write tool, and run both
checks against it. Never write it with a heredoc in bash. An
unquoted heredoc runs a `$( )` or a backtick in the message. The policy
checks a `$( )` command there. That command can trip a deny or an ask.

Give the file a `.txt` name. `ste-lint` skips a name such as `x.msg`, or one
with no extension, and passes its text with no check. This holds for each
draft with no file of its own, such as a pull request body.

1. Run `mktemp -t msg`. It makes an empty file and prints its path, here
   `<path>`.
2. Write the message to `<path>.txt` with the write tool. No line may start
   with `#`, because `but reword` keeps such a line, and the hook does not
   catch it:

   ```
   Title here

   Body here.

   Change-type: fix
   ```

3. Run both checks on that file:

   ```sh
   ste-lint <path>.txt
   ~/.config/git/hooks/commit-msg <path>.txt
   ```

For a message with no body, drop the `Body here.` line and the blank line
after it. Read what they report, revise the text, and run them again.
Neither tool rewrites prose, because only the author knows the intent. The
user reads a corrected message, never a warning. The commit or the
reword takes this file with `-F`, as "Who commits" says.

## Hand it over

A dev that committed hands no message over. Its report gives the lane, the
hash and the title. The session the user reads then runs no check again and
copies nothing, as "After the report" in
`~/.config/pi/AGENTS.md` says. "Lanes waiting to merge" there says how the
lanes merge.

The rest of this section is for a message that the user asks for, to commit
by hand. A subagent puts that message in its report and copies nothing.

Print the final text in a fenced block one time, at the handover. Print it
again only after a revision, or when the user asks for it. Print it again
also when the last copy scrolled out of view. The clipboard is not the
handover, because nobody can read it. A handover that says the message is
ready or on the clipboard, and does not show it, delivered nothing.

- Print the text that passed both checks, and never an earlier draft.
- Put the message alone inside the block, with no comment of yours in it, so
  it copies clean.
- Copy the same text with `pbcopy < <path>.txt`. Then remove the file and
  the file without `.txt` that `mktemp` made: `rm <path> <path>.txt`. Copy only
  in the session the user reads directly. A subagent leaves the clipboard
  alone and puts the message in its report, because the clipboard belongs to
  the user.
- When a subagent reports such a message, the session the user reads prints
  it and copies it.
- Name the files the commit touches, and stop there.
- When a file carries unrelated work as well, say so, and name the hunk IDs
  from `but diff` that the commit takes.
- When the spelling check rejects a tool name, a flag or an identifier, keep
  the word and name it in the reply. The user adds it with `zg`. Rewording a
  message to please a dictionary trades the precise name for a vague one.

## Trailers

Use only the trailer keys the template carries, with the values and the shape
it shows. Keep them in this order: `Work-item-id`, `Change-type`, `Refactoring`,
`See-also`, then the advisory ids.

The trailers form one block after one blank line that follows the body. Put
each trailer on its own line, with no blank line between trailers. Git reads
only the last paragraph as trailers, so a blank line turns the earlier ones
into body text.

Bad:

```
Change-type: feature

See-also: https://example.com/spec
```

Good:

```
Change-type: feature
See-also: https://example.com/spec
```

- **`Work-item-id`** comes from `prepare-commit-msg` on a branch whose name
  has a ticket id. Only three name shapes count: `<ticket-id>-<description>`,
  `<ticket-id>/<description>` and `<developer>/<ticket-id>-<description>`,
  where the developer folder holds letters, digits, `.`, `_` or `-`. So
  `JIRA-123-x`, `JIRA-123/x` and `jv/JIRA-123-x` all give `JIRA-123`, but
  `jv/JIRA-123/x` and `a/b/JIRA-123-x` give none. Do not write it by hand,
  because the hook adds it at commit time.
  In a GitButler repo the hook does not run. There, step 12 of `dev.md` adds
  it with `add-work-item-id` before the reword.
- **`Refactoring`** goes on a `refactor` commit, and names the catalog id of
  each refactoring it applies, such as `extractFunction`. Write one line for
  each. The ids are in the `refactoring` skill.
- **`See-also`** points at an outside reference the change adapts or depends
  on: a website, a commit hash, or a `file:line`. Write one line for each
  reference.
- **`GHSA-id`, `CVE-id` and `CWE-id`** go on a change that fixes a security
  issue. GHSA and CVE name the advisory, and CWE names the class of weakness,
  such as `CWE-502`. Write one line for each id, as many as the fix clears.
  They do not come in sets, because an advisory can have a GHSA id and no
  CVE id.
  The body names the vulnerable range, the patched version, and how the
  package reaches the tree.
