# Plan Grill

A relentless interview, run once planning is done, that checks the spec and design hold every detail the later phases need. Its target is `feature-spec.md` and `technical-design.md` (plus `prompt.md` when `ai_driven: true`). It runs in the main conversation, not a sandbox, because every answer comes from the user.

## How to run it

Use Matt Pocock's grilling skill when it's installed, so the interview follows its canonical form:

1. **Claude Code with the `mattpocock-skills` plugin**: call the Skill tool with `mattpocock-skills:grilling` (the primitive `/mattpocock-skills:grill-me` wraps; `grill-me` itself can only be typed by the user). Tell it the plan to grill is the spec and design at their paths.
2. **Plugin installed but the model can't invoke it**: ask the user to type `/mattpocock-skills:grill-me` and point it at the spec and design.
3. **Otherwise** (Cursor, or the plugin isn't installed): run the interview below yourself.

## The interview

Map the plan as a **design tree**: each decision branches into the decisions that depend on it. Seed it from what later phases will need and the artifacts leave open, vague or merely assumed:

- requirements without a checkable acceptance criterion, and numbers without units or targets (limits, latency, volumes);
- error, empty, permission-denied and partial-failure behaviour for every flow;
- data: ownership, retention, migration of existing records, what happens to in-flight data on rollout;
- rollout: feature flag, who sees it first, how to turn it off;
- contracts between stacks: request and response shapes, versioning, what the UI shows for each error;
- for AI-driven features: what the model may and may not do, what happens when it is wrong or unavailable.

Work the tree in **rounds**. The **frontier** is every open decision whose prerequisites are already settled. Ask the whole frontier in one round, numbered, each with your recommended answer, worded so "yes" accepts it:

```
Q1 — <title>: <question, with options where they help>
  Recommended: <answer>

Q2 — <title>: ...
```

Then wait. Each round of answers settles decisions and opens new ones; recompute the frontier and ask again. A question that depends on another question still open this round waits for a later round.

Facts are your job, decisions are the user's. When a question needs a fact from the codebase or the artifacts, look it up (or send a sub-agent) instead of asking. Put every decision to the user and wait for the answer.

The grill is done when the frontier is empty: every branch visited and nothing left silently assumed. Confirm with the user that you've reached a shared understanding before acting on it.

## After the grill

1. List every answer that changes or adds to an artifact, grouped by file (`feature-spec.md`, `technical-design.md`, `prompt.md`, `golden-data.{md,json}`).
2. Apply them through **Step B → [Y] in `bob-orchestrate/resources/end-of-phase.md`**: show each edit as a diff, get approval per file, and record it under `back_propagation.upstream_edits` with `source: plan-grill`.
3. Record the grill in `progress.yaml.plan_grill` (status, rounds, decisions count, edits applied) and, when conversation capture is enabled, append one `grill` entry to `conversation-design.md` per round with the questions and the user's answers verbatim.
