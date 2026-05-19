---
name: bmad-sda-orchestrate
description: Orchestrates the full SDLC automation pipeline for feature development. Use when the user says "start SDLC", "plan feature", "automate feature development", "run SDLC pipeline", or wants to go through the full feature development lifecycle from grooming to code scaffolding.
---

# SDLC Orchestrator

Drives a 12-phase feature development pipeline with human review gates between each phase. Includes UI mock generation at two fidelity levels for visual validation, and an independent **Security Review (Phase 2b)** that covers traditional application-security risks and AI / LLM-specific risks (direct + indirect prompt injection, insecure output handling, hallucinated dependencies / slopsquatting, excessive agency).

## Setup

1. **Resolve the project root.** In order:
   1. If `.sdlc/config.yaml` exists in the current working directory, use the cwd as the project root.
   2. Otherwise, read `~/.bmad/state.json` (the **project switcher** state). If `current_project` is set and that project's `root` (looked up in `~/.bmad/projects.json`) contains a `.sdlc/config.yaml`, use that root and tell the user *"Resuming current project: <name> at <root>"* before any prompts.
   3. Otherwise, ask the user for project details and create `.sdlc/config.yaml` using the schema in `resources/config-schema.md`. After creating it, register the project via the **bmad-sda-projects** skill (or `node <module>/scripts/bmad-projects.mjs add --path=<root> --current --yes`).
2. Read `.sdlc/config.yaml` from the resolved project root.
3. **Resolve the SDA module path**: Read `sda.module_path` from config. If set, all skill directories (`bmad-sda-*`) and templates are resolved relative to that path. If not set, look in the current working directory. Verify the path exists and contains the expected skill directories.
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
   {artifact_dir}/{feature-slug}/conversation-task-breakdown.md
   {artifact_dir}/{feature-slug}/conversation-tdd.md
   {artifact_dir}/{feature-slug}/conversation-review-tdd.md
   {artifact_dir}/{feature-slug}/conversation-scaffold.md
   {artifact_dir}/{feature-slug}/conversation-review-code.md
   {artifact_dir}/{feature-slug}/conversation-pr-plan.md
   {artifact_dir}/{feature-slug}/conversation-jira-sync.md
   {artifact_dir}/{feature-slug}/conversation-pr-create.md
   ```

   Each is initialized from `{sda.module_path}/templates/conversation.md` with the placeholders substituted. Then append the verbatim user input from step 4 to `conversation-groom.md` as a `user_input` entry (per the **Conversation Capture Protocol**).
6. **Normalize the stack list.** Run the procedure in **Stack Resolution & Multi-Stack Handling** → Normalization to convert `stack:` (single-stack shorthand or multi-stack arrays) into the canonical `progress.yaml.stacks` shape. Tell the user what was detected (count of backends/frontends + their names). Abort Setup on any validation error described in that section.
7. **Choose UI mock sources.** Run the procedure in **UI Mock Sources (Phases 1a and 2a)** → Setup-time selection to capture `progress.yaml.ui_mock.wireframe_source` and `progress.yaml.ui_mock.hifi_source` (and any associated `html_path` / `figma_url`). If `ui_mock.default_*_source` is set in `.sdlc/config.yaml`, use it without prompting; otherwise ask the user.
8. If `progress.yaml` already exists, resume from the first non-completed phase.
9. **Resume-time drift scan**: if `progress.yaml` shows any completed phases, run

   ```bash
   node {sda.module_path}/scripts/bmad-drift.mjs check \
     --root <project-root> --feature <feature-slug> --json
   ```

   before continuing. If the `stale` array is non-empty (i.e. an upstream artifact was edited outside the orchestrator since that phase ran), present the list to the user with the same `[A]/[S]/[N]` prompt described in **End-of-Phase Protocol Step B**, and update `progress.yaml` accordingly. Phases marked `stale_review_needed` re-run when the orchestrator next reaches them; phases left as-is are accepted drift and recorded under `back_propagation.drift_notes`.

> **Working on multiple projects?** Use the `bmad-sda-projects` skill to list / switch between registered projects. The orchestrator picks up the active project from `~/.bmad/state.json` whenever it cannot find a `.sdlc/config.yaml` in the cwd.

### Path Resolution

The SDA module can live anywhere — inside the project, in a sibling directory, or in a shared tools location. The `sda.module_path` config key tells the orchestrator where to find it.

**How paths are resolved:**

| What | Resolution |
|------|-----------|
| Skill files (`bmad-sda-*/SKILL.md`) | `{sda.module_path}/bmad-sda-{phase}/SKILL.md` |
| Templates (`templates/*.md`) | `{sda.module_path}/templates/*.md` |
| Config schema reference | `{sda.module_path}/bmad-sda-orchestrate/resources/config-schema.md` |
| Knowledge base files | Resolved relative to the **target project root** (not the SDA module) |
| Artifacts and progress | Resolved relative to the **target project root** (at `artifact_dir`) |
| Test and source files | Resolved relative to the **target project root** at the `test_dir` / `source_dirs` of every normalized stack (see **Stack Resolution & Multi-Stack Handling** below). For the single-stack shorthand this is `stack.backend.*` / `stack.frontend.*`; for the multi-stack form it is each entry under `stack.backends[]` / `stack.frontends[]`. |

**Example setups:**

```
# SDA as a sibling project (most common for development)
~/code/bmad/bmad-sdlc-module/    ← sda.module_path points here
~/code/my-project/               ← target project, has .sdlc/config.yaml

# SDA installed locally in the project
~/code/my-project/_bmad/         ← sda.module_path: ./_bmad
~/code/my-project/               ← target project

# SDA in a shared tools directory
/opt/tools/bmad-sdlc-module/     ← sda.module_path points here
~/code/my-project/               ← target project
```

## Stack Resolution & Multi-Stack Handling

A target project may have **one** backend + frontend (single-stack shorthand) or **many** backends + many frontends (Highspot-style workspaces, polyglot monorepos). The orchestrator normalizes both forms into a single internal model so every downstream skill iterates over the same structure.

### Normalization (run once at Setup, after reading `.sdlc/config.yaml`)

Read `stack:` from the config and produce a normalized stack list:

1. **Backends**:
   - If `stack.backends` is set (a list), use it as-is. Each entry MUST have a unique `name`; if two entries share a name, abort Setup and ask the user to fix the config.
   - Else if `stack.backend` is set (a scalar), normalize to `[{ name: "backend", ...stack.backend }]`.
   - Else, the project has no backend. The list is empty (allowed — some features are frontend-only).
   - If both `stack.backend` AND `stack.backends` are set, abort Setup — the config is ambiguous.

2. **Frontends**: same rules, swapping `backend` → `frontend`.

3. **Validate every entry**: each stack MUST have `language`, `framework`, `test_framework`, `source_dirs[]`, and `test_dir`. Missing required fields → abort Setup.

4. **Persist** the normalized list to `progress.yaml.stacks`:

   ```yaml
   stacks:
     backends:
       - name: api
         language: ruby
         framework: rails
         test_framework: rspec
         source_dirs: [app/]
         test_dir: spec/
     frontends:
       - name: web
         language: typescript
         framework: react
         test_framework: jest
         source_dirs: [web/src/]
         test_dir: web/src/__tests__/
   ```

   When the config used the single-stack shorthand, this still produces one-element lists. Downstream skills MUST read from `progress.yaml.stacks` (not directly from `.sdlc/config.yaml`) so the single/multi distinction never leaks past the orchestrator.

5. **Tell the user** what was detected — e.g., *"Detected 3 backend stacks (api, jobs, search) and 2 frontend stacks (web, mobile). All will be available to phases that touch them."*

### Stack-to-repo mapping

For every normalized stack, walk every entry in `source_dirs` + the `test_dir` upward to the nearest enclosing `.git`. Record the resulting repo root in `progress.yaml.source_control.repos[<root>].stacks` so the orchestrator can tell which stacks live in which repo. (This drives the per-repo branch creation in Stage 2.)

### Stacks in scope (per-feature subset)

Not every feature touches every configured stack. Phase 2 (Technical Design) determines the subset:

- The orchestrator passes the full normalized stack list (`progress.yaml.stacks`) into the design sandbox.
- The design sandbox identifies which stacks the feature actually touches and reports them back. The orchestrator persists the list to `progress.yaml.stacks_in_scope` (a list of stack names).
- If the design phase does NOT populate `stacks_in_scope`, downstream phases default to **all** configured stacks. (Backward-compatible for single-stack projects.)
- Downstream phases (TDD, Scaffold, Code Review, Test Plan) MUST iterate only over `stacks_in_scope`; they MUST NOT generate files for out-of-scope stacks.

### What downstream skills should read

| Skill | What it iterates | Where to find it |
|-------|------------------|------------------|
| Test Plan (Phase 4) | One block of test layers per in-scope stack | `progress.yaml.stacks` filtered by `stacks_in_scope` |
| TDD (Phase 6) | One set of test files per in-scope stack, using that stack's `test_framework` + `test_dir` | same |
| Scaffold (Phase 7) | Source files into each in-scope stack's `source_dirs` | same |
| Code Review (Phase 6a / 8) | Group findings by stack; cite the stack name in each finding | same |

Skills that previously hard-coded `stack.backend` / `stack.frontend` MUST be updated to read from `progress.yaml.stacks` and iterate. See each skill's **Multi-Stack Iteration** preamble.

### Backward compatibility

Configs using the single-stack shorthand continue to work — they just get normalized into one-element lists named `backend` and `frontend`. No existing projects need to migrate. The legacy `stack.backend.*` / `stack.frontend.*` paths shown in older skill examples are still valid lookups inside `.sdlc/config.yaml`, but inside the running pipeline always go through `progress.yaml.stacks`.

## Phases

| # | Phase | Skill | Artifact |
|---|-------|-------|----------|
| 1 | Feature Grooming | `bmad-sda-groom` | `feature-spec.md` (+ `prompt.md` if `ai_driven: true`) |
| 1a | UI Mock (Wireframe) — **optional** | `bmad-sda-ui-mock` (fidelity: wireframe) **only when source = generate**; otherwise the orchestrator just ingests the user-supplied HTML / Figma URL / records skip | `ui-mock.html` (or user-provided source recorded in `progress.yaml.ui_mock`) |
| 2 | Technical Design | `bmad-sda-design` | `technical-design.md` (canonical, long) + `design-brief.md` (3–5 pages, reviewer-friendly) |
| 2a | UI Mock (High-Fidelity) — **optional** | `bmad-sda-ui-mock` (fidelity: high-fidelity) **only when source = generate**; otherwise same ingestion path as 1a | `ui-mock.html` (overwrite) or user-supplied reference recorded in `progress.yaml.ui_mock` |
| 2b | Security Review | `bmad-sda-security-review` | `security-review.md` |
| 3 | User Flows | `bmad-sda-user-flows` | `user-flows.md` |
| 4 | Test Plan | `bmad-sda-test-plan` | `test-plan.md` (+ Zephyr test cases in Jira if enabled) |
| 5 | Task Breakdown | `bmad-sda-task-breakdown` | `tasks.md` |
| 6 | TDD Templates | `bmad-sda-tdd` | test files in project dirs (+ Playwright E2E if enabled) |
| 6a | Review TDD | `bmad-sda-code-review` (scope: tdd) | `review-tdd.md` |
| 7 | Code Scaffold | `bmad-sda-scaffold` | source files in project dirs |
| 8 | Review Code | `bmad-sda-code-review` (scope: scaffold) | `review-code.md` |
| 8a | PR Plan — **optional** | `bmad-sda-pr-plan` | `pr-plan.md` (byte-sized PR slices) |
| 9 | Jira Sync | orchestrator-driven | `jira-sync.md` (references `pr-plan.md` when present) |
| 9a | PR Create — **optional, final delivery step** | `bmad-sda-pr-create` (orchestrator-driven, calls GitHub MCP) | `pr-sync.md` (registry of opened PRs) |

## Three-Model Architecture

Each phase uses a specific model based on the type of work:

| Model | Config Key | Used By | Purpose |
|-------|-----------|---------|---------|
| **Thinking** | `models.thinking` | Phases 1-5, 8a (groom, design, user-flows, test-plan, task-breakdown, PR plan) | Analysis, planning, reasoning about requirements and architecture |
| **Generation** | `models.generation` | Phases 1a, 2a, 6, 7 (UI mocks, TDD, scaffold) | Producing code, HTML mocks, and documentation artifacts |
| **Review** | `models.review` | Phases 2b, 6a, 8 (security-review, review-tdd, review-code) | Independent security review, code review, and meta-review |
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
4. **Knowledge base context**: Include the relevant KB files for this phase (see Knowledge Base Context below)
5. **The task**: A clear instruction like "Follow the skill instructions below to produce [artifact]. Write the output to [path]. Use the knowledge base context provided to ground your work in established patterns and conventions."
6. **Conversation-capture directive** *(when `conversation_capture.enabled: true`)*: Append the subagent-side directive verbatim from the **Conversation Capture** section above, with `<absolute-path-to-conversation-<phase>.md>` substituted with the resolved path for this phase's conversation file. This tells the subagent where and how to append `subagent_question` / `user_answer` / `subagent_summary` entries while it runs.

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

When `conversation_capture.enabled: true` in `.sdlc/config.yaml` (the default), every user-facing exchange during the run is captured as a per-phase conversation log under `{artifact_dir}/{feature-slug}/conversation-<phase>.md`. The conversation log is a **record of the run, not an input to the run** — downstream phases never read it, and the drift detector deliberately ignores it (see **Forward Cascade — Drift Detection** → Scope).

### Files

One file per phase, named to match the `progress.yaml` phase key:

| Phase | Conversation file |
|---|---|
| Phase 1 — Groom | `conversation-groom.md` |
| Phase 1a — UI Mock Wireframe | `conversation-ui-mock-wireframe.md` |
| Phase 2 — Technical Design | `conversation-design.md` |
| Phase 2a — UI Mock High-Fidelity | `conversation-ui-mock-hifi.md` |
| Phase 2b — Security Review | `conversation-security-review.md` |
| Phase 3 — User Flows | `conversation-user-flows.md` |
| Phase 4 — Test Plan | `conversation-test-plan.md` |
| Phase 5 — Task Breakdown | `conversation-task-breakdown.md` |
| Phase 6 — TDD Templates | `conversation-tdd.md` |
| Phase 6a — Review TDD | `conversation-review-tdd.md` |
| Phase 7 — Code Scaffold | `conversation-scaffold.md` |
| Phase 8 — Review Code | `conversation-review-code.md` |
| Phase 8a — PR Plan | `conversation-pr-plan.md` |
| Phase 9 — Jira Sync | `conversation-jira-sync.md` |
| Phase 9a — PR Create | `conversation-pr-create.md` |

### Format

The full entry-format spec, event-type registry, writer-rules table, append-only invariant, and a worked example live in `{sda.module_path}/templates/conversation-protocol.md`. Read it once. Treat it as authoritative.

### Writer split

Two writers cooperate. They never write concurrently — the pipeline is sequential, so each takes the file in turn.

| Writer | Owns these event types |
|---|---|
| Orchestrator | `phase_start`, `plan_mode`, `user_input`, `approval`, `change_request`, `back_prop_decision`, `back_prop_edit`, `drift_note`, `phase_end` |
| Subagent (in-sandbox phase agent) | `subagent_question`, `user_answer`, `subagent_summary` |

The User is a **speaker** in many entries, but never the physical writer. Every entry is appended by either the orchestrator or the subagent.

### Subagent-side protocol injection (mandatory)

For the subagent to write its own three event types, it must be told where the file is and how to append. The orchestrator MUST inject the subagent-side directive — the verbatim block reproduced below — into every sandbox prompt for every phase, immediately after the skill instructions and before prior artefacts (see **What to Pass to Each Sandbox** → bullet 6).

> ## Conversation Capture
>
> A per-phase conversation log lives at `<absolute-path-to-conversation-<phase>.md>`. It is append-only.
>
> While running this phase you MUST:
>
> 1. Append a `subagent_question` entry to the conversation log every time you ask the user a clarifying question. Append the entry IMMEDIATELY before you surface the question to the user (i.e., before the user sees it), so the log faithfully captures the question even if the user does not answer.
> 2. Append a `user_answer` entry capturing the user's verbatim reply, IMMEDIATELY after the user answers and before you act on the answer. Use a `>` blockquote for the verbatim reply.
> 3. Append a single `subagent_summary` entry as your final action before returning control. The summary describes what artefact was produced, line count, key decisions made, and any open items left for the next phase.
>
> Use the entry format from `templates/conversation-protocol.md`: H2 heading `## <ISO-UTC-timestamp> · Subagent (<phase-key>) · <event-type>`, body in markdown, separated from neighbours by `---`.
>
> Do NOT modify any entry written before you, and do NOT touch entries with speaker `User` or `Orchestrator`. Append-only.
>
> Use `<phase-key>` literally — for the design phase use `Subagent (design)`, for security-review use `Subagent (security-review)`, etc.

The orchestrator substitutes the actual absolute path of the phase's conversation file before injecting.

### Disabled mode

When `conversation_capture.enabled: false`:

- Skip step 5's conversation-file initialization.
- Do NOT inject the subagent-side directive into sandbox prompts.
- Do NOT include `conversation_artifact:` keys in `progress.yaml`.
- Do NOT write any orchestrator-owned entries.

The feature is invisible end-to-end. There is no half-on state.

## Phase Execution Loop

For each phase (in order):

1. **Announce**: Tell the user which phase is starting, which model it will use, and what it will produce. **When conversation capture is enabled**, also append a `phase_start` entry to this phase's `conversation-<phase>.md` summarizing the announcement (phase name + number, model, skill, inputs the sandbox will receive).
2. **Resolve model**: Look up the model for this phase from config (thinking / generation / review).
3. **Gather context**: Read all prior artifacts this phase needs (see Context Accumulation).
4. **Read the skill**: Load `{sda.module_path}/bmad-sda-{phase}/SKILL.md`. If the skill references templates, resolve those through `sda.module_path` as well.
4a. **Phase-specific pre-flight (orchestrator-driven, not delegated):**
    - **If next phase is `ui-mock-wireframe` (Phase 1a)**:
      1. Re-confirm the wireframe source per **UI Mock Sources** → "Re-confirmation after Phase 1 (Groom)".
      2. Branch on `progress.yaml.ui_mock.wireframe_source`:
         - `generate` → proceed to Step 5 with the standard sandbox launch (fidelity flag `wireframe`).
         - `html` → skip Step 5 entirely; ensure the user's HTML is in place under `<feature-dir>/ui-mock.html` (copy now if needed); mark the phase `completed` with `source: user-html` in Step A; proceed to End-of-Phase Protocol.
         - `figma` → skip Step 5; ensure `progress.yaml.ui_mock.figma_url` is set; mark the phase `completed` with `source: figma-url`; proceed to End-of-Phase Protocol.
         - `skip` → skip Step 5; mark the phase `skipped`; proceed to End-of-Phase Protocol.
    - **If next phase is `ui-mock-hifi` (Phase 2a)**:
      1. Ask the hi-fi source prompt per **UI Mock Sources** → Setup-time selection (the hi-fi choice is *always* re-asked here, even if it was set at Setup, because the design output may have changed user intent).
      2. Branch identically to Phase 1a but with fidelity flag `high-fidelity` when source is `generate`.
    - **If next phase is `design` (Phase 2)**: pass `progress.yaml.stacks` (the normalized full stack list) into the sandbox so the design step can identify `stacks_in_scope`. Then run **Source Control — Branch Determination & Creation** → Stage 1 (Determination). Persist the resulting branch name, base branch, and repo list to `progress.yaml.source_control`. Add `proposed_branch_name`, `base_branch`, and `repositories[]` to the inputs the sandbox will receive in Step 5.
    - **If next phase is `tdd` (Phase 6)**: run **Source Control — Branch Determination & Creation** → Stage 2 (Creation). This is a hard gate — the TDD sandbox MUST NOT launch until every repo is either branched or explicitly skipped. Update `progress.yaml.source_control.repos` and `technical-design.md` → `## Source Control` → `Repositories Touched` with the per-repo outcome. Also pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the TDD sandbox iterates per stack.
    - **If next phase is `test-plan`, `task-breakdown`, `scaffold`, `review-tdd`, or `review-code`**: pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the sandbox iterates per stack.
    - **If next phase is `pr-plan` (Phase 8a)**:
      1. Verify Phase 8 (`review-code`) has been completed and `code-review.md` exists. If the Phase 8 verdict was `Block`, refuse to enter 8a and report the blocker to the user. If it was `Request Changes`, prompt the user `[C]ontinue anyway (I'll fix the requested changes after PRs are open) / [A]bort` — `[A]` is the default.
      2. Resolve the `pr:` config block (apply defaults: `provider: github`, `max_loc_per_pr: 400`, `max_files_per_pr: 8`, `target_branch: <conventions.base_branch || "main">`, `title_template: "[{epic}][{task_ids}] {summary}"`, `draft_by_default: false`, `auto_link_jira: true`). Persist the resolved block to `progress.yaml.pr.resolved_config`.
      3. Pass the resolved config, the filtered `source_control.repos` (only `action != skipped`), `stacks_in_scope` + normalized `stacks`, `tasks.md` content, and `code-review.md` content to the Phase 8a sandbox per the design skill's "Inputs (passed by the orchestrator)" list.
    - **If next phase is `pr-create` (Phase 9a)**:
      1. Verify Phase 8a (`pr-plan`) completed with status `completed` (not `skipped`). If 8a was skipped, 9a auto-skips and the orchestrator advances to pipeline completion.
      2. Verify Phase 9 (`jira-sync`) completed with status `completed` (not `skipped`). If `jira-sync` was skipped, prompt the user `[C]ontinue with raw T-NNN IDs in PR titles / [A]bort` — default `[A]`.
      3. Run the GitHub MCP pre-flight: verify `pr.mcp_server` is configured, the server is reachable, and all four required tools (`create_pull_request`, `get_pull_request`, `update_pull_request`, `add_issue_comment`) — or their `pr.mcp_tool_overrides` aliases — are discoverable. If any check fails, abort and tell the user which step failed.
      4. Verify every non-skipped repo's working tree is clean and the feature branch is reachable per `bmad-sda-pr-create/SKILL.md` Step 1.5–1.7. If a repo is dirty, prompt the user to clean it; do NOT proceed.
      5. This phase is **orchestrator-driven**, not sandbox-delegated. The orchestrator executes `bmad-sda-pr-create/SKILL.md` step-by-step using its own `Shell` and `CallMcpTool` tools. Do NOT spawn a Task subagent for 9a.
    - For every other phase, this step is a no-op.
5. **Launch sandbox**: Use the Task tool to spawn an isolated subagent with the skill instructions, config, prior artifacts, and (when conversation capture is enabled) the subagent-side conversation-capture directive — see **What to Pass to Each Sandbox** bullet 6.
6. **Collect output**: When the subagent completes, read the generated artifact from disk.
7. **Track cost**: Record estimated token usage and cost for the phase (see Token Cost Tracking).
8. **Present for review**: Show the user a summary of what was generated, including the model used and phase cost estimate.
    - **Phase 2 special case**: the design subagent produces two artifacts — `technical-design.md` (canonical) and `design-brief.md` (3–5 page reviewer-friendly summary). The orchestrator MUST display the **brief first** as the primary review surface, with the long doc presented as a linked deep-dive (e.g., *"Full engineering spec at `<artifact_dir>/<feature-slug>/technical-design.md` — open it if you need to verify a specific API contract, data-model field, NFR, or §section the brief links to."*). The Approve / Request Changes / Skip / Stop gate in step 9 applies to **both** files atomically — there is no "approve brief but not long doc" path; if the brief drifts from the long doc, the change request must specify which one is wrong (the long doc wins by convention; see `bmad-sda-design/SKILL.md` Step 4g).
9. **Ask for approval** with options: Approve / Request Changes / Skip / Stop. **When conversation capture is enabled**, append an `approval` entry to `conversation-<phase>.md` capturing the user's decision (`Decision: Approve` / `Decision: Request Changes` / `Decision: Skip` / `Decision: Stop`). If the decision is `Request Changes`, immediately follow with a `change_request` entry containing the user's verbatim free-text feedback (use `>` blockquotes).
10. **Handle response**: Update `progress.yaml` and run the **End-of-Phase Protocol** (next section) before iterating to the next phase.
11. **Offer artifact push** (only when `artifacts.enabled: true` in config — see [Artifact Versioning](#artifact-versioning-per-phase-push-to-a-separate-repo) below). Runs after the End-of-Phase Protocol completes, so any back-propagation edits are captured in the same commit.

## End-of-Phase Protocol

**This protocol runs after every phase that produced or modified an artifact** (phases 1, 1a, 2, 2a, 2b, 3, 4, 5, 6, 6a, 7, 8, 8a, 9). Phase 9a (PR Create) is the terminal phase — Step C (Plan-Mode Hand-Off) does not run after it, but Step A (persist) and Step B (back-prop, scoped to `tasks.md` if a slice failed for reasons traceable upstream) still do.

The protocol has two mandatory checkpoints between consecutive phases:

1. **Back-Propagation Review** — explicitly ask the user whether anything in the just-completed phase implies updates to upstream artifacts. Never modify upstream artifacts silently.
2. **Plan-Mode Hand-Off** — before executing the next phase, switch the IDE into Plan Mode so the user reviews and approves the plan for the next phase before any tool calls run.

### Step A. Persist phase outcome and snapshot inputs

1. Update `progress.yaml`:

   ```yaml
   phases:
     <phase>:
       status: completed                    # or skipped, if user picked Skip
       artifact: <path>
       completed_at: <ISO timestamp>
       tokens: { ... }                      # from Step 7
   ```

2. Snapshot the input fingerprint for this phase via the drift CLI:

   ```bash
   node <sda.module_path>/scripts/bmad-drift.mjs snapshot \
     --root <project-root> \
     --feature <feature-slug> \
     --phase <phase>
   ```

   This writes `phases.<phase>.inputs` and `phases.<phase>.inputs_hash` into `<artifact_dir>/<feature-slug>/inputs.json`. The fingerprint is what later phases compare against to detect upstream drift. See **Forward Cascade — Drift Detection** below for the full schema.

   On a `Skip` outcome, do **not** snapshot — a skipped phase has no recorded inputs.

3. **When conversation capture is enabled**, append a `phase_end` entry to `conversation-<phase>.md` as the final action of Step A. The body summarizes:

   ```
   Status: <completed|skipped|stale_review_needed>.
   Artefact: <relative-path-or-N/A> (<line-count> lines).
   Tokens: input <N>, output <N>. Model: <model-id>. Est cost: $<X.XX>.
   ```

   For a `Skip` outcome, write `Status: skipped` and omit the tokens line. The `phase_end` entry is always the last entry written by either writer for that phase run.

### Step B. Back-Propagation Review (explicit, never automatic)

After each phase that produced or modified an artifact, **the orchestrator MUST explicitly prompt the user** about back-propagation. Show the user a structured prompt — do not skip this even if the phase appears to have been a clean refinement of the spec.

For phases 2 and later, the upstream-artifact set is everything earlier in the **Context Accumulation** chain. Common cases worth surfacing:

| Phase that just ran | Common upstream impact to ask about |
|---------------------|-------------------------------------|
| 2 (Technical Design) | Constraints, NFRs, or scope details discovered during design that the **feature spec** does not state. |
| 2a (UI Mock High-Fidelity) | Flows or states the mock revealed that **feature spec** / **technical design** missed. |
| 2b (Security Review) | Mitigations or hardening rules that should be lifted into **feature spec §11** as accepted callout resolutions, or into **technical design** as binding constraints. AI-driven features: prompt edits to be lifted into `prompt.md`. |
| 3 (User Flows) | Error states or branches that the **feature spec** did not enumerate. |
| 4 (Test Plan) | Edge cases or boundary conditions that the **feature spec** / **technical design** assumed away. |
| 5 (Task Breakdown) | Risks, dependencies, or sequencing constraints that the **technical design** glossed over. |
| 6 (TDD) | Contract-level inconsistencies in the **technical design** revealed by writing tests against it. |
| 6a (Review TDD) | Reviewer-flagged ambiguities that are really upstream gaps. |
| 7 (Scaffold) | Implementation realities that contradict the **technical design** (e.g., chosen library APIs differ from the design's pseudo-code). |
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
  2. Run the drift detector to find every completed downstream phase that consumed the previous version of any modified artifact:

     ```bash
     node <sda.module_path>/scripts/bmad-drift.mjs check \
       --root <project-root> --feature <feature-slug> --json
     ```

     The JSON output includes a `stale` array `[{ phase, changed_inputs: [...] }]`. The orchestrator MUST present this verbatim — do not paraphrase the changed-inputs list, since the user uses it to judge severity per phase.

  3. Ask the user, one prompt:

     ```
     The following completed phases consumed the previous version of <artifact>:
       - <phase-1>   (changed: <files>)
       - <phase-2>   (changed: <files>)

     Mark them stale (re-run when we next reach them), or leave as-is?
       [A] Mark all stale
       [S] Mark a subset (you pick)
       [N] Leave all as-is — accept the drift
     ```

     Honor the answer in `progress.yaml`: set `status: stale_review_needed` for the phases the user marked stale; leave the others' `status: completed` unchanged. Record the chosen stale phases inside the matching `back_propagation.upstream_edits` entry under `stale_phases:`.

  4. When a phase later re-runs (because the user accepted the next-phase plan or chose to address a stale phase first), Step A's `snapshot` call automatically refreshes that phase's `inputs.json` entry so the drift cascade self-heals.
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
   - **Skill**: `bmad-sda-<phase>` and the path to its `SKILL.md`.
   - **Model**: which of `models.thinking` / `models.generation` / `models.review` will be used.
   - **Inputs**: the artifacts that will be passed to the sandbox (resolved via Context Accumulation).
   - **Output**: the artifact the sandbox will write and where.
   - **Approval gate**: reminder that the phase will end with the standard Approve / Request Changes / Skip / Stop prompt.
   - **Stale phases** (if any from Step B): list any phases marked `stale_review_needed` and confirm whether the user wants to re-run them now or continue with the natural order.
   - **Source control** (only when the next phase is `design` (Phase 2) or `tdd` (Phase 6)): include the relevant stage of **Source Control — Branch Determination & Creation** in the plan:
     - Before `design`: show the computed `proposed_branch_name`, the resolved `base_branch`, and the discovered `repositories[]`. Let the user override the name, the base, or the repo list before the design sandbox runs.
     - Before `tdd`: show the locked `source_control.branch` from `progress.yaml`, the `base_branch`, and the repos that will be branched. Warn the user that the next thing to run is `git fetch` + `git checkout -b` in each repo (Stage 2). This is the user's last chance to back out before any repo state is touched.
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

## Forward Cascade — Drift Detection

The orchestrator detects when an upstream artifact has been edited (whether by back-propagation in Step B, by the user editing files directly, or in a prior session) and surfaces every completed downstream phase that consumed the old version as **stale**. This is the forward cascade companion to back-propagation: backward edits are proposal-only and human-approved, but their forward impact is detected automatically.

### Storage

`<artifact_dir>/<feature-slug>/inputs.json` stores per-phase fingerprints. The file is machine-managed — written by `scripts/bmad-drift.mjs`, read by the orchestrator. Schema:

```json
{
  "version": 1,
  "feature": "<slug>",
  "phases": {
    "design": {
      "inputs": {
        "feature-spec.md": "sha256:abc...",
        "prompt.md": "sha256:def..."
      },
      "inputs_hash": "sha256:xyz...",
      "snapshot_at": "2026-04-27T19:00:00Z",
      "ai_driven": true,
      "missing_inputs": []
    }
  }
}
```

`inputs_hash` is the aggregate SHA-256 of `{path: hash, ...}` for that phase's input set. `inputs` is kept alongside so the user can see *which* file changed, not just that something did.

### Scope (v1)

- **Hashed**: every markdown artifact in `Context Accumulation` and `prompt.md` when `ai_driven: true`.
- **Not hashed**: `.sdlc/config.yaml`, `ui-mock.html`, source / test directories. Config edits never raise drift; UI mocks are render artifacts; source/test trees are still gated by the orchestrator's normal approval flow on phases 6 / 6a / 7 / 8.
- **Not tracked**: SKILL.md content. Updating a phase's skill is a tooling change, not artifact drift; if a skill update meaningfully changes outputs, re-run the affected phase manually.
- **Not tracked**: conversation files (`conversation-<phase>.md`). They document the run; they do not drive it. Editing one never invalidates a downstream phase. See **Conversation Capture**.

### CLI

```bash
node <sda.module_path>/scripts/bmad-drift.mjs snapshot     --root <project-root> --feature <slug> --phase <phase> [--ai-driven]
node <sda.module_path>/scripts/bmad-drift.mjs snapshot-all --root <project-root> --feature <slug> [--ai-driven]
node <sda.module_path>/scripts/bmad-drift.mjs check        --root <project-root> --feature <slug> [--json]
node <sda.module_path>/scripts/bmad-drift.mjs impact       --root <project-root> --feature <slug> --artifact <relative-path> [--json]
node <sda.module_path>/scripts/bmad-drift.mjs list-inputs  --phase <phase> [--ai-driven]
```

The script auto-detects `ai_driven` by checking for `prompt.md` in the feature directory; pass `--ai-driven` to override (useful when re-checking historical state).

### When the orchestrator invokes it

| Trigger | Command | Why |
|---------|---------|-----|
| End of Step A (every artifact-producing phase) | `snapshot --phase <just-completed>` | Records the fingerprint that future drift checks compare against. |
| Step B branch [Y] (after applying upstream edits) | `check --json` | Lists every completed downstream phase the edit invalidated. The orchestrator presents this verbatim. |
| Setup step 7 (every resume that has completed phases) | `check --json` | Catches edits made outside the orchestrator (e.g., user opened the file in their editor between sessions). |
| When a previously-stale phase re-runs | `snapshot --phase <that-phase>` | Refreshes the fingerprint and clears that phase's drift. The cascade self-heals as phases re-run. |

### Stale-state semantics

A phase has three drift states, all visible in `progress.yaml.phases.<phase>.status`:

- **`completed`** — phase has run AND its `inputs_hash` matches current upstream content. Skipping it on resume is safe.
- **`stale_review_needed`** — phase has run but its `inputs_hash` no longer matches. The orchestrator MUST re-prompt the user before the next phase runs (it may be safe drift, or it may invalidate downstream work). Re-running clears this back to `completed`.
- **`pending` / `skipped` / `in_progress`** — pre-existing statuses, unchanged by drift detection.

### What the orchestrator must NOT do

- Auto-rerun stale phases without user confirmation. Drift detection lists; humans decide.
- Treat *unrecorded* completed phases (i.e. completed but no `inputs.json` entry, e.g. completed in a previous SDA version) as drift. The orchestrator should backfill snapshots silently the next time the user reaches a relevant decision point and surface them in the resume prompt for transparency.
- Hash files outside the documented scope. If you find yourself wanting to track config or source-tree edits, that's a v2 design conversation, not a quick patch.

## Source Control — Branch Determination & Creation

Every feature lives on a dedicated branch in every repository it touches. The orchestrator handles this in two stages — **determination** at the start of Phase 2 (Technical Design), and **creation** in a pre-flight step immediately before Phase 6 (TDD). All git is run by the orchestrator itself; the design sandbox is read-only with respect to source control.

### Stage 1 — Determination (start of Phase 2)

The orchestrator computes the source-control plan *before* launching the design sandbox, and passes the plan into the sandbox as inputs. The plan has three parts:

1. **Branch name**
   - If `jira.epic_key` is set in `.sdlc/config.yaml` (or has been provided mid-pipeline and persisted in `progress.yaml.jira.epic_key`):
     - `proposed_branch_name = "feature/" + <EPIC-KEY> + "-" + <feature-slug>`
   - Otherwise:
     - `proposed_branch_name = "feature/" + <feature-slug>`
   - **Sanitize**: lowercase the EPIC key segment; replace every character that does not match `[a-z0-9._/-]` with `-`; collapse runs of `-` to a single `-`; trim leading/trailing `-`, `.`, or `/`; reject names ending in `.lock` or containing `..` or `@{`.
   - **Validate**: run `git check-ref-format --branch <proposed_branch_name>` (in any one repo); abort Stage 1 if it fails and ask the user to either pick a different EPIC key or rename the feature slug.

2. **Base branch**
   - Read `conventions.base_branch` from `.sdlc/config.yaml`. Default to `main` if unset.

3. **Repositories**
   - Auto-discover from the **normalized stack list** in `progress.yaml.stacks` (see **Stack Resolution & Multi-Stack Handling**): for every entry in `stacks.backends[]` and `stacks.frontends[]`, take each path in that entry's `source_dirs` plus its `test_dir`, resolve against the project root, then walk upward until a `.git` directory (or `.git` file pointing at a worktree) is found. Record that ancestor as a repo root.
   - Also include `e2e.test_dir` (when set) in the walk.
   - Merge: append every entry from `conventions.repos` (resolved against the project root). De-duplicate by canonical absolute path.
   - **Record the stack→repo mapping**: for each repo root, populate `progress.yaml.source_control.repos[<root>].stacks` with the names of every normalized stack whose directories landed in that repo. This is later used by the per-repo skip rule (a skipped repo silently drops the stacks that live in it).
   - If the resulting list is **empty**, the configuration is broken — abort Stage 1 and ask the user to either populate at least one stack's `source_dirs` / `test_dir` or set `conventions.repos`.

The orchestrator then:

- Persists the plan to `progress.yaml`:

  ```yaml
  source_control:
    branch: <proposed_branch_name>
    base_branch: <base_branch>
    determined_at: <ISO timestamp>
    created_at: null
    repos: {}            # one entry will be added per repo during Stage 2
  ```

- Passes `proposed_branch_name`, `base_branch`, and `repositories[]` (the resolved repo paths) into the Phase 2 design sandbox as additional inputs (see **Context Accumulation** — Phase 2).

The design sandbox renders these values into the `## Source Control` section of `technical-design.md` (see `bmad-sda-design/SKILL.md` Step 4e). The sandbox MUST NOT run `git`; it MUST NOT modify the branch name.

If the user, during Phase 2's back-propagation review (End-of-Phase Protocol Step B), requests a different branch name, the orchestrator updates `progress.yaml.source_control.branch`, re-runs the validation, and amends the `## Source Control` section of `technical-design.md` in place. Stage 2 always uses whatever is in `progress.yaml.source_control.branch` at the moment it runs.

### Stage 2 — Creation (pre-Phase-6, before any code is written)

Immediately before the orchestrator launches the Phase 6 (TDD) sandbox — i.e. after the Plan-Mode Hand-Off for Phase 5 (Task Breakdown) has been confirmed by the user, and before Step 5 (Launch sandbox) of the Phase Execution Loop for Phase 6 — the orchestrator runs the following routine. **Phase 6 MUST NOT be launched until this routine succeeds for every repo, or the user explicitly chose to skip a repo.**

For each repo `R` in `progress.yaml.source_control.repos` (resolved from Stage 1), in deterministic order:

1. **Working-tree check.** Run `git -C <R> status --porcelain`. If the output is non-empty (uncommitted changes, untracked files), prompt the user:

   ```
   Repository <R> has uncommitted changes:

   <verbatim porcelain output, capped at 50 lines>

   Options:
     [C] Checkout the existing feature branch (or create it) on top of these changes — keeps your edits, branch will carry them.
     [R] Rename — let me give a different branch name for this repo only.
     [S] Skip this repo — no branch will be created here; Phase 6 / 7 will skip writes to it.
     [A] Abort — stop the pipeline so I can stash / commit / discard manually.
   ```

   Honor the answer. `[A]` halts the pipeline (state is preserved in `progress.yaml`). `[S]` records `action: skipped` for `R` and continues.

2. **Update the base branch.** If the user did not pick `[S]`:
   ```bash
   git -C <R> fetch origin <base_branch>
   ```
   If `origin` does not exist or `<base_branch>` is unknown on `origin`, prompt the user — do not silently fall back to a local-only base. The four-option prompt above re-applies (`[C]/[R]/[S]/[A]`).

3. **Branch existence check.** Run `git -C <R> rev-parse --verify --quiet refs/heads/<branch>`.
   - **Exit 0 (branch exists locally)** → prompt:
     ```
     Branch <branch> already exists in <R>.

     Options:
       [C] Checkout the existing branch (no rebase; use it as-is).
       [R] Rename — pick a different branch name for this repo only.
       [S] Skip this repo.
       [A] Abort.
     ```
   - **Exit non-zero** → check the remote: `git -C <R> ls-remote --exit-code --heads origin <branch>`.
     - If the remote branch exists, prompt the same `[C]/[R]/[S]/[A]` set (treating `[C]` as "fetch and check out the remote branch").
     - Otherwise the branch is genuinely new; proceed to step 4.

4. **Create or check out the branch.** The exact command depends on which path step 3 ended on:
   - **Brand-new branch** (step 3 exit non-zero AND remote has no such branch):
     ```bash
     git -C <R> checkout -b <branch> origin/<base_branch>
     ```
     Records `action: created`.
   - **User picked `[C]` and the branch exists locally**:
     ```bash
     git -C <R> checkout <branch>
     ```
     Records `action: checked_out`. Do NOT use `-B` — that would reset the existing branch to the base and destroy commits.
   - **User picked `[C]` and the branch exists only on the remote**:
     ```bash
     git -C <R> fetch origin <branch>:<branch>
     git -C <R> checkout <branch>
     ```
     Records `action: checked_out`.
   - **User picked `[R]`**: re-enter step 3 with the new name (handled in step 6 below). When this re-entry succeeds, the recorded action becomes `renamed` (not `created`), even though the underlying git call is `checkout -b`.

5. **Record the outcome.** Run `git -C <R> rev-parse HEAD` to capture the base SHA, then append an entry under `progress.yaml.source_control.repos`:

   ```yaml
   /abs/path/to/<R>:
     action: <created | checked_out | renamed | skipped>
     branch: <final branch name for this repo>
     base_ref: <base_branch>@<sha>
     created_at: <ISO timestamp>
   ```

   Also overwrite the matching row in `technical-design.md` → `## Source Control` → `Repositories Touched` table's `Pre-TDD Action` column with the same `action` value, and replace the literal string `pending — set by orchestrator` in the `Created At (Phase 6 pre-flight)` field with the ISO timestamp of the **first** successful creation across the repo set (only on the first repo processed — subsequent repos do not touch this field).

6. **`[R]` rename behavior.** If the user picked `[R]`, ask for the replacement branch name, run `git check-ref-format --branch` on it, and re-enter step 3 for this repo only. Renames are recorded per-repo in `progress.yaml.source_control.repos[<R>].branch` — they do NOT mutate the top-level `source_control.branch`, because every other repo still uses the canonical name. The renamed value also shows up in the `Repositories Touched` table.

7. **`[S]` skip behavior.** Mark `action: skipped` for `R`. Phases 6, 7, and 8 MUST detect this and refuse to write to source/test directories under `R`. If every repo is skipped, abort the pipeline — there is no work to commit.

### What downstream phases consume

- **Phase 6 (TDD)**: writes test files only to repos with `action != skipped`. Tests are written on whatever branch the orchestrator placed each repo on; the orchestrator does NOT commit on the sandbox's behalf — the human reviews and commits during the standard approval gate.
- **Phase 7 (Scaffold)**: same rule as Phase 6 — write only to repos that successfully got a branch.
- **Phase 8 (Review Code)**: review only the diffs on the feature branch in each non-skipped repo (e.g., `git -C <R> diff origin/<base_branch>...<branch>`).
- **Phase 9 (Jira Sync)**: `jira-sync.md` MUST cite `source_control.branch` (and per-repo renames, if any) in the registry header so reviewers can trace tasks → branch → PRs.

### Resume across sessions

If the user resumes mid-pipeline and `progress.yaml.source_control.branch` is set but `progress.yaml.source_control.repos` is empty (i.e. Stage 1 completed but Stage 2 didn't), the orchestrator re-runs Stage 2 from scratch before continuing. It does NOT re-derive the branch name — once Stage 1 sets it, the name is sticky for the run.

## Artifact Versioning (per-phase push to a separate repo)

When `artifacts.enabled: true` in `.sdlc/config.yaml`, the orchestrator offers to push the just-approved artifact to a versioned ledger repo (default: [`highspot/bmad-sdlc-artifacts`](https://github.com/highspot/bmad-sdlc-artifacts)) after every phase. The ledger is a regular GitHub repo with branches that mirror the source feature branch and tags of the form `artifacts/<project>/<feature>/vMAJOR.MINOR.PATCH` cut on merge to `main` by a GitHub Action. See `resources/config-schema.md` for the full `artifacts:` config and the extended `progress.yaml` fields.

### Step 11. Offer artifact push

Insert this step at the end of the Phase Execution Loop, after the user's approval has been recorded.

1. **Skip when disabled**: If `artifacts.enabled` is missing or `false`, do nothing. The pipeline behaves exactly as before.
2. **Skip when session prompt is muted**: If `progress.yaml -> artifacts.session_prompt_disabled` is `true` (the user picked `never` earlier), do nothing.
3. **First push of the run**: Before the first push, run `node {sda.module_path}/scripts/sync-artifacts.mjs init --feature <slug>` to clone the ledger and create the branch. This is idempotent.
4. **Print a one-line preview**:

   ```
   Phase '<phase>' approved. Push <comma-separated changed files> to <repo>@<branch>?
   ```

5. **Prompt** with the four options (default = `artifacts.default_answer`, usually `Y`):

   ```
   [Y] push now    [n] skip this push    [later] queue for next   [never] mute for the session
   ```

   When `artifacts.prompt_after_each_phase: false`, skip the prompt and apply `push_on.<verdict>` from config (auto-push mode used in CI).

6. **Handle the answer**:

   | Answer | Action |
   |---|---|
   | `Y` | Run `sync-artifacts.mjs push --feature <slug> --phase <name> --verdict <approve\|wip\|skip\|stop>`. The helper writes a follow-up commit that pins `phases.<name>.artifact_commit` in `progress.yaml` so `fetch --version phase:<name>` resolves at any future tag. |
   | `n` | Record `phases.<name>.push_decision: n` in `progress.yaml` and continue. The orchestrator will ask again next phase. |
   | `later` | Append `<phase>` to `progress.yaml -> artifacts.pending_push_queue` and record `push_decision: later`. The next phase's prompt offers `flush queue (N phases)` as a sub-option that runs `sync-artifacts.mjs push-pending --feature <slug>`. |
   | `never` | Set `progress.yaml -> artifacts.session_prompt_disabled: true`. Stop prompting for the rest of this run. The user can resume by setting it back to `false` or running `node {sda.module_path}/scripts/sync-artifacts.mjs push --feature <slug> --phase <name>` manually. |

7. **Display the resolved commit SHA** (truncated, 7 chars) on success. The pin is also visible in the updated `progress.yaml`.

### After SDLC complete (Phase 9)

When the pipeline finishes (Phase 9 done or explicitly skipped):

1. If `progress.yaml -> artifacts.pending_push_queue` is non-empty, offer: `Flush <N> queued phases as a single commit before completing? [Y/n]`. On `Y` run `sync-artifacts.mjs push-pending --feature <slug>`.
2. If `artifacts.pr_on_complete: true` (default), prompt: `Open PR feature -> <default_branch> in the artifacts repo? [Y/n]`. On `Y` run `sync-artifacts.mjs complete --feature <slug>`.
3. The merge of that PR triggers the artifacts repo's GitHub Action which cuts `artifacts/<project>/<feature>/vMAJOR.MINOR.PATCH`, moves the `latest` alias, and regenerates `<project>/.index.json`.

### Resume / hydrate from remote

If the user runs the orchestrator on a feature whose `.sdlc/<feature-slug>/` directory is missing locally but exists in the artifacts repo (e.g., a teammate's branch picked up on a fresh machine), offer:

```
Local artifact dir for '<feature>' is missing. Hydrate from <repo>@<branch>? [Y/n]
```

On `Y`, run `node {sda.module_path}/scripts/sync-artifacts.mjs fetch --feature <slug> --version branch:<branch> --dest <artifact_dir>/<slug>`. Then read `progress.yaml` and resume from the first non-completed phase.

### Consumer commands (anyone can run these)

- `sync-artifacts list` — table of all features in the project + their latest released version (reads `<project>/.index.json` from the artifacts repo's `main`).
- `sync-artifacts versions --feature <slug>` — list every released tag plus the in-flight branch HEAD.
- `sync-artifacts fetch --feature <slug> [--version latest|vX.Y.Z|<sha>|branch:<n>|phase:<name>]` — download artifacts into `--dest` (default `.sdlc/<feature>/`).
- `sync-artifacts show --feature <slug> --artifact <file> [--version ...]` — print one file at a specific version to stdout.
- `sync-artifacts checkout --feature <slug> --version <sel>` — alias for `fetch` that writes into `.sdlc/<feature>/`.

These do NOT modify the artifacts repo.

## Jira Integration & EPIC-Driven Workflow

The SDLC pipeline can start from any source — a loose idea, a local spec, a conversation. Jira linking is NOT required to begin work. However, **SDLC completion requires that all deliverables (tasks, test cases) are synced to Jira under an EPIC.**

### EPIC Key — When to Ask

The orchestrator prompts the user for a Jira EPIC key at two natural moments:

1. **After Phase 5 (Task Breakdown) approval** — Offer: *"Tasks and test cases are ready. Would you like to provide a Jira EPIC key to sync them now, or continue and sync later?"*
2. **After Phase 8 (Review Code) approval** — If no EPIC has been set yet, require it: *"All phases are complete. To mark SDLC as done, please provide the Jira EPIC key to link all deliverables."*

The user can also provide the EPIC key at any time by saying "link to EPIC" or "set EPIC KEY-123". If `jira.epic_key` is already set in `.sdlc/config.yaml`, use it without prompting.

### Phase 9: Jira Sync

This phase runs after the user provides an EPIC key (either mid-pipeline or at the end). It is orchestrator-driven — no separate skill file is needed.

**Step 1: Validate EPIC**
- Use `get_issue` MCP tool to read the EPIC and verify it exists and is of type "Epic"
- Extract the EPIC's project key, summary, and status
- Store `jira.epic_key` in `progress.yaml`

**Step 2: Create Implementation Tasks**
- For each task in `tasks.md`, use `create_issue` to create a Jira issue:
  - `project`: from `jira.project_key` (or extracted from EPIC key)
  - `issueType`: from `jira.issue_defaults.task_type` (default: `"Task"`)
  - `summary`: `"[TASK-<id>] <task title>"`
  - `description`: Structured content including:
    - Acceptance criteria (from tasks.md)
    - Complexity estimate
    - Dependencies
    - Referenced test cases
    - File paths to modify/create
    - Link to EPIC: `"Part of EPIC: <epic_key>"`
    - **PR plan reference** (when `progress.yaml.pr_plan.prs` is non-empty): for every `pr_plan.prs[]` entry whose `related_tasks` includes this task, append a line `"Delivered in <PR.id> of <total> (see pr-plan.md)"`. Phase 9a (PR Create) later posts a follow-up comment on each Jira task with the actual PR URL once the PR is open.
- Use `add_comment` on each created issue: `"[AI-SDLC] Task created by <user> during task breakdown phase for feature: <feature-slug>"`
- Use `add_comment` on the EPIC: `"[AI-SDLC] <user> linked <N> implementation tasks from SDLC pipeline for feature: <feature-slug>"`
- **Populate `progress.yaml.jira-sync.tasks`** with a `T-NNN → Jira-key` map so Phase 9a can interpolate Jira keys into PR titles without re-querying Jira.

**Step 3: Create Zephyr Test Cases (when `e2e.zephyr.enabled`)**
- For each ZTC-<NNN> in `test-plan.md`, use `create_issue`:
  - `project`: from `e2e.zephyr.project_key` (falls back to `jira.project_key`)
  - `issueType`: from `jira.issue_defaults.test_type` (default: `"Test"`)
  - `summary`: `"[ZTC-<NNN>] <Test Case Title>"`
  - `description`: Zephyr-formatted content (objective, preconditions, steps, postconditions, traceability) — see test-plan SKILL.md Step 9a for the exact format
  - Include EPIC reference in traceability section
- Use `add_comment` on each created test issue: `"[AI-SDLC] Zephyr test case created by <user> during test plan phase for feature: <feature-slug>"`
- Use `add_comment` on the EPIC: `"[AI-SDLC] <user> linked <N> Zephyr test cases from SDLC pipeline for feature: <feature-slug>"`

**Step 4: Write Jira Sync Registry**
- Write `jira-sync.md` to the feature artifact directory with full traceability:

```markdown
# Jira Sync Registry — <Feature Name>

| Field | Value |
|:------|:------|
| **EPIC** | <epic_key> — <epic_summary> |
| **Synced At** | <timestamp> |
| **Synced By** | <user> |

## Implementation Tasks

| Local ID | Jira Key | Title | Complexity | Status |
|----------|----------|-------|-----------|--------|
| TASK-001 | PROJ-456 | ... | M | Open |

## Zephyr Test Cases

| ZTC ID | Jira Key | Title | Priority | Automation | Playwright File |
|--------|----------|-------|----------|-----------|-----------------|
| ZTC-001 | QA-789 | ... | P0 | Automated — Playwright | e2e/tests/... |

## Traceability

| Requirement | Tasks | Test Cases | Zephyr Tests |
|-------------|-------|-----------|--------------|
| R-001 | PROJ-456 | TC-001 | QA-789 |
```

**Step 5: Update Progress**
- Update `progress.yaml` with `jira-sync` phase details (epic_key, tasks_created, tests_created, synced_at)
- Update the Zephyr Test Case Registry in `test-plan.md` with the actual Jira keys

**Step 6: PR-URL back-reference (deferred to Phase 9a)**
- Phase 9 does NOT post PR URLs onto Jira tasks — the PRs do not exist yet. Phase 9a (PR Create) reads `progress.yaml.jira-sync.tasks` (the T-NNN → Jira-key map) and uses the Jira MCP's `add_comment` tool to append `"[AI-SDLC] Pull request opened: <PR url> (slice <PR.id>)"` to each task whose `T-NNN` appears in that PR's `related_tasks`. See `bmad-sda-pr-create/SKILL.md` Step 6.
- If Phase 9a is skipped or fails, the Jira tasks retain only the "Delivered in PR-XX of N" forward reference written in Step 2; the back-reference comment is best-effort and never blocks the pipeline.

### Pull Request Integration

The pipeline ends with two PR-focused sub-phases, both optional but recommended:

- **Phase 8a (PR Plan)** — runs *before* Jira Sync. Produces `pr-plan.md`: a byte-sized split of the feature's diff into independent PR slices. Phase 9 (Jira Sync) uses the plan to add `"Delivered in <PR-id> of <N>"` references to each Jira task (Step 2 above).
- **Phase 9a (PR Create)** — runs *after* Jira Sync, as the final delivery step. Reads `pr-plan.md` + `progress.yaml.jira-sync.tasks`, creates one sub-branch per slice off `pr.target_branch`, pushes, and opens one PR per slice via the configured GitHub MCP. Records URLs in `pr-sync.md` and back-posts each URL onto its related Jira tasks (Step 6 above).

See `bmad-sda-pr-plan/SKILL.md` and `bmad-sda-pr-create/SKILL.md` for the per-phase mechanics. Configuration lives under the `pr:` block in `.sdlc/config.yaml` (see `resources/config-schema.md`).

### Zephyr / Playwright Integration

When `e2e.zephyr.enabled: true` in config, the orchestrator handles additional steps within the existing phases:

**During Phase 4 (Test Plan):**
- The test plan sandbox creates Zephyr-formatted E2E test cases (ZTC-XXX) in the test plan artifact
- Jira creation is deferred to Phase 9 (Jira Sync) — NOT done immediately after test plan approval

**During Phase 6 (TDD):**
- The TDD sandbox reads the Zephyr test cases from the test plan and generates Playwright test files at `<e2e.test_dir>/<feature-slug>/`
- Playwright files are included in the files list passed to Phase 6a (Review TDD)

**During Phase 6a (Review TDD) and Phase 8 (Review Code):**
- Playwright test files are reviewed alongside unit and integration tests
- The reviewer verifies that each ZTC has a corresponding Playwright `test()` block

## UI Mock Sources (Phases 1a and 2a)

The two UI mock phases are **optional** and have four valid sources. The user chooses per-phase — wireframe and hi-fi are independent decisions. The chosen source is persisted in `progress.yaml.ui_mock.{wireframe_source, hifi_source}` and consumed by Phase 2 (Design), Phase 2a, Phase 2b (Security Review), and Phase 3 (User Flows).

### The four sources

| Source | What it means | Skill invoked? | Artifact produced |
|--------|---------------|----------------|-------------------|
| `generate` | Run `bmad-sda-ui-mock` to synthesize an HTML mock from the spec (and design, for hi-fi) | Yes — `bmad-sda-ui-mock` with `fidelity: wireframe` or `high-fidelity` | `<feature-dir>/ui-mock.html` |
| `html` | The user provides their own HTML mock file | No | `<feature-dir>/ui-mock.html` (copied from user path) **or** `progress.yaml.ui_mock.html_path` (when `ui_mock.import_mode: link`) |
| `figma` | The user provides a Figma URL as the UX reference | No | `progress.yaml.ui_mock.figma_url`; downstream phases use a Figma MCP locally if one is installed |
| `skip` | No UI mock for this phase | No | None — `progress.yaml.phases.ui-mock-*.status: skipped` |

### Setup-time selection

During Setup (step 7), the orchestrator captures the user's choice for both phases up-front:

1. If `ui_mock.default_wireframe_source` is set in `.sdlc/config.yaml`, use it as the wireframe choice without prompting; otherwise present:

   ```
   Wireframe (Phase 1a) — how should the UX reference be captured?
     [G] Generate a wireframe mock with bmad-sda-ui-mock
     [H] I'll provide a local HTML file
     [F] I'll provide a Figma URL
     [S] Skip — no wireframe needed for this feature
   ```

2. Same prompt with `default_hifi_source` → high-fidelity (Phase 2a):

   ```
   High-Fidelity Mock (Phase 2a) — how should the final UX reference be captured?
     [G] Generate a high-fidelity mock with bmad-sda-ui-mock
     [H] I'll provide a local HTML file
     [F] I'll provide a Figma URL
     [S] Skip — design alone is sufficient
   ```

3. **If the user picked `[H]`** for either phase: ask for an absolute path to the HTML file. Validate the file exists and is readable. Then, per `ui_mock.import_mode` (default `copy`):
   - `copy`: copy the file to `<feature-dir>/ui-mock.html` (or `<feature-dir>/ui-mock-wireframe.html` / `<feature-dir>/ui-mock-hifi.html` if both phases will store their own copy). Record the relative path in `progress.yaml.ui_mock.html_path`.
   - `link`: record only the absolute path in `progress.yaml.ui_mock.html_path` without copying. Document in the feature directory that the file is external.

4. **If the user picked `[F]`** for either phase: ask for the Figma URL. Validate it parses as a URL. Store in `progress.yaml.ui_mock.figma_url`. Warn the user if no Figma MCP is currently installed — downstream phases will fall back to the URL only.

### Re-confirmation after Phase 1 (Groom)

After Phase 1 (Groom) approval and before Phase 1a runs, the orchestrator re-asks for the wireframe choice — the groom output may have changed what the user wants:

```
Phase 1 complete. At Setup you picked <wireframe_source> for the wireframe.
Stick with that, or change?
  [K] Keep <wireframe_source>
  [G] / [H] / [F] / [S] — change to this source instead
```

The re-confirmation is informational only — it never lifts a previous skill into the run. If the user changes from `generate` to `html`, the orchestrator asks for the path now. If the user changes from `html` to `generate`, the previously copied HTML is left in place but unused.

The high-fidelity choice is **not** re-confirmed at this point — it gets its own re-confirmation prompt immediately before Phase 2a (after Phase 2 approval).

### Per-phase execution

For each UI mock phase, the orchestrator dispatches based on the chosen source:

| Choice | Action |
|--------|--------|
| `generate` | Standard Phase Execution Loop: launch `bmad-sda-ui-mock` sandbox with the appropriate fidelity flag and inputs. Approval gate runs as normal. |
| `html` | No sandbox. The orchestrator confirms the file is in place, marks the phase `status: completed`, records `source: user-html` in `progress.yaml.phases.ui-mock-*`, and presents the file to the user for visual confirmation before continuing. |
| `figma` | No sandbox. The orchestrator confirms `progress.yaml.ui_mock.figma_url` is set, marks the phase `status: completed`, records `source: figma-url`, and pastes the URL into the conversation file so reviewers can open it. |
| `skip` | No sandbox. The orchestrator marks the phase `status: skipped` and continues. No `ui-mock.html` is created. |

Regardless of source, the phase still runs the **End-of-Phase Protocol** (Step A persist + Step B back-prop review + Step C plan-mode hand-off). For `skip`, Step A still snapshots inputs (an empty set) so the drift detector knows the phase was deliberately skipped.

### Downstream consumption

- **Phase 2 (Design)** and **Phase 2a (UI Mock Hi-Fi if generate)** receive:
  - `ui-mock.html` content when `wireframe_source: generate` or `html`
  - the figma URL when `wireframe_source: figma`
  - no UX reference when `wireframe_source: skip`
- **Phase 2b (Security Review)** sees the same artifact set (so it can flag e.g. exposed admin URLs in a user-provided HTML mock).
- **Phase 3 (User Flows)** uses the UX reference (HTML / Figma URL) as a flow source-of-truth when available.

In every prompt that previously read `ui-mock.html` unconditionally, downstream sandboxes MUST now branch on `progress.yaml.ui_mock.wireframe_source` / `hifi_source` and pull either the HTML, the Figma URL, or neither.

## Review Phases (2b, 6a, and 8)

These use `models.review` — a separate model from both thinking and generation — to provide an independent review perspective.

**Phase 2b — Security Review (after Technical Design / UI Mock High-Fidelity):**
1. Read `models.review` from config. If not set, ask the user.
2. Gather `feature-spec.md` (including the §11 **Security Challenge & Callouts** from groom), `technical-design.md` (NOT `design-brief.md` — the brief is review-only and is never an input to a downstream phase), `ui-mock.html` (if present), and `prompt.md` (if `ai_driven: true`).
3. Launch a sandboxed subagent with `bmad-sda-security-review` SKILL.md and all context. The subagent runs in **readonly mode** using the review model.
4. The subagent MUST **resolve or explicitly waive every `SC-NNN` groom callout** in its findings table (concern → finding ID → resolution).
5. Present the verdict (Approve / Request Changes / Block), top findings, the resolution status of each groom callout, and the explicit hand-off notes for downstream phases (user flows, test plan, TDD, scaffold, code review).
6. If **Block** or **Request Changes** with high-severity findings, the user may re-run Phase 2 (design) with the security feedback before proceeding. For AI-driven features, this typically includes refining `prompt.md` (system prompt, untrusted-content wrapping, tool definitions, refusal rules).
7. Once approved, the orchestrator passes `security-review.md` (especially the **Hand-Off Notes** section) and the *hardened* `prompt.md` into every subsequent phase.

**Phase 6a (Review TDD) and Phase 8 (Review Code):**
1. Read `models.review` from config. If not set, ask the user.
2. Gather all prior artifacts plus the files to review (test files for 6a, source files for 8).
3. Launch a sandboxed subagent with `bmad-sda-code-review` SKILL.md, scope (`tdd` or `scaffold`), and all context.
4. The subagent runs in **readonly mode** using the review model. The reviewer MUST consult `security-review.md` and explicitly call out security findings (traditional + AI / LLM) in its report (see `bmad-sda-code-review` Step 4 / Step 5).
5. Present the verdict and findings. If "Request Changes" or "Block", the user may re-run the prior phase.

## Context Accumulation

Each phase reads all prior completed artifacts. The orchestrator assembles this context and passes it into the sandbox.

> **`prompt.md` propagation**: when groom flags the feature as `ai_driven: true`, `prompt.md` is written to the artifact directory and **MUST be passed forward to every downstream phase** alongside the other artifacts. When `ai_driven: false`, `prompt.md` does not exist and is omitted from the context.
>
> **Groom security callouts**: the "Security Challenge & Callouts" section in `feature-spec.md` (groom Step 3d) is a *non-blocking* triage. The orchestrator MUST surface these callouts to the user when phase 2b (Security Review) starts, and the security-review subagent MUST resolve each callout (or explicitly waive it) in its findings table.

- Phase 1 (groom): `.sdlc/config.yaml` only
- Phase 1a (ui-mock wireframe): **only runs when `progress.yaml.ui_mock.wireframe_source == "generate"`** — in that case config + `feature-spec.md` + fidelity flag `wireframe`. For the other three sources (`html` / `figma` / `skip`) the phase is orchestrator-only, not sandboxed; see **UI Mock Sources**.
- Phase 2 (design): config + `feature-spec.md` + `prompt.md` (if `ai_driven`) + **source-control plan** (`proposed_branch_name`, `base_branch`, `repositories[]`) computed by the orchestrator per **Source Control — Branch Determination & Creation** → Stage 1 + **normalized stack list** (`progress.yaml.stacks`) so the sandbox can identify `stacks_in_scope` + **UX reference** when one is available (`<feature-dir>/ui-mock.html` content if `ui_mock.wireframe_source` was `generate` / `html`; `progress.yaml.ui_mock.figma_url` if it was `figma`; nothing if it was `skip`). The design subagent produces **two artifacts**: the canonical `technical-design.md` (consumed by every downstream phase) and a short-form `design-brief.md` (≤ 200 lines, used at the Phase 2 approval gate for peer review — see `bmad-sda-design/SKILL.md` Step 4g). Downstream phases only read `technical-design.md`; the brief is review-only. The design subagent renders the source-control plan into `technical-design.md` § `Source Control` but does NOT run `git`. The design phase also refines the prompt's system message, tool list, and output contract.
- Phase 2a (ui-mock high-fidelity): **only runs when `progress.yaml.ui_mock.hifi_source == "generate"`** — in that case config + `feature-spec.md` + `technical-design.md` + `prompt.md` (if `ai_driven`) + fidelity flag `high-fidelity` + the wireframe-source reference (if any). For the other three sources the phase is orchestrator-only.
- Phase 2b (security-review): config + `feature-spec.md` (with **groom security callouts**) + `technical-design.md` + the current UX reference (whichever of `ui-mock.html` / `figma_url` / none is recorded in `progress.yaml.ui_mock`) + `prompt.md` (if `ai_driven`) — every `SC-NNN` callout from groom MUST be resolved or explicitly waived in the review's findings table.
- Phase 3 (user-flows): config + `feature-spec.md`, `technical-design.md`, the current UX reference (per `progress.yaml.ui_mock`), `prompt.md` (if `ai_driven`), `security-review.md` (especially the **Hand-Off Notes** for abuse / failure flows).
- Phase 4 (test-plan): config + all above + `user-flows.md` + `security-review.md` + `prompt.md` (if `ai_driven`) — the explicit security test cases listed in the hand-off notes MUST be carried into the plan; AI-driven features MUST include prompt-injection cases anchored to the prompts in `prompt.md`
- Phase 5 (task-breakdown): config + all above + `test-plan.md` (security mitigations MUST surface as explicit tasks)
- Phase 6 (TDD): config + all above + `tasks.md` + `prompt.md` (if `ai_driven`) — security test cases generate runnable tests, including prompt-injection cases anchored to the canonical prompts in `prompt.md`
- Phase 6a (review-tdd): config + all above + generated test files (reviewer verifies security tests are present, meaningful, and exercise the prompts in `prompt.md`)
- Phase 7 (scaffold): config + all above + `review-tdd.md` + test files + `prompt.md` (if `ai_driven`) — scaffold MUST honor the secure-by-default constraints from `security-review.md` and use the prompts in `prompt.md` verbatim (no silent edits)
- Phase 8 (review-code): config + all above + generated source files + `prompt.md` (if `ai_driven`) — reviewer applies the security checklist for both traditional and AI / LLM risks and verifies the implementation matches `prompt.md` exactly
- Phase 8a (pr-plan): the resolved `pr:` config + `progress.yaml.source_control.repos` (filtered to `action != skipped`) + `progress.yaml.stacks_in_scope` + normalized `progress.yaml.stacks` + `tasks.md` + `code-review.md` + the per-repo diff (`git diff --name-only` and `git diff --numstat` against `pr.target_branch`). NO source code is read into the sandbox — only file paths and LOC deltas. The plan does NOT consume `feature-spec.md` / `technical-design.md` / `test-plan.md` directly; their content already informed `tasks.md`.
- Phase 9 (jira-sync) — see **Jira Integration & EPIC-Driven Workflow**. When `pr-plan.md` exists, Phase 9 ALSO reads it and includes a one-line "Delivered in PR-XX of N (see pr-plan.md)" reference in every Jira task description it creates. The Jira sync does NOT block on PR creation — actual PR URLs are appended as comments by Phase 9a.
- Phase 9a (pr-create): `progress.yaml.pr_plan.prs[]` + `progress.yaml.jira-sync.tasks` (T-NNN → Jira-key map) + the resolved `pr:` config + `progress.yaml.source_control`. This phase reads source-file contents only via `git checkout <branch> -- <files>` during slice materialization (Step 4.2 of `bmad-sda-pr-create/SKILL.md`); no source code enters the orchestrator's context.

## Knowledge Base Context

When `knowledge_base` is configured in `.sdlc/config.yaml`, the orchestrator loads relevant KB files for each phase and includes them in the sandbox prompt. This gives each phase access to established patterns, coding standards, and domain knowledge.

### How to Resolve KB Files for a Phase

1. Check if `knowledge_base.phase_mapping.<phase_name>` exists in config. If yes, use those explicit file paths.
2. If no explicit mapping, apply the defaults from the config schema (see `config-schema.md` → Knowledge Base Defaults).
3. Read each resolved KB file and include its full content in the sandbox prompt under a `## Knowledge Base Context` section.

### Phase-Specific KB Loading

| Phase | KB Purpose | Default Files |
|-------|-----------|---------------|
| **groom** | Inform acceptance criteria with known bug patterns; validate terminology; guide impact analysis; surface validation limits for requirements; scope Magma boundaries | `style_guide`, `repo_structure`, `index`, `patterns_validation_complete`, `patterns_magma_analytics` |
| **design** | Ground architecture in real codebase patterns; choose correct validation system; understand service boundaries; verify testability; enforce exact limits in API contracts | `style_guide`, `repo_structure`, all `patterns`, `index` |
| **security_review** | Map design against codebase auth / authZ / validation patterns; surface AI / LLM surfaces; cite known security anti-patterns and prior fixed CVEs from the bug pattern index | `style_guide`, `patterns_security` (if present), all `patterns`, `index`, `patterns_validation_complete` |
| **user_flows** | Inform error flows with real API error shapes and UI display patterns; surface known UX bugs as edge cases; annotate Magma availability flows; use exact limits for boundary flows | `style_guide`, `repo_structure`, all `patterns`, `index` |
| **test_plan** | Generate boundary value tests from exact limits; leverage test coverage gaps; include regression patterns; verify validation mechanisms per subsystem; handle Magma test gating | all `patterns`, `index`, `repo_structure` |
| **task_breakdown** | Accurate file paths; complexity estimation from real patterns; risk assessment from bug pattern density; test effort from coverage gaps | `style_guide`, `repo_structure`, all `patterns`, `index` |
| **tdd** | Follow project test conventions exactly; correct mocking per validation system; boundary tests from limits; Magma test gating; ticket IDs in regression tests | `style_guide`, all `patterns`, `index` |
| **code_review** | Enforce coding standards; catch known anti-patterns; verify validation system usage; verify hardcoded limits match constants; check Magma integration; check Blueprint/DataView; verify gotchas | `style_guide`, all `patterns`, `index` |
| **scaffold** | Follow coding standards; use correct validation patterns per subsystem; enforce exact limits from constants; correct Magma integration; ensure testability | `style_guide`, `repo_structure`, all `patterns`, `index` |

### Prompt Structure for KB Context

When passing KB files to a sandbox, structure them as:

```
## Knowledge Base Context

The following knowledge base files contain established patterns, conventions, and domain knowledge for this project.
Use them to ground your work — follow established patterns, avoid known anti-patterns, and reference existing
conventions when making decisions.

### [File Name]
<full file content>

### [File Name]
<full file content>
```

Keep KB content AFTER the skill instructions and prior artifacts, so the skill's own instructions take priority for structure, but the KB content informs the substance.

## Token Cost Tracking

After each phase completes, estimate and record the token usage. This provides visibility into the cost of the SDLC pipeline.

**How to estimate:**
1. Count the approximate tokens in all artifacts READ as input for the phase (context tokens)
2. Count the approximate tokens in the artifact PRODUCED by the phase (output tokens)
3. Calculate cost using the phase's model pricing:
   - Input tokens × input price per 1K tokens
   - Output tokens × output price per 1K tokens
4. Use the correct model for pricing: `models.thinking` for phases 1-5, `models.generation` for phases 1a / 2a / 6 / 7, `models.review` for phases 2b, 6a, and 8

**Record in `progress.yaml`** under each phase:

```yaml
phases:
  groom:
    status: completed
    artifact: feature-spec.md
    tokens:
      input: 2400          # approximate context tokens read
      output: 8500          # approximate tokens generated
      model: claude-4-opus
      estimated_cost: $0.12 # (input × rate) + (output × rate)
```

**After all phases complete**, present a cost summary table:

| Phase | Model | Input Tokens | Output Tokens | Est. Cost |
|-------|-------|-------------|--------------|-----------|
| Groom | claude-4-opus | 2,400 | 8,500 | $0.12 |
| Design | claude-4-opus | 12,000 | 15,000 | $0.28 |
| ... | ... | ... | ... | ... |
| **Total** | | **XX,XXX** | **XX,XXX** | **$X.XX** |

This helps teams understand the real cost of AI-assisted feature development and budget accordingly.

## Progress Tracking

Initialize `progress.yaml`:

```yaml
feature: {feature-slug}
created: {timestamp}
jira:
  epic_key: null            # Set when user provides EPIC key
  synced: false             # True after Jira Sync completes
feature_profile:
  ai_driven: null           # Set to true | false by groom Step 3c
  ai_surface: null          # e.g., chat-assistant, RAG, agent, classification
  prompt_artifact: null     # Path to prompt.md when ai_driven is true
  security_callouts: 0      # Count of SC-NNN callouts surfaced by groom Step 3d
stacks:                     # Set during Setup step 6 — normalized from `stack:` in
                            # .sdlc/config.yaml. Always a pair of lists, even when
                            # the source config used the single-stack shorthand.
  backends: []              # Each entry: { name, language, framework, test_framework,
                            #               source_dirs[], test_dir }
  frontends: []             # Same shape.
stacks_in_scope: []         # Set by Phase 2 (design) — list of stack names this feature
                            # touches. When empty, downstream phases default to ALL stacks.
ui_mock:                    # Set during Setup step 7.
  wireframe_source: null    # generate | html | figma | skip
  hifi_source: null         # generate | html | figma | skip — re-asked before Phase 2a
  html_path: null           # When *_source == html
  figma_url: null           # When *_source == figma
source_control:             # Filled in by Source Control — Branch Determination & Creation.
  branch: null              # Set during Phase 2 pre-flight (Stage 1)
  base_branch: null         # From conventions.base_branch (default: main)
  determined_at: null
  created_at: null          # Set when the first repo is successfully branched
  repos: {}                 # One entry per repo, populated during Phase 6 pre-flight (Stage 2).
                            # Each entry includes `stacks: [name, …]` listing which normalized
                            # stacks live in that repo.
pr:                         # Resolved `pr:` config + per-feature overrides. Populated at the
                            # start of Phase 8a (PR Plan) by the orchestrator pre-flight.
  resolved_config: null     # The resolved pr: block from .sdlc/config.yaml after defaults
pr_plan:                    # Populated by Phase 8a.
  artifact: null            # pr-plan.md (relative path)
  generated_at: null
  prs: []                   # List of slice objects — see bmad-sda-pr-plan/SKILL.md Step 6.
pr_sync:                    # Populated by Phase 9a.
  status: pending           # pending | in_progress | completed | completed_with_failures | failed | skipped
  prs: []                   # List of opened-PR objects — see bmad-sda-pr-create/SKILL.md Step 5.3.
artifacts:                  # Present only when artifacts.enabled is true in config
  repo: null                # Set on first push
  branch: null              # Set on first push (mirrors source branch)
  last_pushed_phase: null
  last_pushed_sha: null
  pending_push_queue: []
  session_prompt_disabled: false
  pr_url: null
phases:
  groom: { status: pending, artifact: feature-spec.md, conversation_artifact: conversation-groom.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  ui-mock-wireframe: { status: pending, artifact: ui-mock.html, conversation_artifact: conversation-ui-mock-wireframe.md, fidelity: wireframe, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  design: { status: pending, artifact: technical-design.md, brief_artifact: design-brief.md, conversation_artifact: conversation-design.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  ui-mock-hifi: { status: pending, artifact: ui-mock.html, conversation_artifact: conversation-ui-mock-hifi.md, fidelity: high-fidelity, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  security-review: { status: pending, artifact: security-review.md, conversation_artifact: conversation-security-review.md, callouts_resolved: 0, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  user-flows: { status: pending, artifact: user-flows.md, conversation_artifact: conversation-user-flows.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  test-plan: { status: pending, artifact: test-plan.md, conversation_artifact: conversation-test-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  task-breakdown: { status: pending, artifact: tasks.md, conversation_artifact: conversation-task-breakdown.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  tdd: { status: pending, artifact: null, conversation_artifact: conversation-tdd.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  review-tdd: { status: pending, artifact: review-tdd.md, conversation_artifact: conversation-review-tdd.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  scaffold: { status: pending, artifact: null, conversation_artifact: conversation-scaffold.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  review-code: { status: pending, artifact: review-code.md, conversation_artifact: conversation-review-code.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  pr-plan: { status: pending, artifact: pr-plan.md, conversation_artifact: conversation-pr-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  jira-sync: { status: pending, artifact: jira-sync.md, conversation_artifact: conversation-jira-sync.md, epic_key: null, tasks_created: 0, tests_created: 0 }
  pr-create: { status: pending, artifact: pr-sync.md, conversation_artifact: conversation-pr-create.md }
```

When `conversation_capture.enabled: false`, omit the `conversation_artifact:` keys entirely from `progress.yaml`. Don't initialize them to `null` — the absence of the key signals the feature is disabled for this run.

The `back_propagation` block is filled in during the **End-of-Phase Protocol Step B** (Back-Propagation Review). Schema:

```yaml
back_propagation:
  reviewed: true                          # set true once the user answers the prompt
  upstream_edits:                         # set when the user picked [Y]
    - artifact: feature-spec.md
      summary: "Add rate-limit constraint discovered during design"
      applied_at: 2026-04-27T19:45:00Z
      stale_phases: [user-flows, test-plan]   # populated if the user marked them stale
  drift_notes:                            # set when the user picked [D]
    - "Design assumes Redis-backed cache; spec is silent. Deferred per user."
```

When a downstream phase is re-entered after being marked `stale_review_needed`, the orchestrator MUST re-run that phase's sandbox with the updated upstream artifact and reset its own `back_propagation` block.

**After groom completes**, the orchestrator updates `feature_profile`:

- `ai_driven` ← the verdict from feature-spec §10
- `ai_surface` ← the AI Surface Kind (or `null` if `ai_driven: false`)
- `prompt_artifact` ← path to `prompt.md` (or `null` if `ai_driven: false`)
- `security_callouts` ← count of `SC-NNN` rows in feature-spec §11c

**After security-review completes**, the orchestrator updates `phases.security-review.callouts_resolved` with the count of groom callouts addressed in the review's findings table.

## Completion

**SDLC is NOT complete until Jira Sync (Phase 9) has run.** If the user attempts to end the pipeline without syncing, remind them:

> *"The SDLC pipeline is functionally complete, but deliverables have not been synced to Jira. To mark this feature as SDLC-complete, please provide a Jira EPIC key so tasks and test cases can be linked. You can also say 'skip Jira sync' if this was exploratory work."*

If the user explicitly skips Jira sync, mark `jira-sync.status: skipped` in `progress.yaml` and proceed.

**Phase 9a (PR Create) is the final delivery step but is OPTIONAL.** If the user skips Phase 8a (PR Plan), Phase 9a auto-skips as well. If the user runs Phase 8a and then skips 9a, the pipeline still reports complete — the user can re-enter Phase 9a later from `progress.yaml` once they're ready to open PRs. The summary below reflects whichever PR-related phases ran.

After all phases complete (including Jira Sync or explicit skip), present a summary showing:
1. Status of each phase and the artifact directory
2. **Jira Sync status**: EPIC key, number of tasks created, number of Zephyr test cases created, or "Skipped"
3. **PR status** (when Phase 8a / 9a ran): number of PRs planned, opened, skipped, and failed; link to `pr-sync.md`
4. **Token cost summary table** (see Token Cost Tracking) with per-phase and total costs
5. Total elapsed time from pipeline start to completion
