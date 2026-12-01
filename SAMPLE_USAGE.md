# BoB Sample Walkthrough

This document demonstrates a complete BoB run from feature idea to reviewed code using realistic prompts and expected outputs.

## Scenario

Feature idea: add a "stale draft reminder" that notifies document owners when drafts have not been updated for 14 days.

## Prerequisites

- BoB installed (its folder reachable from `bob.module_path`)
- `.sdlc/config.yaml` exists
- You are in your project root

Every step below starts by asking for your **definition of done** for that phase (what has to be true for you to accept it) and ends by checking each item before you approve. Have it ready; the agent won't write it for you.

## Quick Run (one skill per step)

### 1) Spec the feature

Invoke:

```text
bob-spec
```


Example input to provide:

```text
We need stale draft reminders. If a draft has not been updated in 14 days, notify the owner by email and in-app notification. Include snooze for 7 days. Start with internal users only.
```

Expected artifact:

- `.sdlc/stale-draft-reminders/feature-spec.md`

What to review before moving on:

- P0/P1 requirements are explicit
- success metrics are measurable
- out-of-scope is clear

### 2) Create technical design

Invoke:

```text
bob-design
```


Expected artifact:

- `.sdlc/stale-draft-reminders/technical-design.md`

What to review:

- data model updates
- API or job contracts
- observability (New Relic/Amplitude) coverage

The design step grills you before it records decisions: answer each round (every question has a recommended answer; "yes" accepts it) until nothing is left open, and approve any spec edits it proposes.

### 3) Plan, stage 1: map user flows

Invoke:

```text
bob-plan
```


Expected artifact:

- `.sdlc/stale-draft-reminders/user-flows.md`

What to review:

- main flow (owner receives reminder)
- alternative/error flows (email failure, snooze path)
- requirement traceability

### 4) Plan, stage 2: test plan (same `bob-plan` run)

Invoke:

```text
bob-plan
```


Expected artifact:

- `.sdlc/stale-draft-reminders/test-plan.md`

What to review:

- Given/When/Then quality
- priority levels (P0/P1/P2)
- IDs like `TC-001`, `TC-002` for traceability

### 5) Plan, stage 3: tasks (same `bob-plan` run)

Invoke:

```text
bob-plan
```


Expected artifact:

- `.sdlc/stale-draft-reminders/tasks.md`

What to review:

- dependencies are correct
- each task is a thin end-to-end behaviour (the first one runs through every layer), small enough for one implement run
- test cases mapped to tasks

### 6) Implement, one task at a time

Invoke:

```text
bob-build
```


The skill takes the first task whose blockers are done, proposes the seams it will test through, and waits for your OK. Then it builds the task one failing test at a time.

Expected output:

- tests and source files for that task in your project directories, with the full suite passing
- the task marked `done` in `.sdlc/stale-draft-reminders/tasks.md`, with its acceptance criteria ticked

Review and commit the slice, then run `bob-build` again (ideally in a fresh session) for the next task. Repeat until every task is done.

### 7) Verify the prototype

Invoke:

```text
bob-verify
```


The first time, BoB asks for the command that starts your app (for example `bin/dev`), a URL that answers when it's ready, and the base URL. It confirms the smoke-flow steps with you, then:

- pushes the branch (after asking) and waits for CI to go green;
- starts the app with your command and waits for the ready check;
- runs the smoke flow of the workflow you just built and saves a screenshot per step.

Expected artifact:

- `.sdlc/stale-draft-reminders/verify/<run-id>/report.md` with all three gates green

### 8) Review code

Invoke:

```text
bob-review
```


Expected artifact:

- `.sdlc/stale-draft-reminders/review-code.md`

## Alternate Run (Single Entry Point)

You can run the full lifecycle via orchestrator:

```text
bob
```

Then provide:

```text
Start SDLC for "stale draft reminders".
```

## Expected Artifact Tree

```text
.sdlc/
  config.yaml
  stale-draft-reminders/
    progress.yaml
    feature-spec.md
    technical-design.md
    user-flows.md
    test-plan.md
    tasks.md
    review-code.md
```

## How Resume Works

If you stop after any phase, run `bob` (or the same skill) again. BoB uses `progress.yaml` to continue from the latest completed step.

## Common Operator Pattern

Use this sequence for controlled delivery:

1. run one phase
2. review artifact
3. approve or request regeneration/fixes
4. continue to next phase

This keeps SDLC outputs high quality and reduces downstream rework.

