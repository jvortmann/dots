---
name: plan
description: Load whenever an implementation plan is about to be written, revised or checked, every time. That covers a request to plan a change, the Plan agent, and a plan that a later task or another agent will build from. It carries the self-containment test, the shape of a plan, how to split the work into pull requests and steps, and how the plan records progress.
---

# Plan

Research the code, then write a plan that another agent can build from. A plan
changes no source code.

## The self-containment test

A fresh agent reads the plan and nothing else. It never sees the conversation
that produced it. Ask of every plan: could that agent build the right thing
from the plan alone?

So the plan carries the constraints, the decisions already made and why, and
what the research found. It does not need every file path. It needs enough
that a competent agent finds the rest and chooses well.

## Research first

- Read the documentation of the repository for its conventions.
- Read the code the change touches, the code around it, and the tests.
- Look for the same problem solved elsewhere in the repository.
- Read recent history on those files, for how they got this way.

## Where the plan lives

Follow the convention of the repository you work in. Look before you write: a
folder for plans or records, a template, and the names of earlier plans. When
you find a template, use it, and it wins over the shape below. When the
repository has no convention, give the plan in the conversation and ask where
it belongs. Never invent a location.

## The shape

Every plan opens with its metadata, so a reader sees its state at a glance:

```md
# <work item id>: <title>

- **Created**: <date>
- **Started**: <date, or "not yet">
- **Last updated**: <date>
- **Status**: <exactly one of: Planning, In progress, Done>
- **Current focus**: <one line on what happens now>
- **Source**: <link to the ticket or issue, or "none">
- **Related**: <linked work with its relation, or "none">
- **Branch**: <branch, or "not yet">
- **Learning**: <~/learn/<topic>, or "none">
```

Keep the status line to one word. The detail goes in the current focus.

`Learning` is optional, and a missing line means `none`. A folder turns on
lesson pages: a `tutor` agent writes one page for each finished step from its
commits. `~/.config/pi/AGENTS.md`, "Code goes to the dev agent", says who starts
it. No step or "Done when" item mentions a lesson. One edit of this line then
runs the same plan with or without learning.

Then the body, in the minimal shape by default:

- Goal
- What to change, and why
- Out of scope, naming the neighboring work left out on purpose
- The testing seams
- The pull requests and their steps
- The skills to use, each with one line on when it applies
- Done when

Use the full shape for an architectural change, a complex feature, or a new
project. It adds the approach with the alternatives you rejected, and what else
the change affects. It also adds the risks, with a mitigation for each.

## Testing seams

Give the plan one "Testing seams" line: the seam where each behavior gets
its test. Prefer a seam that already exists, and use the highest one. Add a
new seam only with a reason, and the ideal is one seam for the whole plan. The
user confirms the seams before the work starts.

## Pull requests and steps

One pull request is enough for most work. Split it when one review would be
too large, or when parts can ship apart. Each pull request is a complete slice
that can ship alone, and the order says which comes first.

Each pull request holds steps. Each step becomes one task. Each task becomes
one commit, or a short series of small commits (`~/.config/pi/agents/dev.md`,
step 12). The description of the task names the step it covers,
because the task id and the step number differ.

- Name a step by its outcome, what is true when it ends. Write "Expired
  tokens get a 401", not "Update the auth middleware".
- Cut by behavior, not by file. A step holds its tests and its code together.
  A map from an exploring agent shows the code, and it is never the shape of
  the steps.
- Give each step the check that proves it.
- Give each step a "Blocked by" line: the steps that must end first, or
  "none". A step that changes a file of an earlier step waits for it.
- Say what a step does, and never paste its code. The code comes when the
  step runs.
- Make the last step a review of the documentation near the changed code.
  It also runs each "Done when" item, one by one. The progress log or its
  archive records the command and its result. An item with no recorded
  result is not done.

Split the steps by kind, because each step is one commit, or a short series
of small commits:

- A formatting or style change is its own step, before the real change.
- A preparatory refactor is its own step, before the feature it makes easy.
  The step names the refactorings it holds by catalog id. Each refactoring
  that needs no other is its own step. The `refactoring` skill tells it
  apart from a refactor inside a cycle, and says when refactorings need each
  other.
- The tests of a feature stay in the step of that feature.
- Tests for behavior that already exists are a step of their own.
- Order the steps so that each commit passes the tests and the build alone.
  The "Blocked by" lines state that order.

The parallel rule in `~/.config/pi/AGENTS.md` says when a blocker ends.
The frontier is the steps whose blockers all ended. They can start next.

A wide mechanical change, such as a rename across the code, cannot go in green
as one slice. Cut it in three:

1. Expand: add the new form beside the old one, so nothing breaks.
2. Migrate: move the callers in batches, one step for each batch. The expand
   blocks each batch.
3. Contract: delete the old form. Every batch blocks this step.

## Record progress

The plan is also the record of the work. Keep two lists at its end:

- **Steps**, a checkbox for each step, marked with the date it finished.
- **Progress log**, a row for each task with the date, what happened, the
  outcome, and the lane and the short hash of its commit. The bullet "The lane
  name" in `~/.config/pi/AGENTS.md` gives the name. A row with no commit, such
  as a spike or a decision, names no lane. A row whose commit failed says
  `not committed: <reason>`, and a merge of another lane can make the short
  hash stale. A row is one line of at most 300 characters. The detail
  goes in the commit message or in the report of the task.

After each task, record it in the plan:

- Mark its step, and add its row to the log.
- Update the status, the current focus and the last-updated date.
- Record what changed from the plan and why.
- Name what the next task now needs.
- Add each new follow-up as a step or a note.

Then archive the log when it has more than 20 rows. A plan that still
describes the first idea after five steps misleads the agent that reads it
next.

To archive the log, move all rows except the last 10 to the end of a file
beside the plan. Keep their order. Name the file after the plan, with `-log`
before `.md`: `plans/auth.md` gets `plans/auth-log.md`. When that file does
not exist, start it with the table header. Under the log heading of the plan,
add a line that gives the path of the archive. A long log makes the plan
large, and an edit of a large plan fails more often.

Several agents can work on one plan at the same time. Then each agent writes
the items of its task to a file of its own in a plan updates folder. It does
not edit the plan. Later, one agent applies each file to the plan.
