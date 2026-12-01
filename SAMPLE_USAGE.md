# BoB Sample Walkthrough

This document demonstrates a complete BoB run from feature idea to reviewed code using realistic prompts and expected outputs.

## Scenario

Feature idea: add a "stale draft reminder" that notifies document owners when drafts have not been updated for 14 days.

## Prerequisites

- BoB installed (its folder reachable from `bob.module_path`)
- `.sdlc/config.yaml` exists
- You are in your project root

Every step below starts by asking for your **definition of done** for that phase (what has to be true for you to accept it) and ends by checking each item before you approve. Have it ready; the agent won't write it for you.

## Quick Run (Persona-Based)

### 1) Groom the feature

Invoke:

```text
bob-pm
```

Select: `GF`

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
bob-architect
```

Select: `DF`

Expected artifact:

- `.sdlc/stale-draft-reminders/technical-design.md`

What to review:

- data model updates
- API or job contracts
- observability (New Relic/Amplitude) coverage

Then grill the plan before moving on. In Claude Code with the `mattpocock-skills` plugin, type `/mattpocock-skills:grill-me` and point it at the spec and design; otherwise ask the architect to grill them. Answer each round until nothing is left open, and approve the resulting edits to `feature-spec.md` and `technical-design.md`. (The orchestrator does this step for you automatically.)

### 3) Map user flows

Invoke:

```text
bob-architect
```

Select: `UF`

Expected artifact:

- `.sdlc/stale-draft-reminders/user-flows.md`

What to review:

- main flow (owner receives reminder)
- alternative/error flows (email failure, snooze path)
- requirement traceability

### 4) Build test plan

Invoke:

```text
bob-pm
```

Select: `TP`

Expected artifact:

- `.sdlc/stale-draft-reminders/test-plan.md`

What to review:

- Given/When/Then quality
- priority levels (P0/P1/P2)
- IDs like `TC-001`, `TC-002` for traceability

### 5) Break down tasks

Invoke:

```text
bob-architect
```

Select: `TB`

Expected artifact:

- `.sdlc/stale-draft-reminders/tasks.md`

What to review:

- dependencies are correct
- each task is a thin end-to-end behaviour (the first one runs through every layer), small enough for one implement run
- test cases mapped to tasks

### 6) Implement, one task at a time

Invoke:

```text
bob-dev
```

Select: `IM`

The skill takes the first task whose blockers are done, proposes the seams it will test through, and waits for your OK. Then it builds the task one failing test at a time.

Expected output:

- tests and source files for that task in your project directories, with the full suite passing
- the task marked `done` in `.sdlc/stale-draft-reminders/tasks.md`, with its acceptance criteria ticked

Review and commit the slice, then select `IM` again (ideally in a fresh session) for the next task. Repeat until every task is done.

### 7) Verify the prototype

Invoke:

```text
bob-dev
```

Select: `VP`

The first time, BoB asks for the command that starts your app (for example `bin/dev`), a URL that answers when it's ready, and the base URL. It confirms the smoke-flow steps with you, then:

- pushes the branch (after asking) and waits for CI to go green;
- starts the app with your command and waits for the ready check;
- runs the smoke flow of the workflow you just built and saves a screenshot per step.

Expected artifact:

- `.sdlc/stale-draft-reminders/verify/<run-id>/report.md` with all three gates green

### 8) Review code

Invoke:

```text
bob-dev
```

Select: `RC`

Expected artifact:

- `.sdlc/stale-draft-reminders/review-code.md`

## Alternate Run (Single Entry Point)

You can run the full lifecycle via orchestrator:

```text
bob-orchestrate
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

If you stop after any phase, run the same persona/workflow again. BoB uses `progress.yaml` to continue from the latest completed step.

## Common Operator Pattern

Use this sequence for controlled delivery:

1. run one phase
2. review artifact
3. approve or request regeneration/fixes
4. continue to next phase

This keeps SDLC outputs high quality and reduces downstream rework.

