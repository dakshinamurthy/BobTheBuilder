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
4. Determine the feature: ask the user what they want to build. Accept free text, a spec document, or a Jira ticket description.
5. Create `{artifact_dir}/{feature-slug}/` and initialize `progress.yaml`.
6. If `progress.yaml` already exists, resume from the first non-completed phase.
7. **Resume-time drift scan**: if `progress.yaml` shows any completed phases, run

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
| Test and source files | Resolved relative to the **target project root** (at `stack.*.test_dir` / `stack.*.source_dirs`) |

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

## Phases

| # | Phase | Skill | Artifact |
|---|-------|-------|----------|
| 1 | Feature Grooming | `bmad-sda-groom` | `feature-spec.md` (+ `prompt.md` if `ai_driven: true`) |
| 1a | UI Mock (Wireframe) | `bmad-sda-ui-mock` (fidelity: wireframe) | `ui-mock.html` |
| 2 | Technical Design | `bmad-sda-design` | `technical-design.md` |
| 2a | UI Mock (High-Fidelity) | `bmad-sda-ui-mock` (fidelity: high-fidelity) | `ui-mock.html` (overwrite) |
| 2b | Security Review | `bmad-sda-security-review` | `security-review.md` |
| 3 | User Flows | `bmad-sda-user-flows` | `user-flows.md` |
| 4 | Test Plan | `bmad-sda-test-plan` | `test-plan.md` (+ Zephyr test cases in Jira if enabled) |
| 5 | Task Breakdown | `bmad-sda-task-breakdown` | `tasks.md` |
| 6 | TDD Templates | `bmad-sda-tdd` | test files in project dirs (+ Playwright E2E if enabled) |
| 6a | Review TDD | `bmad-sda-code-review` (scope: tdd) | `review-tdd.md` |
| 7 | Code Scaffold | `bmad-sda-scaffold` | source files in project dirs |
| 8 | Review Code | `bmad-sda-code-review` (scope: scaffold) | `review-code.md` |
| 9 | Jira Sync | orchestrator-driven | `jira-sync.md` |

## Three-Model Architecture

Each phase uses a specific model based on the type of work:

| Model | Config Key | Used By | Purpose |
|-------|-----------|---------|---------|
| **Thinking** | `models.thinking` | Phases 1-5 (groom, design, user-flows, test-plan, task-breakdown) | Analysis, planning, reasoning about requirements and architecture |
| **Generation** | `models.generation` | Phases 1a, 2a, 6, 7 (UI mocks, TDD, scaffold) | Producing code, HTML mocks, and documentation artifacts |
| **Review** | `models.review` | Phases 2b, 6a, 8 (security-review, review-tdd, review-code) | Independent security review, code review, and meta-review |

If `models.generation` is not set, fall back to `models.thinking`. If `models.review` is not set, ask the user before starting a review phase.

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

### Orchestrator Responsibilities Between Phases

The orchestrator (running in the main context) handles:
- Reading the subagent's output when it completes
- Presenting the artifact summary to the user
- Collecting approval (Approve / Request Changes / Skip / Stop)
- Updating `progress.yaml`
- Tracking token costs
- Deciding which model and artifacts to pass to the next sandbox

The orchestrator does NOT execute skill instructions itself — it delegates everything to sandboxed subagents.

## Phase Execution Loop

For each phase (in order):

1. **Announce**: Tell the user which phase is starting, which model it will use, and what it will produce.
2. **Resolve model**: Look up the model for this phase from config (thinking / generation / review).
3. **Gather context**: Read all prior artifacts this phase needs (see Context Accumulation).
4. **Read the skill**: Load `{sda.module_path}/bmad-sda-{phase}/SKILL.md`. If the skill references templates, resolve those through `sda.module_path` as well.
5. **Launch sandbox**: Use the Task tool to spawn an isolated subagent with the skill instructions, config, and prior artifacts.
6. **Collect output**: When the subagent completes, read the generated artifact from disk.
7. **Track cost**: Record estimated token usage and cost for the phase (see Token Cost Tracking).
8. **Present for review**: Show the user a summary of what was generated, including the model used and phase cost estimate.
9. **Ask for approval** with options: Approve / Request Changes / Skip / Stop.
10. **Handle response**: Update `progress.yaml` and run the **End-of-Phase Protocol** (next section) before iterating to the next phase.
11. **Offer artifact push** (only when `artifacts.enabled: true` in config — see [Artifact Versioning](#artifact-versioning-per-phase-push-to-a-separate-repo) below). Runs after the End-of-Phase Protocol completes, so any back-propagation edits are captured in the same commit.

## End-of-Phase Protocol

**This protocol runs after every phase that produced or modified an artifact** (phases 1, 1a, 2, 2a, 2b, 3, 4, 5, 6, 6a, 7, 8). It does NOT run for Phase 9 (Jira Sync) since there is no "next phase".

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

Branch:

- **[N]** Record `back_propagation.reviewed: true, decisions: []` in `progress.yaml` and continue to Step C.
- **[Y]** Have the user enumerate (or have the agent propose, but never apply unilaterally) the specific edits per upstream artifact. Show a unified diff and require explicit approval per file. After applying:
  1. Record each edit under `back_propagation.upstream_edits` in `progress.yaml`.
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
- **[D]** Append a one-line note to `back_propagation.drift_notes` describing what was deferred, then continue. Drift notes are never silent — always shown back to the user at pipeline completion.
- **[V]** Show the diff (or summary if no prior version exists), then re-prompt with `[N]/[Y]/[D]`.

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
3. Wait for the user to:
   - Confirm the plan (proceed to next phase), or
   - Request changes to the plan (refine the inputs / model / scope and re-present), or
   - Stop (pipeline halts; resume later from `progress.yaml`).
4. When the user confirms, call `SwitchMode` again with `target_mode_id: "agent"` to return to Agent Mode and start the next phase from Step 1 of the Phase Execution Loop.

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
- Use `add_comment` on each created issue: `"[AI-SDLC] Task created by <user> during task breakdown phase for feature: <feature-slug>"`
- Use `add_comment` on the EPIC: `"[AI-SDLC] <user> linked <N> implementation tasks from SDLC pipeline for feature: <feature-slug>"`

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

## UI Mock Phases (1a and 2a)

These use `models.generation` and the `bmad-sda-ui-mock` skill to produce visual mockups at two points in the pipeline:

**Phase 1a — Wireframe (after Feature Grooming):**
1. Pass `feature-spec.md` + fidelity flag `wireframe` to the sandbox.
2. The mock uses grayscale with one accent color, labels components by name, and focuses on layout/flow/state coverage.
3. Purpose: validate the feature's UX direction with stakeholders before investing in technical design.

**Phase 2a — High-Fidelity (after Technical Design):**
1. Pass `feature-spec.md` + `technical-design.md` + fidelity flag `high-fidelity` to the sandbox.
2. The mock uses the full design system (tokens, gradients, shadows) and shows realistic API data from the tech design's contracts.
3. Purpose: final visual validation before implementation begins. The mock overwrites the wireframe `ui-mock.html`.

Both phases follow the standard approval gate (Approve / Request Changes / Skip / Stop). Skipping a UI mock phase does not block subsequent phases.

## Review Phases (2b, 6a, and 8)

These use `models.review` — a separate model from both thinking and generation — to provide an independent review perspective.

**Phase 2b — Security Review (after Technical Design / UI Mock High-Fidelity):**
1. Read `models.review` from config. If not set, ask the user.
2. Gather `feature-spec.md` (including the §11 **Security Challenge & Callouts** from groom), `technical-design.md`, `ui-mock.html` (if present), and `prompt.md` (if `ai_driven: true`).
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
- Phase 1a (ui-mock wireframe): config + `feature-spec.md` + fidelity flag `wireframe`
- Phase 2 (design): config + `feature-spec.md` + `prompt.md` (if `ai_driven`) — the design phase refines the prompt's system message, tool list, and output contract
- Phase 2a (ui-mock high-fidelity): config + `feature-spec.md` + `technical-design.md` + `prompt.md` (if `ai_driven`) + fidelity flag `high-fidelity`
- Phase 2b (security-review): config + `feature-spec.md` (with **groom security callouts**) + `technical-design.md` + `ui-mock.html` (if present) + `prompt.md` (if `ai_driven`) — every `SC-NNN` callout from groom MUST be resolved or explicitly waived in the review's findings table
- Phase 3 (user-flows): config + `feature-spec.md`, `technical-design.md`, `prompt.md` (if `ai_driven`), `security-review.md` (especially the **Hand-Off Notes** for abuse / failure flows)
- Phase 4 (test-plan): config + all above + `user-flows.md` + `security-review.md` + `prompt.md` (if `ai_driven`) — the explicit security test cases listed in the hand-off notes MUST be carried into the plan; AI-driven features MUST include prompt-injection cases anchored to the prompts in `prompt.md`
- Phase 5 (task-breakdown): config + all above + `test-plan.md` (security mitigations MUST surface as explicit tasks)
- Phase 6 (TDD): config + all above + `tasks.md` + `prompt.md` (if `ai_driven`) — security test cases generate runnable tests, including prompt-injection cases anchored to the canonical prompts in `prompt.md`
- Phase 6a (review-tdd): config + all above + generated test files (reviewer verifies security tests are present, meaningful, and exercise the prompts in `prompt.md`)
- Phase 7 (scaffold): config + all above + `review-tdd.md` + test files + `prompt.md` (if `ai_driven`) — scaffold MUST honor the secure-by-default constraints from `security-review.md` and use the prompts in `prompt.md` verbatim (no silent edits)
- Phase 8 (review-code): config + all above + generated source files + `prompt.md` (if `ai_driven`) — reviewer applies the security checklist for both traditional and AI / LLM risks and verifies the implementation matches `prompt.md` exactly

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
artifacts:                  # Present only when artifacts.enabled is true in config
  repo: null                # Set on first push
  branch: null              # Set on first push (mirrors source branch)
  last_pushed_phase: null
  last_pushed_sha: null
  pending_push_queue: []
  session_prompt_disabled: false
  pr_url: null
phases:
  groom: { status: pending, artifact: feature-spec.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  ui-mock-wireframe: { status: pending, artifact: ui-mock.html, fidelity: wireframe, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  design: { status: pending, artifact: technical-design.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  ui-mock-hifi: { status: pending, artifact: ui-mock.html, fidelity: high-fidelity, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  security-review: { status: pending, artifact: security-review.md, callouts_resolved: 0, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  user-flows: { status: pending, artifact: user-flows.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  test-plan: { status: pending, artifact: test-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  task-breakdown: { status: pending, artifact: tasks.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  tdd: { status: pending, artifact: null, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  review-tdd: { status: pending, artifact: review-tdd.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  scaffold: { status: pending, artifact: null, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  review-code: { status: pending, artifact: review-code.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  jira-sync: { status: pending, artifact: jira-sync.md, epic_key: null, tasks_created: 0, tests_created: 0 }
```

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

After all phases complete (including Jira Sync or explicit skip), present a summary showing:
1. Status of each phase and the artifact directory
2. **Jira Sync status**: EPIC key, number of tasks created, number of Zephyr test cases created, or "Skipped"
3. **Token cost summary table** (see Token Cost Tracking) with per-phase and total costs
4. Total elapsed time from pipeline start to completion
