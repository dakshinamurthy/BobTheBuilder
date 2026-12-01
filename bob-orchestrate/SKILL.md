---
name: bob-orchestrate
description: Runs BoB's full feature pipeline, from grooming to verified, reviewed PRs, with a user-defined definition of done and an approval gate at every phase. Use when the user says "start SDLC", "plan feature", "run the pipeline", "resume the feature", or wants a feature taken through the whole lifecycle.
---

# BoB Orchestrator

Drives a feature through BoB's phases. Each phase runs in its own sandbox with only the inputs it needs; between phases, the orchestrator checks the user's definition of done, asks for approval, reviews upstream impact, and plans the next phase with the user. Phase skills can also be called on their own; this skill is what chains them and keeps `progress.yaml` as the auditable record of the run.

```mermaid
flowchart LR
    G[1 Groom] --> D[2 Design] --> GR{{Plan grill}} --> S[2b Security] --> UF[3 User flows] --> TP[4 Test plan]
    TP --> EP[4a Eval plan, AI only] --> TB[5 Tasks] --> IM[7 Implement per task] --> V[7v Verify] --> RC[8 Review]
    RC --> PP[8a PR plan] --> J[9 Jira sync] --> PC[9a PR create]
```

*Caption: the main path. Optional UI mocks (1a, 2a) sit after groom and design; every arrow passes a definition-of-done check and an approval gate.*

## Setup

1. **Project root**: the cwd when it has `.sdlc/config.yaml`; otherwise ask the user for project details and create the config from `resources/config-schema.md`.
2. **BoB path**: `bob.module_path` from config (older configs use `sda.module_path`; read it the same way and suggest renaming). Skills and templates resolve from there; everything else from the project root ([resources/paths.md](resources/paths.md)).
3. **Feature**: ask what to build (free text, a spec, or a ticket) and keep the user's words verbatim.
4. **Feature folder**: create `<artifact_dir>/<feature-slug>/` and `progress.yaml`. With conversation capture on (the default), create the per-phase logs and record the user's input in `conversation-groom.md` ([resources/conversation-capture.md](resources/conversation-capture.md)).
5. **Stacks**: normalise `stack:` into `progress.yaml.stacks` and tell the user what was found ([resources/stacks.md](resources/stacks.md)); stop on a validation error.
6. **UI mock sources**: record the wireframe and hi-fi sources (generate, html, figma, skip) from config defaults or by asking ([resources/ui-mock-sources.md](resources/ui-mock-sources.md)).
7. **Resume**: when `progress.yaml` exists, continue from the first phase not `completed`; migrate older runs per [resources/legacy.md](resources/legacy.md). A phase whose back-propagation review never finished gets it before anything else runs.

**Done when** the config, BoB path, feature folder, stacks and mock sources are recorded and the user knows which phase comes next.

## Phases

| # | Phase | Skill | Artifact |
|---|-------|-------|----------|
| 1 | Feature Grooming | `bob-groom` | `feature-spec.md` (+ `prompt.md` if `ai_driven: true`) |
| 1a | UI Mock (Wireframe) — **optional** | `bob-ui-mock` (fidelity: wireframe) **only when source = generate**; otherwise the orchestrator just ingests the user-supplied HTML / Figma URL / records skip | `ui-mock.html` (or user-provided source recorded in `progress.yaml.ui_mock`) |
| 2 | Technical Design | `bob-design` | `technical-design.md` (TL;DR, decision log, MVP scope; 15–20 min read) |
| 2a | UI Mock (High-Fidelity) — **optional** | `bob-ui-mock` (fidelity: high-fidelity) **only when source = generate**; otherwise same ingestion path as 1a | `ui-mock.html` (overwrite) or user-supplied reference recorded in `progress.yaml.ui_mock` |
| 2b | Security Review | `bob-security-review` | `security-review.md` |
| 3 | User Flows | `bob-user-flows` | `user-flows.md` |
| 4 | Test Plan | `bob-test-plan` | `test-plan.md` (+ Zephyr test cases in Jira if enabled) |
| 4a | Eval Plan — **only when `ai_driven: true`** | `bob-eval` (plan mode) | `evals/eval-plan.md`, `evals/rubric.json`, `evals/judge-prompt.md`; `split` and `rubric_criteria` set on every golden case |
| 5 | Task Breakdown | `bob-task-breakdown` | `tasks.md` (vertical-slice tasks with blocking edges) |
| 7 | Implement — **one sandbox per task** | `bob-implement` (runs the `bob-tdd` loop) | tests + source files in project dirs, task statuses in `tasks.md` |
| 7v | Verify Prototype — **closes every Phase 7 run** | `bob-verify` | `verify/<run-id>/report.md`: CI green, app up with the user's launch command, smoke flow passing |
| 8 | Review Code | `bob-code-review` | `review-code.md` |
| 8a | PR Plan — **optional** | `bob-pr-plan` | `pr-plan.md` (byte-sized PR slices) |
| 9 | Jira Sync | orchestrator-driven | `jira-sync.md` (references `pr-plan.md` when present) |
| 9a | PR Create — **optional, final delivery step** | `bob-pr-create` (orchestrator-driven, calls GitHub MCP) | `pr-sync.md` (registry of opened PRs) |

## Models

| Model | Config key | Phases |
|-------|-----------|--------|
| Thinking | `models.thinking` | 1–5, 4a, 8a |
| Generation | `models.generation` (falls back to thinking) | 1a, 2a, 7 |
| Review | `models.review` (ask the user if unset) | 2b, 8, and the LLM judge in every eval run; never the model that generated the work |
| None | — | 9 and 9a run as orchestrator steps, without a sandbox |

## Phase Execution Loop

For each phase in order:

1. **Announce** the phase, its model and its output (log `phase_start`).
2. **Definition of done (blocking)**: the phase doesn't launch until `progress.yaml.phases.<phase>.definition_of_done` holds the user's DoD or their explicit waiver (`templates/definition-of-done.md` §1). It's normally set in the previous phase's plan-mode hand-off; set it here for Phase 1 and on resume. Never draft items. **Done when** the DoD is recorded.
3. **Pre-flight**: run the phase's orchestrator-only checks in [resources/preflight.md](resources/preflight.md) (mock-source branching, branch determination before design, branch creation before Phase 7, skipping 4a for non-AI features, PR gates). **Done when** every check for this phase passed, or the phase is marked skipped.
4. **Launch** the phase skill in its own sandbox with exactly the inputs in [resources/context.md](resources/context.md), packaged per [resources/sandboxes.md](resources/sandboxes.md) (skill text, config, artifacts, knowledge base, the user's DoD, the conversation directive). Phase 7 runs one sandbox per task (below); 9 and 9a run in the main context.
5. **Collect and record**: read the output, estimate cost ([resources/progress-and-costs.md](resources/progress-and-costs.md)).
6. **Present**: summarise what was produced, opening with the artifact's TL;DR (for design: TL;DR, MVP Scope, Decision Log, open questions).
7. **Check the DoD**: report every item as met with evidence, not met, or for the user to check (`templates/definition-of-done.md` §3); settle the open ones with the user; log `dod_check`.
8. **Approve**: offer Approve / Request Changes / Skip / Stop. Approve is available only when every DoD item is met, confirmed or waived. Log `approval` (and `change_request` with the user's words).
9. **End-of-phase protocol**: persist the outcome, run the back-propagation review, then the plan-mode hand-off for the next phase, which also collects its DoD ([resources/end-of-phase.md](resources/end-of-phase.md)). Review phases 2b and 8 follow [resources/review-phases.md](resources/review-phases.md).

**Done when** the phase is `completed` or `skipped` in `progress.yaml` with its DoD result, approval and back-propagation decision recorded, and the next phase's plan is confirmed.

## Plan Grill — End of Planning

Planning ends with Phase 2 (Technical Design). Once the design is approved and Step A has persisted it, and before Step B, the orchestrator runs a **plan grill**: a relentless interview that makes sure `feature-spec.md` and `technical-design.md` hold every detail the later phases need. It follows `templates/plan-grill.md`, which calls Matt Pocock's grilling skill (`mattpocock-skills:grilling`, the skill behind `/mattpocock-skills:grill-me`) when it's installed and runs the same interview inline when it isn't.

1. Run the grill in the main conversation, not a sandbox; every answer comes from the user. When capture is enabled, append one `grill` entry per round to `conversation-design.md`.
2. When the user confirms shared understanding, turn the answers that change an artifact into Step B `[Y]` edits (diff, per-file approval, `source: plan-grill`).
3. Record `progress.yaml.plan_grill`: `status` (`completed` / `skipped`), `rounds`, `decisions`, `edits_applied`, `completed_at`.
4. The user may skip the grill only by saying so; record `status: skipped` with their reason. When `.sdlc/config.yaml` has `plan_grill.enabled: false`, ask once whether to grill this feature anyway instead of starting it. Phase 2a / 2b do not start until the grill is `completed` or `skipped`.

## Phase 7 — Implement, One Task per Sandbox

Phase 7 builds `tasks.md` one vertical slice at a time. Each task gets its own sandbox, so it starts with a fresh context holding only what that task needs (see **Context Accumulation** → Phase 7).

1. **Pick the next task.** The **frontier** is every task with status `pending` whose "Blocked by" tasks are all `done`. Take the lowest-numbered one, or let the user pick another on the frontier. Record it as `phases.implement.current_task`.
2. **Launch** a sandbox running `bob-implement/SKILL.md` for that task ID with `models.generation`. The skill agrees seams with the user, runs the `bob-tdd` loop, runs the full checks, and updates the task's status in `tasks.md`.
3. **Per-task gate.** The Phase 7 definition of done is set once, before the first task, and applies to every task. Show the task report (seams, tests, files, check results, acceptance criteria, open TODOs) with each DoD item checked for this task, and ask: **Approve** / **Request changes** / **Stop**. On Approve, record `phases.implement.tasks.<T-NNN>: { status: done, tokens: {...} }` and suggest the user commit the slice. On Request changes, re-run the same task's sandbox with the feedback. Log each decision to `conversation-implement.md` as an `approval` entry naming the task.
3a. **Eval gates (`ai_driven: true` only).** After the task that builds the eval harness reports its baseline run, run `bob-eval` in **calibrate** mode: humans score the first sample blind, and judge–human agreement is checked before the judge's scores are trusted. For every later AI task, the gate shows its eval results against `evals/eval-plan.md` thresholds and the baseline, plus any `prompt.md` change for the user to approve. Re-calibrate on the sample the eval plan sets.
4. **Repeat** from step 1 until no task is left. For AI features, run `bob-eval` once on the **holdout** split and calibrate on its sample; the eval report's release gate must pass, or the user must explicitly accept the gap (recorded in `progress.yaml.evals.release_decision`). Then run **Verify Prototype** (`bob-verify`): CI green on the pushed commit, the app up with the user's launch command, and the smoke flow passing against it. When `verify.per_task: true`, also run it after each approved task. Phase 7 completes only on a run where all three gates are green, unless the user explicitly accepts a red gate (recorded with their reason in `progress.yaml.verify`). A red gate re-opens the task that owns the failure. Then mark Phase 7 `completed` and run the **End-of-Phase Protocol** once for the whole phase. Back-propagation (Step B) also covers `tasks.md`: if a task turned out mis-sliced or mis-blocked, propose the edit there.

If a task is reported `incomplete` (unmet criteria or failing checks after its fix rounds), keep it `in_progress`, show the user the failures, and let them choose: re-run it with guidance, edit the task or design upstream (Step B), or stop. Tasks it blocks stay off the frontier until it is `done`.

## Where the Details Live

| Read | When |
|------|------|
| [resources/preflight.md](resources/preflight.md) | Before launching each phase |
| [resources/context.md](resources/context.md) | Deciding what a phase's sandbox receives |
| [resources/sandboxes.md](resources/sandboxes.md) | Packaging a sandbox prompt |
| [resources/end-of-phase.md](resources/end-of-phase.md) | After every approval: persist, back-propagation, stale phases, plan-mode hand-off, resume rules |
| [resources/review-phases.md](resources/review-phases.md) | Running Phase 2b or 8 |
| [resources/source-control.md](resources/source-control.md) | Before Phase 2 (decide branch and repos) and before Phase 7 (create branches) |
| [resources/stacks.md](resources/stacks.md) | Setup, and whenever a phase needs the in-scope stacks |
| [resources/ui-mock-sources.md](resources/ui-mock-sources.md) | Setup, and before Phases 1a and 2a |
| [resources/jira.md](resources/jira.md) | After Phase 5 (offer the EPIC), before Phase 9, and when Zephyr or `pr:` is configured |
| [resources/knowledge-base.md](resources/knowledge-base.md) | Before each sandbox, when a knowledge base is configured |
| [resources/conversation-capture.md](resources/conversation-capture.md) | Setup, and whenever logging an exchange |
| [resources/progress-and-costs.md](resources/progress-and-costs.md) | Writing `progress.yaml` or cost estimates |
| [resources/paths.md](resources/paths.md) | Resolving where a file lives |
| [resources/legacy.md](resources/legacy.md) | Resuming a run from an older BoB version |
| [resources/config-schema.md](resources/config-schema.md) | Creating or validating `.sdlc/config.yaml` |

## Completion

**SDLC is NOT complete until Jira Sync (Phase 9) has run.** If the user attempts to end the pipeline without syncing, remind them:

> *"The SDLC pipeline is functionally complete, but deliverables have not been synced to Jira. To mark this feature as SDLC-complete, please provide a Jira EPIC key so tasks and test cases can be linked. You can also say 'skip Jira sync' if this was exploratory work."*

If the user explicitly skips Jira sync, mark `jira-sync.status: skipped` in `progress.yaml` and proceed.

**Phase 9a (PR Create) is the final delivery step but is OPTIONAL.** If the user skips Phase 8a (PR Plan), Phase 9a auto-skips as well. If the user runs Phase 8a and then skips 9a, the pipeline still reports complete — the user can re-enter Phase 9a later from `progress.yaml` once they're ready to open PRs. The summary below reflects whichever PR-related phases ran.

After all phases complete (including Jira Sync or explicit skip), present a summary showing:
1. Status of each phase and the artifact directory
2. **Jira Sync status**: EPIC key, number of tasks created, number of Zephyr test cases created, or "Skipped"
3. **PR status** (when Phase 8a / 9a ran): number of PRs planned, opened, skipped, and failed; link to `pr-sync.md`
4. **Token cost summary table** (see `resources/progress-and-costs.md`) with per-phase and total costs
5. Total elapsed time from pipeline start to completion
