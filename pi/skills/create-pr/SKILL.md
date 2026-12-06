---
name: create-pr
description: "Load whenever a pull request is about to be created, or its title or body drafted, every time. The words of the request make no difference, and neither does a PR template in the repository. Load it before the first word of the draft. It carries the order of precedence over project PR rules, how to match the voice of the user, what a reviewer needs to read, and the steps to open a draft PR."
---

# Create a PR

This skill sets voice, perspective and detail. It sets no hard format. A
project that needs a format keeps it in its own file.

## Project guidelines first

Look for `.pi/pr-guidelines.md` at the root of the repository.

- When it exists, read all of it. Its format, title, trailers, links and
  extra texts win over this skill, over the repository PR template, and over
  PR rules in a project `AGENTS.md` or `CLAUDE.md`.
- Without it, follow the repository PR template for the format when there is
  one. Follow this skill for everything else.

## Voice

Write like the user. Read two or three of the recent PRs of the user in this
repository, with `gh pr list --author @me --state merged --limit 3` and then
`gh pr view <n>`. Catch the tone, the length and how they open. Take the
voice only, never the content.

Skip this where the user has no PRs, such as a public repository of someone
else.

## Perspective

Write for a reviewer who has not opened the code. Readers outside the team
review the PR too. A text that only its author can decode sends them back
with questions.

- Say what changed for users or the system, and why.
- Give the behavior before the mechanism. Say what the system did wrong, or
  what it does now, then the cause.
- A bold lead names the behavior, never the internal.

```md
Cryptic: **The retry match no longer reads stack frames.** The client builds
each error in `socket_pool.js`, so `socket` matched every error.

Clear: **A failed query no longer retries when the error cannot go away.** The
retry check searched the whole error text for words such as `socket`. Every
ClickHouse error names `socket_pool.js` in its stack, so every error looked
worth a retry.
```

## Detail

- Never list the files or the tests, and never narrate the diff. A list of
  the files that changed is not evidence. A structural view is a graph, a
  tree or a folder layout. Add one only when it is the evidence for the
  change.
- The body explains only what the change needs of this: the problem, the
  solution, the trade-offs, the merge risk, the evidence and the open
  questions. Never add a commit list or a commit order. Never say why a commit
  exists, such as a refactor, a removal, a split or the docs. Name a commit
  only as a link inside the explanation of the solution. Do it only when the
  commit has a URL and the reader needs it: "`<link>` did this".
- Name a function, a file or an error only when the sentence says what it
  does and the reader needs the name to find the change.
- Keep cause and effect in one place. A reader must not join three sentences
  to learn why something failed.
- Add context only for what the diff cannot show. That is a decision that
  could have gone the other way, state outside the diff, or something left
  out on purpose.
- Keep the text as small as the change allows.
- Add a test plan only when the change is complex enough to need one.

## Risk and evidence

Give the reviewer the merge risk and the evidence in the shape that fits the
change. They need no fixed headings, and a small change needs only a line.

- **Merge risk.** Say whether the change is a one-way door or a two-way door.
  A one-way door is hard to undo, such as a data migration or a public
  interface. Give the blast radius: what breaks, and for whom, if the change
  is wrong.
- **Evidence.** Show the behavior before and after the change, by output, a
  screen image or a reproduction. Pick the one run that proves the change.
- Keep personal data out of pasted output, as the personal-data rule in
  `pi/APPEND_SYSTEM.md` says.
- Never take a screen image with `screencapture`. The `reproducible-locally`
  skill says how to capture one.

## Steps

1. Inspect the branch, its diff against the default branch, and its commits.
2. Read the project guidelines, when they exist.
3. Hand the title, the body and any other text the guidelines ask for to the
   `editor` agent. Give it the intent and the commit range. When you are the
   editor, draft them yourself.
4. Run `git config gitbutler.project.targetRef`. With no value, push with
   `git px`, only when needed, and create the PR with
   `gh pr create --draft`. There, `git px` is a plain `git push` that
   passes on its arguments. Then go to step 6. With a value, the repository
   uses GitButler, so do step 5 and never run `gh pr create`. Only
   `but pr new` keeps the PR base branches and the stack metadata right.
5. In a GitButler repository, open each PR with `but`:
   - Run `but config forge list-users`. With no account, stop and ask the
     user to run `but config forge auth` in a terminal. `but pr new` uses
     the login of GitButler, not the login of `gh`.
   - Write one file for each branch: the title on line 1, then the body.
     Draft it in steps 1 to 3, from its diff against the branch below it
     in the stack. Put the file in a folder under `/tmp/scratch`, never in
     the repository. `-F` skips the PR template of GitButler, so use the
     format that "Project guidelines first" gives.
   - For each PR, run `but pr new <branch> -F <file> -d --json`, with the
     bottom branch of each stack first. Run no `git push` or `git px` before it,
     because it pushes the branch and its ancestors. Take the PR URL from
     the JSON output.
   - Keep the bottom-first order. A run on a higher branch also opens a PR
     for each lower branch with no PR, with a default body from its
     commits. `but pr new` skips a branch that has a PR.
   - `but pr new` force pushes with force-push protection on. It fails when
     the remote has commits that the push would drop. Stop and report that
     failure. Never pass `-s`, which turns the protection off, or
     `--no-hooks`.
6. Post any extra text the guidelines ask for.
7. Return the URL, the title and the body of each PR.

The prohibitions in `~/.config/pi/AGENTS.md` hold. Never commit or amend to
make a PR. Never force push by hand. The protected force push of
`but pr new` is the only force push this skill allows.
