---
name: bob-orchestrate
description: Runs BoB's full feature pipeline, from grooming to verified, reviewed PRs, with a user-defined definition of done and an approval gate at every phase. Use when the user says "start SDLC", "plan feature", "run the pipeline", "resume the feature", or wants a feature taken through the whole lifecycle.
---

# BoB Orchestrator

Drives a feature through BoB's phases. Each phase runs in its own sandbox with only the inputs it needs; between phases, the orchestrator checks the user's definition of done, asks for approval, reviews upstream impact, and plans the next phase with the user. Phase skills can also be called on their own; this skill is what chains them and keeps `progress.yaml` as the auditable record of the run.

```mermaid
flowchart LR
    G[1 Groom] --> D[2 Design, with grill] --> S[2b Security] --> UF[3 User flows] --> TP[4 Test plan]
    TP --> EP[4a Eval plan, AI only] --> TB[5 Tasks] --> IM[7 Implement per task] --> V[7v Verify] --> RC[8 Review]
    RC --> PP[8a PR plan] --> J[9 Issue sync, optional] --> PC[9a PR create]
```

*Caption: the main path; every arrow passes a definition-of-done check and an approval gate.*

## Setup

1. **Project root**: the cwd when it has `.sdlc/config.yaml`; otherwise ask the user for project details and create the config from `resources/config-schema.md`.
2. **BoB path**: `bob.module_path` from config (older configs use `sda.module_path`; read it the same way and suggest renaming). Skills and templates resolve from there; everything else from the project root ([resources/paths.md](resources/paths.md)).
3. **Feature**: ask what to build (free text, a spec, or a ticket) and keep the user's words verbatim.
4. **Feature folder**: create `<artifact_dir>/<feature-slug>/` and `progress.yaml`. With conversation capture on (the default), create the per-phase logs and record the user's input in `conversation-groom.md` ([resources/conversation-capture.md](resources/conversation-capture.md)).
5. **Stacks**: normalise `stack:` into `progress.yaml.stacks` and tell the user what was found ([resources/stacks.md](resources/stacks.md)); stop on a validation error.
6. **Resume**: when `progress.yaml` exists, continue from the first phase not `completed`; migrate older runs per [resources/legacy.md](resources/legacy.md). A phase whose back-propagation review never finished gets it before anything else runs.

**Done when** the config, BoB path, feature folder and stacks are recorded and the user knows which phase comes next.

## Phases

| # | Phase | Skill | Artifact |
|---|-------|-------|----------|
| 1 | Feature Grooming | `bob-groom` | `feature-spec.md` (+ `prompt.md` if `ai_driven: true`) |
| 2 | Technical Design | `bob-design` | `technical-design.md` (TL;DR, decision log, MVP scope; 15–20 min read) |
| 2b | Security Review | `bob-security-review` | `security-review.md` |
| 3 | User Flows | `bob-user-flows` | `user-flows.md` |
| 4 | Test Plan | `bob-test-plan` | `test-plan.md` (Playwright-ready E2E cases) |
| 4a | Eval Plan — **only when `ai_driven: true`** | `bob-eval` (plan mode) | `evals/eval-plan.md`, `evals/rubric.json`, `evals/judge-prompt.md`; `split` and `rubric_criteria` set on every golden case |
| 5 | Task Breakdown | `bob-task-breakdown` | `tasks.md` (vertical-slice tasks with blocking edges) |
| 7 | Implement — **one sandbox per task** | `bob-implement` (runs the `bob-tdd` loop) | tests + source files in project dirs, task statuses in `tasks.md` |
| 7v | Verify Prototype — **closes every Phase 7 run** | `bob-verify` | `verify/<run-id>/report.md`: CI green, app up with the user's launch command, smoke flow passing |
| 8 | Review Code | `bob-code-review` | `review-code.md` |
| 8a | PR Plan — **optional** | `bob-pr-plan` | `pr-plan.md` (byte-sized PR slices) |
| 9 | GitHub Issue Sync — **optional** | orchestrator-driven | `issue-sync.md`: a feature issue plus one issue per task |
| 9a | PR Create — **optional, final delivery step** | `bob-pr-create` (orchestrator-driven, calls GitHub MCP) | `pr-sync.md` (registry of opened PRs) |

## Models

| Model | Config key | Phases |
|-------|-----------|--------|
| Thinking | `models.thinking` | 1–5, 4a, 8a |
| Generation | `models.generation` (falls back to thinking) | 7 |
| Review | `models.review` (ask the user if unset) | 2b, 8, and the LLM judge in every eval run; never the model that generated the work |
| None | — | 9 and 9a run as orchestrator steps, without a sandbox |

## Phase Execution Loop

For each phase in order:

1. **Announce** the phase, its model and its output (log `phase_start`).
2. **Definition of done (blocking)**: the phase doesn't launch until `progress.yaml.phases.<phase>.definition_of_done` holds the user's DoD or their explicit waiver (`templates/definition-of-done.md` §1). It's normally set in the previous phase's plan-mode hand-off; set it here for Phase 1 and on resume. Never draft items. **Done when** the DoD is recorded.
3. **Pre-flight**: run the phase's orchestrator-only checks in [resources/preflight.md](resources/preflight.md) (branch determination before design, branch creation before Phase 7, skipping 4a for non-AI features, PR gates). **Done when** every check for this phase passed, or the phase is marked skipped.
4. **Launch** the phase skill in its own sandbox with exactly the inputs in [resources/context.md](resources/context.md), packaged per [resources/sandboxes.md](resources/sandboxes.md) (skill text, config, artifacts, knowledge base, the user's DoD, the conversation directive). Phase 7 runs one sandbox per task (below). Phase 2 (design) runs in the main conversation, because its grill (`bob-grill`) needs the user turn by turn; 9 and 9a also run in the main context.
5. **Collect and record**: read the output, estimate cost ([resources/progress-and-costs.md](resources/progress-and-costs.md)).
6. **Present**: summarise what was produced, opening with the artifact's TL;DR (for design: TL;DR, MVP Scope, Decision Log, open questions).
7. **Check the DoD**: report every item as met with evidence, not met, or for the user to check (`templates/definition-of-done.md` §3); settle the open ones with the user; log `dod_check`.
8. **Approve**: offer Approve / Request Changes / Skip / Stop. Approve is available only when every DoD item is met, confirmed or waived. Log `approval` (and `change_request` with the user's words).
9. **End-of-phase protocol**: persist the outcome, run the back-propagation review, then the plan-mode hand-off for the next phase, which also collects its DoD ([resources/end-of-phase.md](resources/end-of-phase.md)). Review phases 2b and 8 follow [resources/review-phases.md](resources/review-phases.md).

**Done when** the phase is `completed` or `skipped` in `progress.yaml` with its DoD result, approval and back-propagation decision recorded, and the next phase's plan is confirmed.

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
| [resources/github-issues.md](resources/github-issues.md) | After Phase 5 (offer to publish tasks), before Phase 9, and when PRs should close issues |
| [resources/knowledge-base.md](resources/knowledge-base.md) | Before each sandbox, when a knowledge base is configured |
| [resources/conversation-capture.md](resources/conversation-capture.md) | Setup, and whenever logging an exchange |
| [resources/progress-and-costs.md](resources/progress-and-costs.md) | Writing `progress.yaml` or cost estimates |
| [resources/paths.md](resources/paths.md) | Resolving where a file lives |
| [resources/legacy.md](resources/legacy.md) | Resuming a run from an older BoB version |
| [resources/config-schema.md](resources/config-schema.md) | Creating or validating `.sdlc/config.yaml` |

## Completion

The pipeline is complete when Phase 8 (Review Code) is approved and every phase after it has run or been skipped. The delivery phases are optional: 8a (PR Plan), 9 (GitHub Issue Sync) and 9a (PR Create, which auto-skips when 8a was skipped). The user can run any of them later from `progress.yaml`.

Close with a summary:
1. The status of each phase and the artifact folder
2. Verification: CI, launch and smoke-flow results from the latest `verify/` run
3. Issue sync (when it ran): the feature issue and the number of task issues
4. PRs (when 8a / 9a ran): planned, opened, skipped and failed, with a link to `pr-sync.md`
5. Token cost per phase and in total (`resources/progress-and-costs.md`)
6. Elapsed time from start to finish
