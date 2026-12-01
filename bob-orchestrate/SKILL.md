---
name: bob-orchestrate
description: Orchestrates the full SDLC automation pipeline for feature development. Use when the user says "start SDLC", "plan feature", "automate feature development", "run SDLC pipeline", or wants to go through the full feature development lifecycle from grooming to implementation.
---

# SDLC Orchestrator

Drives a multi-phase feature development pipeline with human review gates between each phase. Includes UI mock generation at two fidelity levels for visual validation, and an independent **Security Review (Phase 2b)** that covers traditional application-security risks and AI / LLM-specific risks (direct + indirect prompt injection, insecure output handling, hallucinated dependencies / slopsquatting, excessive agency).

## Setup

1. **Resolve the project root.** If `.sdlc/config.yaml` exists in the current working directory, use the cwd as the project root. Otherwise, ask the user for project details and create `.sdlc/config.yaml` using the schema in `resources/config-schema.md`.
2. Read `.sdlc/config.yaml` from the resolved project root.
3. **Resolve BoB path**: Read `bob.module_path` from config (configs written before the rename use `sda.module_path`; read it the same way and suggest renaming the key). If set, all skill directories (`bob-*`) and templates are resolved relative to that path. If not set, look in the current working directory. Verify the path exists and contains the expected skill directories.
4. Determine the feature: ask the user what they want to build. Accept free text, a spec document, or a Jira ticket description. **Preserve the user's verbatim input** — once the feature directory exists (step 5), the orchestrator MUST log this input as a `user_input` entry in `conversation-groom.md` (see **Conversation Capture** below).
5. Create `{artifact_dir}/{feature-slug}/` and initialize `progress.yaml`.

   If `conversation_capture.enabled` is `true` in `.sdlc/config.yaml` (the default), ALSO initialize a per-phase conversation file for every phase listed in **Phases**:

   ```
   {artifact_dir}/{feature-slug}/conversation-groom.md
   {artifact_dir}/{feature-slug}/conversation-ui-mock-wireframe.md
   {artifact_dir}/{feature-slug}/conversation-design.md
   {artifact_dir}/{feature-slug}/conversation-ui-mock-hifi.md
   {artifact_dir}/{feature-slug}/conversation-security-review.md
   {artifact_dir}/{feature-slug}/conversation-user-flows.md
   {artifact_dir}/{feature-slug}/conversation-test-plan.md
   {artifact_dir}/{feature-slug}/conversation-eval-plan.md        # only when ai_driven: true
   {artifact_dir}/{feature-slug}/conversation-task-breakdown.md
   {artifact_dir}/{feature-slug}/conversation-implement.md
   {artifact_dir}/{feature-slug}/conversation-review-code.md
   {artifact_dir}/{feature-slug}/conversation-pr-plan.md
   {artifact_dir}/{feature-slug}/conversation-jira-sync.md
   {artifact_dir}/{feature-slug}/conversation-pr-create.md
   ```

   Each is initialized from `{bob.module_path}/templates/conversation.md` with the placeholders substituted. Then append the verbatim user input from step 4 to `conversation-groom.md` as a `user_input` entry (per the **Conversation Capture Protocol**).
6. **Normalize the stack list.** Run the procedure in `resources/stacks.md` → Normalization to convert `stack:` (single-stack shorthand or multi-stack arrays) into the canonical `progress.yaml.stacks` shape. Tell the user what was detected (count of backends/frontends + their names). Abort Setup on any validation error described in that section.
7. **Choose UI mock sources.** Run the procedure in `resources/ui-mock-sources.md` → Setup-time selection to capture `progress.yaml.ui_mock.wireframe_source` and `progress.yaml.ui_mock.hifi_source` (and any associated `html_path` / `figma_url`). If `ui_mock.default_*_source` is set in `.sdlc/config.yaml`, use it without prompting; otherwise ask the user.
8. If `progress.yaml` already exists, resume from the first non-completed phase. **Legacy phases:** Phases 6 (`tdd`) and 6a (`review-tdd`) were merged into Phase 7, which now builds each task test-first. If `progress.yaml` has `phases.tdd` or `phases.review-tdd` entries, leave their files in place, set their status to `merged`, and treat Phase 7 as not started unless it is already `completed`; tell the user the existing test files will be picked up task by task. Phase 7 was also previously called `scaffold`. If `progress.yaml` has a `phases.scaffold` entry, rename it to `phases.implement` (keeping its status and back-propagation fields) and rename `conversation-scaffold.md` to `conversation-implement.md` if it exists, then tell the user you did so. Likewise, read a `knowledge_base.phase_mapping.scaffold` key in `.sdlc/config.yaml` as `implement`.
### Path Resolution

BoB can live anywhere — inside the project, in a sibling directory, or in a shared tools location. The `bob.module_path` config key tells the orchestrator where to find it.

**How paths are resolved:**

| What | Resolution |
|------|-----------|
| Skill files (`bob-*/SKILL.md`) | `{bob.module_path}/bob-{phase}/SKILL.md` |
| Templates (`templates/*.md`) | `{bob.module_path}/templates/*.md` |
| Config schema reference | `{bob.module_path}/bob-orchestrate/resources/config-schema.md` |
| Knowledge base files | Resolved relative to the **target project root** (not BoB) |
| Artifacts and progress | Resolved relative to the **target project root** (at `artifact_dir`) |
| Test and source files | Resolved relative to the **target project root** at the `test_dir` / `source_dirs` of every normalized stack (see `resources/stacks.md`). For the single-stack shorthand this is `stack.backend.*` / `stack.frontend.*`; for the multi-stack form it is each entry under `stack.backends[]` / `stack.frontends[]`. |

**Example setups:**

```
# BoB as a sibling project (most common for development)
~/code/bob/                      ← bob.module_path points here
~/code/my-project/               ← target project, has .sdlc/config.yaml

# BoB installed locally in the project
~/code/my-project/bob/           ← bob.module_path: ./bob
~/code/my-project/               ← target project

# BoB in a shared tools directory
/opt/tools/bob/                  ← bob.module_path points here
~/code/my-project/               ← target project
```

## Stacks

At Setup, and whenever a phase needs the in-scope stacks, follow [resources/stacks.md](resources/stacks.md): normalising `stack:` into `progress.yaml.stacks`, mapping stacks to repos, and filtering by `stacks_in_scope` (set by Phase 2).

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

## Three-Model Architecture

Each phase uses a specific model based on the type of work:

| Model | Config Key | Used By | Purpose |
|-------|-----------|---------|---------|
| **Thinking** | `models.thinking` | Phases 1-5, 4a, 8a (groom, design, user-flows, test-plan, eval plan, task-breakdown, PR plan) | Analysis, planning, reasoning about requirements and architecture |
| **Generation** | `models.generation` | Phases 1a, 2a, 7 (UI mocks, implement) | Producing code, HTML mocks, and documentation artifacts |
| **Review** | `models.review` | Phases 2b, 8 (security-review, review-code), and the **LLM judge** in every eval run | Independent security review, code review, meta-review, and judging AI outputs (never the generation model) |
| **None (orchestrator-driven)** | — | Phases 9 (Jira Sync), 9a (PR Create) | Mechanical, deterministic API/MCP calls that the orchestrator runs itself — no sandboxed LLM step |

If `models.generation` is not set, fall back to `models.thinking`. If `models.review` is not set, ask the user before starting a review phase. Phase 8a uses `models.thinking` because the split is an analytical task. Phases 9 and 9a do not consume a sandbox.

## Sandbox Isolation (One Phase Per Context)

**CRITICAL: Each phase MUST run in its own isolated sandbox.** This prevents instruction pollution — where accumulated skill instructions from prior phases degrade the quality of later phases.

### How to Isolate

For each phase, use the **Task tool** to launch a dedicated subagent:

```
Task(
  subagent_type: "generalPurpose",
  model: <model for this phase from config>,
  prompt: <see below>,
  description: "SDLC Phase N: <phase name>"
)
```

### What to Pass to Each Sandbox

The subagent has NO prior context. The orchestrator MUST provide everything it needs in the prompt:

1. **The skill instructions**: Read the phase's `SKILL.md` and include its full content in the prompt
2. **The config**: Include the full `.sdlc/config.yaml` content
3. **Prior artifacts**: Include the full content of all completed artifacts this phase needs (see Context Accumulation below)
4. **Knowledge base context**: Include the relevant KB files for this phase (see `resources/knowledge-base.md`)
5. **The task**: A clear instruction like "Follow the skill instructions below to produce [artifact]. Write the output to [path]. Use the knowledge base context provided to ground your work in established patterns and conventions."
6. **The user's definition of done** for this phase, from `progress.yaml.phases.<phase>.definition_of_done`, with the instruction to work toward it and report every item per `{bob.module_path}/templates/definition-of-done.md` §3. The sandbox must not add or reword items.
7. **Conversation-capture directive** *(when `conversation_capture.enabled: true`)*: Append the subagent-side directive verbatim from the **Conversation Capture** section above, with `<absolute-path-to-conversation-<phase>.md>` substituted with the resolved path for this phase's conversation file. This tells the subagent where and how to append `subagent_question` / `user_answer` / `subagent_summary` entries while it runs.

### Orchestrator Responsibilities Between Phases

The orchestrator (running in the main context) handles:
- Reading the subagent's output when it completes
- Presenting the artifact summary to the user
- Collecting approval (Approve / Request Changes / Skip / Stop)
- Updating `progress.yaml`
- Tracking token costs
- Deciding which model and artifacts to pass to the next sandbox

The orchestrator does NOT execute skill instructions itself — it delegates everything to sandboxed subagents.

## Conversation Capture

When `conversation_capture.enabled: true` (the default), every user-facing exchange is logged per phase in `conversation-<phase>.md`. Read [resources/conversation-capture.md](resources/conversation-capture.md) at Setup: it covers the files, the writer split, the directive injected into every sandbox, and disabled mode. The entry format and event types are in `templates/conversation-protocol.md`.

## Phase Execution Loop

For each phase (in order):

1. **Announce**: Tell the user which phase is starting, which model it will use, and what it will produce. **When conversation capture is enabled**, also append a `phase_start` entry to this phase's `conversation-<phase>.md` summarizing the announcement (phase name + number, model, skill, inputs the sandbox will receive).
1a. **Definition of done (user-defined, blocking)**: the phase MUST NOT launch until `progress.yaml.phases.<phase>.definition_of_done` holds a DoD the user confirmed (or explicitly waived) per `{bob.module_path}/templates/definition-of-done.md` §1. It is normally set at the previous phase's Plan-Mode Hand-Off (Step C); for Phase 1 and on resume, set it here. Never draft DoD items for the user.
2. **Resolve model**: Look up the model for this phase from config (thinking / generation / review).
3. **Gather context**: Read all prior artifacts this phase needs (see Context Accumulation).
4. **Read the skill**: Load `{bob.module_path}/bob-{phase}/SKILL.md`. If the skill references templates, resolve those through `bob.module_path` as well.
4a. **Phase-specific pre-flight (orchestrator-driven, not delegated):**
    - **If next phase is `ui-mock-wireframe` (Phase 1a)**:
      1. Re-confirm the wireframe source per `resources/ui-mock-sources.md` → "Re-confirmation after Phase 1 (Groom)".
      2. Branch on `progress.yaml.ui_mock.wireframe_source`:
         - `generate` → proceed to Step 5 with the standard sandbox launch (fidelity flag `wireframe`).
         - `html` → skip Step 5 entirely; ensure the user's HTML is in place under `<feature-dir>/ui-mock.html` (copy now if needed); mark the phase `completed` with `source: user-html` in Step A; proceed to End-of-Phase Protocol.
         - `figma` → skip Step 5; ensure `progress.yaml.ui_mock.figma_url` is set; mark the phase `completed` with `source: figma-url`; proceed to End-of-Phase Protocol.
         - `skip` → skip Step 5; mark the phase `skipped`; proceed to End-of-Phase Protocol.
    - **If next phase is `ui-mock-hifi` (Phase 2a)**:
      1. Ask the hi-fi source prompt per `resources/ui-mock-sources.md` → Setup-time selection (the hi-fi choice is *always* re-asked here, even if it was set at Setup, because the design output may have changed user intent).
      2. Branch identically to Phase 1a but with fidelity flag `high-fidelity` when source is `generate`.
    - **If next phase is `design` (Phase 2)**: pass `progress.yaml.stacks` (the normalized full stack list) into the sandbox so the design step can identify `stacks_in_scope`. Then run `resources/source-control.md` → Stage 1 (Determination). Persist the resulting branch name, base branch, and repo list to `progress.yaml.source_control`. Add `proposed_branch_name`, `base_branch`, and `repositories[]` to the inputs the sandbox will receive in Step 5.
    - **If next phase is `implement` (Phase 7)**: run `resources/source-control.md` → Stage 2 (Creation). This is a hard gate — the first task's sandbox MUST NOT launch until every repo is either branched or explicitly skipped. Update `progress.yaml.source_control.repos` and `technical-design.md` → `## Source Control` → `Repositories Touched` with the per-repo outcome. Also pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the TDD sandbox iterates per stack.
    - **If next phase is `eval-plan` (Phase 4a)**: when `progress.yaml.feature_profile.ai_driven` is not `true`, mark it `skipped` (no sandbox, no definition of done needed) and move on. Otherwise launch `bob-eval` in plan mode.
    - **If next phase is `test-plan`, `task-breakdown`, `implement`, or `review-code`**: pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the sandbox iterates per stack.
    - **If next phase is `pr-plan` (Phase 8a)**:
      1. Verify Phase 8 (`review-code`) has been completed and `review-code.md` exists. If the Phase 8 verdict was `Block`, refuse to enter 8a and report the blocker to the user. If it was `Request Changes`, prompt the user `[C]ontinue anyway (I'll fix the requested changes after PRs are open) / [A]bort` — `[A]` is the default.
      2. Resolve the `pr:` config block (apply defaults: `provider: github`, `max_loc_per_pr: 400`, `max_files_per_pr: 8`, `target_branch: <conventions.base_branch || "main">`, `title_template: "[{epic}][{task_ids}] {summary}"`, `draft_by_default: false`, `auto_link_jira: true`). Persist the resolved block to `progress.yaml.pr.resolved_config`.
      3. Pass the resolved config, the filtered `source_control.repos` (only `action != skipped`), `stacks_in_scope` + normalized `stacks`, `tasks.md` content, and `review-code.md` content to the Phase 8a sandbox per the design skill's "Inputs (passed by the orchestrator)" list.
    - **If next phase is `pr-create` (Phase 9a)**:
      1. Verify Phase 8a (`pr-plan`) completed with status `completed` (not `skipped`). If 8a was skipped, 9a auto-skips and the orchestrator advances to pipeline completion.
      2. Verify Phase 9 (`jira-sync`) completed with status `completed` (not `skipped`). If `jira-sync` was skipped, prompt the user `[C]ontinue with raw T-NNN IDs in PR titles / [A]bort` — default `[A]`.
      3. Run the GitHub MCP pre-flight: verify `pr.mcp_server` is configured, the server is reachable, and all four required tools (`create_pull_request`, `get_pull_request`, `update_pull_request`, `add_issue_comment`) — or their `pr.mcp_tool_overrides` aliases — are discoverable. If any check fails, abort and tell the user which step failed.
      4. Verify every non-skipped repo's working tree is clean and the feature branch is reachable per `bob-pr-create/SKILL.md` Step 1.5–1.7. If a repo is dirty, prompt the user to clean it; do NOT proceed.
      5. This phase is **orchestrator-driven**, not sandbox-delegated. The orchestrator executes `bob-pr-create/SKILL.md` step-by-step using its own `Shell` and `CallMcpTool` tools. Do NOT spawn a Task subagent for 9a.
    - For every other phase, this step is a no-op.
5. **Launch sandbox**: Use the Task tool to spawn an isolated subagent with the skill instructions, config, prior artifacts, and (when conversation capture is enabled) the subagent-side conversation-capture directive — see **What to Pass to Each Sandbox** bullet 6.
6. **Collect output**: When the subagent completes, read the generated artifact from disk.
7. **Track cost**: Record estimated token usage and cost for the phase (see `resources/progress-and-costs.md`).
8. **Present for review**: Show the user a summary of what was generated, including the model used and phase cost estimate.
    - **Phase 2**: open the review with the design's TL;DR, MVP Scope and Decision Log, then any open questions; the rest of `technical-design.md` is there for detail.
8b. **Check the definition of done**: report every DoD item as met (with evidence), not met, or for the user to check, per `templates/definition-of-done.md` §3. Resolve `not met` and `you check` items with the user before the approval question, record the result under `definition_of_done.result`, and (when conversation capture is enabled) append a `dod_check` entry.
9. **Ask for approval** with options: Approve / Request Changes / Skip / Stop. **Approve is available only when every DoD item is met, confirmed by the user, or waived by the user.** **When conversation capture is enabled**, append an `approval` entry to `conversation-<phase>.md` capturing the user's decision (`Decision: Approve` / `Decision: Request Changes` / `Decision: Skip` / `Decision: Stop`). If the decision is `Request Changes`, immediately follow with a `change_request` entry containing the user's verbatim free-text feedback (use `>` blockquotes).
10. **Handle response**: Update `progress.yaml` and run the **End-of-Phase Protocol** (next section) before iterating to the next phase.

## Plan Grill — End of Planning

Planning ends with Phase 2 (Technical Design). Once the design is approved and Step A has persisted it, and before Step B, the orchestrator runs a **plan grill**: a relentless interview that makes sure `feature-spec.md` and `technical-design.md` hold every detail the later phases need. It follows `{bob.module_path}/templates/plan-grill.md`, which calls Matt Pocock's grilling skill (`mattpocock-skills:grilling`, the skill behind `/mattpocock-skills:grill-me`) when it's installed and runs the same interview inline when it isn't.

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

## End-of-Phase Protocol

**This protocol runs after every phase that produced or modified an artifact** (phases 1, 1a, 2, 2a, 2b, 3, 4, 4a, 5, 7, 8, 8a, 9). Phase 9a (PR Create) is the terminal phase — Step C (Plan-Mode Hand-Off) does not run after it, but Step A (persist) and Step B (back-prop, scoped to `tasks.md` if a slice failed for reasons traceable upstream) still do.

The protocol has two mandatory checkpoints between consecutive phases:

1. **Back-Propagation Review** — explicitly ask the user whether anything in the just-completed phase implies updates to upstream artifacts. Never modify upstream artifacts silently.
2. **Plan-Mode Hand-Off** — before executing the next phase, switch the IDE into Plan Mode so the user reviews and approves the plan for the next phase before any tool calls run.

### Step A. Persist phase outcome

1. Update `progress.yaml`:

   ```yaml
   phases:
     <phase>:
       status: completed                    # or skipped, if user picked Skip
       artifact: <path>
       completed_at: <ISO timestamp>
       tokens: { ... }                      # from Step 7
       definition_of_done: { ... }          # set by the user; result from step 8b (see templates/definition-of-done.md)
   ```

2. **When conversation capture is enabled**, append a `phase_end` entry to `conversation-<phase>.md` as the final action of Step A. The body summarizes:

   ```
   Status: <completed|skipped|stale_review_needed>.
   Artefact: <relative-path-or-N/A> (<line-count> lines).
   Tokens: input <N>, output <N>. Model: <model-id>. Est cost: $<X.XX>.
   ```

   For a `Skip` outcome, write `Status: skipped` and omit the tokens line. The `phase_end` entry is always the last entry written by either writer for that phase run.

### Step B. Back-Propagation Review (explicit, never automatic)

> **After Phase 2 (Design), run the Plan Grill first** (see **Plan Grill — End of Planning**). Its answers arrive here as `[Y]` edits to `feature-spec.md`, `technical-design.md` and `prompt.md`.

After each phase that produced or modified an artifact, **the orchestrator MUST explicitly prompt the user** about back-propagation. Show the user a structured prompt — do not skip this even if the phase appears to have been a clean refinement of the spec.

For phases 2 and later, the upstream-artifact set is everything earlier in the **Context Accumulation** chain. Common cases worth surfacing:

| Phase that just ran | Common upstream impact to ask about |
|---------------------|-------------------------------------|
| 2 (Technical Design) | Constraints, NFRs, or scope details discovered during design that the **feature spec** does not state. |
| 2a (UI Mock High-Fidelity) | Flows or states the mock revealed that **feature spec** / **technical design** missed. |
| 2b (Security Review) | Mitigations or hardening rules that should be lifted into **feature spec §11** as accepted callout resolutions, or into **technical design** as binding constraints. AI-driven features: prompt edits to be lifted into `prompt.md`. |
| 3 (User Flows) | Error states or branches that the **feature spec** did not enumerate. |
| 4 (Test Plan) | Edge cases or boundary conditions that the **feature spec** / **technical design** assumed away. |
| 4a (Eval Plan) | Quality criteria the **feature spec** never stated, or output-contract gaps in **prompt.md** / **technical design**. |
| 5 (Task Breakdown) | Risks, dependencies, or sequencing constraints that the **technical design** glossed over. |
| 7 (Implement) | Contract-level inconsistencies in the **technical design** revealed by writing tests against it, implementation realities that contradict it (e.g., chosen library APIs differ from the design's pseudo-code), and tasks in **tasks.md** that turned out mis-sliced or mis-blocked. |
| 8 (Review Code) | Reviewer-flagged design or spec contradictions surfaced by the implementation. |
| 8a (PR Plan) | A planning constraint discovered during the split (e.g., a file actually belongs to a different task than `tasks.md` claims, or a cross-PR dependency hints that two tasks should have been merged into one). Back-prop targets are **tasks.md** and, rarely, **technical-design.md**. |

For Phase 1 (Groom) and Phase 1a (UI Mock Wireframe) there is no upstream artifact yet — skip Step B entirely for those.

Present this prompt verbatim (substitute `<phase>` and the upstream list):

```
End of <phase>. Quick back-propagation check:

Did anything you decided / discovered in <phase> imply updates to:
  - feature-spec.md
  - technical-design.md
  - <other upstream artifacts as applicable>
  - prompt.md (AI-driven only)

Options:
  [N] No upstream impact. Proceed.
  [Y] Yes — list the upstream changes to make.
  [D] Defer — record as accepted drift (no edits, no rerun).
  [V] View diff of <phase>'s artifact since last approval before deciding.
```

Branch (in every branch below, **when conversation capture is enabled**, append a single `back_prop_decision` entry to this phase's `conversation-<phase>.md` capturing the chosen letter — `Decision: N` / `Decision: Y` / `Decision: D` / `Decision: V` — before continuing the branch's specific actions):

- **[N]** Record `back_propagation.reviewed: true, decisions: []` in `progress.yaml` and continue to Step C.
- **[Y]** Have the user enumerate (or have the agent propose, but never apply unilaterally) the specific edits per upstream artifact. Show a unified diff and require explicit approval per file. After applying:
  1. Record each edit under `back_propagation.upstream_edits` in `progress.yaml`. **When conversation capture is enabled**, also append one `back_prop_edit` entry per applied edit to this phase's `conversation-<phase>.md` — body lists the artefact path, the edit summary, and any `stale_phases:` populated in step 3 below.
  2. Find every completed downstream phase that reads any modified artifact, using the input lists in **Context Accumulation**. For each one, note which of the modified artifacts it reads.

  3. Ask the user, one prompt:

     ```
     The following completed phases consumed the previous version of <artifact>:
       - <phase-1>   (reads: <files>)
       - <phase-2>   (reads: <files>)

     Mark them stale (re-run when we next reach them), or leave as-is?
       [A] Mark all stale
       [S] Mark a subset (you pick)
       [N] Leave all as-is — accept the drift
     ```

     Honor the answer in `progress.yaml`: set `status: stale_review_needed` for the phases the user marked stale; leave the others' `status: completed` unchanged. Record the chosen stale phases inside the matching `back_propagation.upstream_edits` entry under `stale_phases:`.

  4. When a stale phase later re-runs (because the user accepted the next-phase plan or chose to address it first), Step A sets its status back to `completed`.
- **[D]** Append a one-line note to `back_propagation.drift_notes` describing what was deferred, then continue. Drift notes are never silent — always shown back to the user at pipeline completion. **When conversation capture is enabled**, also append a `drift_note` entry to this phase's `conversation-<phase>.md` containing the same one-line note (verbatim).
- **[V]** Show the diff (or summary if no prior version exists), then re-prompt with `[N]/[Y]/[D]`. The `[V]` decision itself is logged as a `back_prop_decision` entry; the eventual N/Y/D answer is logged as a SECOND `back_prop_decision` entry. Both stay in the file — the `[V]` entry documents that the user chose to inspect first.

The orchestrator MUST NOT apply any upstream edits without an explicit user [Y] choice and per-edit approval. Tech-spec → feature-spec back-propagation is always proposal-only; implementation choices never silently rewrite product requirements.

### Step C. Plan-Mode Hand-Off (before the next phase runs)

Before launching the sandbox for the next phase, switch the IDE into **Plan Mode** so the user can review and approve the plan for the next phase.

1. Call the `SwitchMode` tool with:
   ```
   target_mode_id: "plan"
   explanation: "Pausing before <next-phase>. Review the plan for the upcoming phase before any sandbox runs."
   ```
2. Once in Plan Mode, present a concise plan for the next phase containing exactly:
   - **Phase**: name and number.
   - **Skill**: `bob-<phase>` and the path to its `SKILL.md`.
   - **Model**: which of `models.thinking` / `models.generation` / `models.review` will be used.
   - **Inputs**: the artifacts that will be passed to the sandbox (resolved via Context Accumulation).
   - **Output**: the artifact the sandbox will write and where.
   - **Approval gate**: reminder that the phase will end with the standard Approve / Request Changes / Skip / Stop prompt.
   - **Definition of done**: ask the user what has to be true for them to accept the next phase, per `templates/definition-of-done.md` §1 (show the team default from `definition_of_done.<phase>` in config, if any, for them to accept or edit). Record it in `progress.yaml.phases.<next-phase>.definition_of_done`. The plan is not confirmed until the DoD is.
   - **Stale phases** (if any from Step B): list any phases marked `stale_review_needed` and confirm whether the user wants to re-run them now or continue with the natural order.
   - **Source control** (only when the next phase is `design` (Phase 2) or `implement` (Phase 7)): include the relevant stage of `resources/source-control.md` in the plan:
     - Before `design`: show the computed `proposed_branch_name`, the resolved `base_branch`, and the discovered `repositories[]`. Let the user override the name, the base, or the repo list before the design sandbox runs.
     - Before `implement`: if `verify.launch.command` (and its ready check and base URL) aren't in config, ask the user for them now and save them with their approval; they're needed to verify the prototype. Never construct a launch command yourself. Also show the locked `source_control.branch` from `progress.yaml`, the `base_branch`, and the repos that will be branched. Warn the user that the next thing to run is `git fetch` + `git checkout -b` in each repo (Stage 2). This is the user's last chance to back out before any repo state is touched.
3. Wait for the user to:
   - Confirm the plan (proceed to next phase), or
   - Request changes to the plan (refine the inputs / model / scope and re-present), or
   - Stop (pipeline halts; resume later from `progress.yaml`).
4. When the user confirms, call `SwitchMode` again with `target_mode_id: "agent"` to return to Agent Mode and start the next phase from Step 1 of the Phase Execution Loop.

5. **When conversation capture is enabled**, append a `plan_mode` entry capturing the plan-mode discussion. This entry goes into the **NEXT phase's** `conversation-<next-phase>.md` (NOT the just-completed phase's file), because the discussion concerns the upcoming phase. The body summarizes:

   - What the user reviewed (phase, skill, model, inputs, output).
   - Whether the user confirmed as-is, requested refinements (and which), or asked to re-order (e.g., re-run a stale phase first).
   - Any change to what the next phase will consume relative to the original Context Accumulation chain.

   Append this entry BEFORE the orchestrator returns to Agent Mode and BEFORE the next phase's `phase_start` entry. The `plan_mode` entry is therefore typically the first or second entry in the next phase's conversation file (the first being a possible carry-over `user_input` if the user supplied free-text guidance during plan mode that should be preserved as direct input rather than discussion summary).

If the user-approved plan modifies what the next phase consumes (e.g., they said "skip the high-fi mock", or "re-run user-flows first"), update `progress.yaml` to reflect that ordering before proceeding.

### Resume across sessions

If the user resumes the pipeline in a later session and `progress.yaml` shows the most recent completed phase has a `back_propagation.reviewed: false` (or unset), the orchestrator MUST run **Step B** for that phase before launching anything new — back-propagation is a one-time gate that cannot be skipped by quitting and resuming. Step C also runs unconditionally at every resume that has a "next" phase.

## Stale Phases

When Step B applies an upstream edit, the completed downstream phases that read the edited artifact may no longer match it. The orchestrator lists them and the user decides which to mark **stale**. This is the forward companion to back-propagation: backward edits are proposal-only and human-approved, and their forward impact is surfaced, never acted on automatically.

A phase's status in `progress.yaml.phases.<phase>.status` is one of:

- **`completed`** — the phase ran and nothing it reads has been edited since (or the user accepted the edit as-is).
- **`stale_review_needed`** — the user marked it stale after an upstream edit. The orchestrator MUST re-prompt the user before the next phase runs. Re-running the phase sets it back to `completed`.
- **`pending` / `skipped` / `in_progress`** — unchanged by this.

Conversation files (`conversation-<phase>.md`), `.sdlc/config.yaml`, `ui-mock.html` and source/test trees never make a phase stale. Edits made outside the orchestrator are not detected; if the user says they edited an artifact by hand, treat it as a Step B `[Y]` edit and run steps 2–3 for it.

The orchestrator MUST NOT re-run stale phases without user confirmation. It lists; the user decides.

## Source Control

Every feature lives on one branch in every repo it touches. Read [resources/source-control.md](resources/source-control.md) before Phase 2 (Stage 1: decide the branch and repos) and before Phase 7 (Stage 2: create the branches, a hard gate), and on resume when `source_control` is half-filled.

## Jira, Zephyr and Traceability

The pipeline can start without Jira, but SDLC completion requires Phase 9 (Jira Sync) under an EPIC. Read [resources/jira.md](resources/jira.md) after Phase 5 (to offer the EPIC prompt), before Phase 9, and whenever `e2e.zephyr` or `pr:` is configured.

## UI Mock Sources

Phases 1a and 2a are optional and take one of four sources (generate, html, figma, skip). Read [resources/ui-mock-sources.md](resources/ui-mock-sources.md) at Setup (step 7), before Phase 1a and 2a, and when passing the UX reference to later phases.

## Review Phases (2b and 8)

These use `models.review` — a separate model from both thinking and generation — to provide an independent review perspective.

**Phase 2b — Security Review (after Technical Design / UI Mock High-Fidelity):**
1. Read `models.review` from config. If not set, ask the user.
2. Gather `feature-spec.md` (including the §11 **Security Challenge & Callouts** from groom), `technical-design.md`, `ui-mock.html` (if present), and `prompt.md` (if `ai_driven: true`).
3. Launch a sandboxed subagent with `bob-security-review` SKILL.md and all context. The subagent runs in **readonly mode** using the review model.
4. The subagent MUST **resolve or explicitly waive every `SC-NNN` groom callout** in its findings table (concern → finding ID → resolution).
5. Present the verdict (Approve / Request Changes / Block), top findings, the resolution status of each groom callout, and the explicit hand-off notes for downstream phases (user flows, test plan, implementation, code review).
6. If **Block** or **Request Changes** with high-severity findings, the user may re-run Phase 2 (design) with the security feedback before proceeding. For AI-driven features, this typically includes refining `prompt.md` (system prompt, untrusted-content wrapping, tool definitions, refusal rules).
7. Once approved, the orchestrator passes `security-review.md` (especially the **Hand-Off Notes** section) and the *hardened* `prompt.md` into every subsequent phase.

**Phase 8 (Review Code):**
1. Read `models.review` from config. If not set, ask the user.
2. Gather all prior artifacts plus the feature's changed source and test files (the feature-branch diff in each non-skipped repo).
3. Launch a sandboxed subagent with `bob-code-review` SKILL.md and all context.
4. The subagent runs in **readonly mode** using the review model. The reviewer MUST consult `security-review.md` and explicitly call out security findings (traditional + AI / LLM) in its report (see `bob-code-review` Step 4 / Step 5).
5. Present the verdict and findings. If "Request Changes" or "Block", the user may re-run Phase 7 for the affected tasks.

## Context Accumulation

Each phase reads all prior completed artifacts. The orchestrator assembles this context and passes it into the sandbox.

> **`prompt.md` propagation**: when groom flags the feature as `ai_driven: true`, `prompt.md` is written to the artifact directory and **MUST be passed forward to every downstream phase** alongside the other artifacts. When `ai_driven: false`, `prompt.md` does not exist and is omitted from the context.
>
> **Groom security callouts**: the "Security Challenge & Callouts" section in `feature-spec.md` (groom Step 3d) is a *non-blocking* triage. The orchestrator MUST surface these callouts to the user when phase 2b (Security Review) starts, and the security-review subagent MUST resolve each callout (or explicitly waive it) in its findings table.

- Phase 1 (groom): `.sdlc/config.yaml` only
- Phase 1a (ui-mock wireframe): **only runs when `progress.yaml.ui_mock.wireframe_source == "generate"`** — in that case config + `feature-spec.md` + fidelity flag `wireframe`. For the other three sources (`html` / `figma` / `skip`) the phase is orchestrator-only, not sandboxed; see `resources/ui-mock-sources.md`.
- Phase 2 (design): config + `feature-spec.md` + `prompt.md` (if `ai_driven`) + **source-control plan** (`proposed_branch_name`, `base_branch`, `repositories[]`) computed by the orchestrator per `resources/source-control.md` → Stage 1 + **normalized stack list** (`progress.yaml.stacks`) so the sandbox can identify `stacks_in_scope` + **UX reference** when one is available (`<feature-dir>/ui-mock.html` content if `ui_mock.wireframe_source` was `generate` / `html`; `progress.yaml.ui_mock.figma_url` if it was `figma`; nothing if it was `skip`). The design subagent writes `technical-design.md`, which every downstream phase reads. The design subagent renders the source-control plan into `technical-design.md` § `Source Control` but does NOT run `git`. The design phase also refines the prompt's system message, tool list, and output contract.
- Phase 2a (ui-mock high-fidelity): **only runs when `progress.yaml.ui_mock.hifi_source == "generate"`** — in that case config + `feature-spec.md` + `technical-design.md` + `prompt.md` (if `ai_driven`) + fidelity flag `high-fidelity` + the wireframe-source reference (if any). For the other three sources the phase is orchestrator-only.
- Phase 2b (security-review): config + `feature-spec.md` (with **groom security callouts**) + `technical-design.md` + the current UX reference (whichever of `ui-mock.html` / `figma_url` / none is recorded in `progress.yaml.ui_mock`) + `prompt.md` (if `ai_driven`) — every `SC-NNN` callout from groom MUST be resolved or explicitly waived in the review's findings table.
- Phase 3 (user-flows): config + `feature-spec.md`, `technical-design.md`, the current UX reference (per `progress.yaml.ui_mock`), `prompt.md` (if `ai_driven`), `security-review.md` (especially the **Hand-Off Notes** for abuse / failure flows).
- Phase 4 (test-plan): config + all above + `user-flows.md` + `security-review.md` + `prompt.md` (if `ai_driven`) — the explicit security test cases listed in the hand-off notes MUST be carried into the plan; AI-driven features MUST include prompt-injection cases anchored to the prompts in `prompt.md`
- Phase 5 (task-breakdown): config + all above + `test-plan.md` (security mitigations MUST surface as explicit tasks)
- Phase 7 (implement), **per task**: config + the task's entry in `tasks.md` + the test cases and `GD-` cases it links to + `technical-design.md` + `security-review.md` + `prompt.md` (if `ai_driven`) + the normalized in-scope stacks. Not the other tasks' details, and not the conversation of earlier tasks: each task starts in a fresh context. Security test cases linked to the task become runnable tests, including prompt-injection cases anchored to the canonical prompts in `prompt.md`; the implement phase MUST honor the secure-by-default constraints from `security-review.md` and use the prompts in `prompt.md` verbatim in code; prompt changes the evals call for are made in `prompt.md` and recorded. For AI tasks the sandbox also gets `evals/eval-plan.md`, `rubric.json`, `judge-prompt.md` and the latest `eval-report.md`, and runs `bob-eval` on the dev split
- Phase 4a (eval plan, `ai_driven` only): config + `feature-spec.md` + `prompt.md` + `technical-design.md` + `security-review.md` + `test-plan.md` + `golden-data.{md,json}`
- Verify Prototype (end of Phase 7): config (`verify:` block) + `tasks.md` + `user-flows.md` + `technical-design.md` + `progress.yaml.source_control`
- Phase 8 (review-code): config + all above + the latest `verify/<run-id>/report.md` + the feature's changed source and test files + `evals/eval-report.md` (if `ai_driven`) + `prompt.md` (if `ai_driven`) — reviewer applies the security checklist for both traditional and AI / LLM risks and verifies the implementation matches `prompt.md` exactly
- Phase 8a (pr-plan): the resolved `pr:` config + `progress.yaml.source_control.repos` (filtered to `action != skipped`) + `progress.yaml.stacks_in_scope` + normalized `progress.yaml.stacks` + `tasks.md` + `review-code.md` + the per-repo diff (`git diff --name-only` and `git diff --numstat` against `pr.target_branch`). NO source code is read into the sandbox — only file paths and LOC deltas. The plan does NOT consume `feature-spec.md` / `technical-design.md` / `test-plan.md` directly; their content already informed `tasks.md`.
- Phase 9 (jira-sync) — see `resources/jira.md`. When `pr-plan.md` exists, Phase 9 ALSO reads it and includes a one-line "Delivered in PR-XX of N (see pr-plan.md)" reference in every Jira task description it creates. The Jira sync does NOT block on PR creation — actual PR URLs are appended as comments by Phase 9a.
- Phase 9a (pr-create): `progress.yaml.pr_plan.prs[]` + `progress.yaml.jira-sync.tasks` (T-NNN → Jira-key map) + the resolved `pr:` config + `progress.yaml.source_control`. This phase reads source-file contents only via `git checkout <branch> -- <files>` during slice materialization (Step 4.2 of `bob-pr-create/SKILL.md`); no source code enters the orchestrator's context.

## Knowledge Base

When `.sdlc/config.yaml` has a `knowledge_base` section, read [resources/knowledge-base.md](resources/knowledge-base.md) before launching each sandbox: it says which KB files each phase gets and how to frame them in the prompt.

## Progress and Cost Tracking

`progress.yaml` holds every phase's status, outputs, definition of done, back-propagation decisions and token cost; it is what makes a run resumable and auditable. Read [resources/progress-and-costs.md](resources/progress-and-costs.md) for its schema and how to estimate and record cost per phase.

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
