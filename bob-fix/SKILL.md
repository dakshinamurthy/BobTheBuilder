---
name: bob-fix
description: Fixes one reported bug test-first - reproduce, write a failing test, make the smallest fix, re-run the checks, close the issue with evidence. Use when the user reports a bug, points at a GitHub issue or docs/issues entry, or a CI check fails on a built feature.
---

# Bug Fix

A short loop for one bug in code BoB already built. It reads the feature's pinned artifacts but opens no new feature and re-runs no phase. A bug that needs a requirement or design change is not a fix: stop and send it to `bob-spec` with the work type "bug fix".

## Inputs

- The bug report: a GitHub issue (`gh issue view <n>`), a `docs/issues/NNNN-*.md` entry, a failing CI log, or the user's words recorded verbatim.
- The feature's `feature-spec.md`, `technical-design.md` and `test-plan.md` at their pinned versions (`progress.yaml.artifact_versions`), read only. They decide what *correct* means.
- `docs/architecture.md`, accepted ADRs, `templates/readable-code.md` in BoB.
- `.sdlc/config.yaml`: stacks, test commands, `autonomy.mode`.

## Steps

### Step 1: Pin down the bug

State it as **expected** (cite the spec, design or test-plan line) versus **actual** (the observed output, log line or screenshot). If no artifact says what's expected, ask the user; don't guess.

**Done when** expected and actual are each one sentence, expected has a citation or the user's answer, and the fix has an id (`gh-<n>`, `issue-NNNN`, or `fix-<date>-<slug>`).

### Step 2: Reproduce

Run the smallest command that shows the bug: one test, one script, one request. When it only shows on another machine (CI, another browser), name the difference that matters (OS, fonts, timing, data) and reproduce that condition locally when you can.

**Done when** a recorded command shows the actual behaviour, or you have named why it can't be reproduced here and the user agreed to go on from the evidence.

### Step 3: Find the cause

Trace from the failing command to the line responsible. Decide where the fault is: **code**, **test** (the test asserts the wrong thing), **environment**, or **artifact** (the spec or design is wrong). An artifact fault stops here and goes back to the user as an upstream edit; no mode delegates it.

**Done when** the cause is one sentence naming the file and line, and its kind.

### Step 4: Red

Write or tighten a test that fails *because of this bug*, at the lowest level that shows it, and run it. For a test fault, the red is the corrected test failing on a deliberately broken copy of the code, then passing on the real code. Never weaken an assertion to get green: a fix may narrow *where* a test looks, but it must still fail when the behaviour it guards breaks.

**Done when** the new or changed test fails for the stated reason (its failure message names the bug), and the run is recorded.

### Step 5: Green, smallest fix

Change the least code that makes the red test pass, within the module that owns the cause (`docs/architecture.md`). Keep to the readable-code limits; if the fix needs a new module, dependency or ADR change, stop and ask.

**Done when** the red test passes and the diff touches only the cause and its test (plus a doc line if behaviour a user reads changed).

### Step 6: Re-run the checks

Run every check the project's CI runs: lint, type check, unit tests, audit, and the end-to-end suites. Re-run a flaky test three times before calling it fixed.

**Done when** every check is green, with each command's result line recorded.

### Step 7: Record, commit and close

1. Write `<artifact_dir>/<feature-slug>/fixes/<id>.md`: expected, actual, cause, the red and green runs, checks, and the commit.
2. Add `progress.yaml.fixes.<id>: {status: fixed, cause_kind, commit, checks, at}`. If the fix changed what a test-plan case checks, update that case's line.
3. Commit the test and fix together, referencing the issue (`fixes #<n>`).
4. **Leaving the machine** (push, comment, close the issue) needs the user's go-ahead in every mode. On a yes: push, wait for CI on the pushed commit, then close the issue with a comment giving the commit, the CI run link and its test counts. A keyword like `fixes #n` only closes an issue on merge to the default branch; close it explicitly when the fix lands on a feature branch.

**Done when** the fix note and `progress.yaml` entry exist, the commit is made, and the issue is closed with CI evidence or the user chose not to push yet.

## Autonomy

In moderate or aggressive mode the agent may answer Steps 4–6 itself when every check is green and the cause is code or test. An artifact fault, a weakened assertion, a red check, or anything leaving the machine always goes to the user (`bob/resources/autonomy.md` §4).

## Several bugs

One issue may list several small items (a review's minor findings, say). Run Steps 1–6 per item, then one commit and one close for the issue, listing each item with its evidence.
