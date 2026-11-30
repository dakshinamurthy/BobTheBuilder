# BMAD SDA Sample Usage Walkthrough

This document demonstrates a complete BMAD SDA run from feature idea to reviewed code using realistic prompts and expected outputs.

## Scenario

Feature idea: add a "stale draft reminder" that notifies document owners when drafts have not been updated for 14 days.

## Prerequisites

- `bmad-sdlc-module` installed
- `.sdlc/config.yaml` exists
- You are in your project root

## Quick Run (Persona-Based)

### 1) Groom the feature

Invoke:

```text
bmad-sda-pm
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
bmad-sda-architect
```

Select: `DF`

Expected artifact:

- `.sdlc/stale-draft-reminders/technical-design.md`

What to review:

- data model updates
- API or job contracts
- observability (New Relic/Amplitude) coverage

### 3) Map user flows

Invoke:

```text
bmad-sda-architect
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
bmad-sda-pm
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
bmad-sda-architect
```

Select: `TB`

Expected artifact:

- `.sdlc/stale-draft-reminders/tasks.md`

What to review:

- dependencies are correct
- tasks are small and implementation-ready
- test cases mapped to tasks

### 6) Generate failing tests (red phase)

Invoke:

```text
bmad-sda-dev
```

Select: `TD`

Expected output:

- new or updated test files in your project test directories
- tests are intentionally failing initially

### 7) Review generated tests

Invoke:

```text
bmad-sda-dev
```

Select: `RT`

Expected artifact:

- `.sdlc/stale-draft-reminders/review-tdd.md`

### 8) Implement (green phase)

Invoke:

```text
bmad-sda-dev
```

Select: `IM`

Expected output:

- source files created/updated in project source directories, with all new tests passing and each task's acceptance criteria met

### 9) Review code

Invoke:

```text
bmad-sda-dev
```

Select: `RC`

Expected artifact:

- `.sdlc/stale-draft-reminders/review-code.md`

## Alternate Run (Single Entry Point)

You can run the full lifecycle via orchestrator:

```text
bmad-sda-orchestrate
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
    review-tdd.md
    review-code.md
```

## How Resume Works

If you stop after any phase, run the same persona/workflow again. SDA uses `progress.yaml` to continue from the latest completed step.

## Common Operator Pattern

Use this sequence for controlled delivery:

1. run one phase
2. review artifact
3. approve or request regeneration/fixes
4. continue to next phase

This keeps SDLC outputs high quality and reduces downstream rework.

