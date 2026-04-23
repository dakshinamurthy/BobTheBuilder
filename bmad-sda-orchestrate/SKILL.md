---
name: bmad-sda-orchestrate
description: Orchestrates the full SDLC automation pipeline for feature development. Use when the user says "start SDLC", "plan feature", "automate feature development", "run SDLC pipeline", or wants to go through the full feature development lifecycle from grooming to code scaffolding.
---

# SDLC Orchestrator

Drives an 11-phase feature development pipeline with human review gates between each phase. Includes UI mock generation at two fidelity levels for visual validation.

## Setup

1. Read `.sdlc/config.yaml`. If it does not exist, ask the user for project details and create it using the schema in `resources/config-schema.md`.
2. **Resolve the SDA module path**: Read `sda.module_path` from config. If set, all skill directories (`bmad-sda-*`) and templates are resolved relative to that path. If not set, look in the current working directory. Verify the path exists and contains the expected skill directories.
3. Determine the feature: ask the user what they want to build. Accept free text, a spec document, or a Jira ticket description.
4. Create `{artifact_dir}/{feature-slug}/` and initialize `progress.yaml`.
5. If `progress.yaml` already exists, resume from the first non-completed phase.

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
| 1 | Feature Grooming | `bmad-sda-groom` | `feature-spec.md` |
| 1a | UI Mock (Wireframe) | `bmad-sda-ui-mock` (fidelity: wireframe) | `ui-mock.html` |
| 2 | Technical Design | `bmad-sda-design` | `technical-design.md` |
| 2a | UI Mock (High-Fidelity) | `bmad-sda-ui-mock` (fidelity: high-fidelity) | `ui-mock.html` (overwrite) |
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
| **Review** | `models.review` | Phases 6a, 8 (review-tdd, review-code) | Independent code review and meta-review |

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
10. **Handle response**: Update `progress.yaml` and proceed accordingly.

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

## Review Phases (6a and 8)

These use `models.review` — a separate model from both thinking and generation — to provide an independent review perspective.

When executing a review phase:
1. Read `models.review` from config. If not set, ask the user.
2. Gather all prior artifacts plus the files to review (test files for 6a, source files for 8).
3. Launch a sandboxed subagent with `bmad-sda-code-review` SKILL.md, scope (`tdd` or `scaffold`), and all context.
4. The subagent runs in **readonly mode** using the review model.
5. Present the verdict and findings. If "Request Changes" or "Block", the user may re-run the prior phase.

## Context Accumulation

Each phase reads all prior completed artifacts. The orchestrator assembles this context and passes it into the sandbox:

- Phase 1 (groom): `.sdlc/config.yaml` only
- Phase 1a (ui-mock wireframe): config + `feature-spec.md` + fidelity flag `wireframe`
- Phase 2 (design): config + `feature-spec.md`
- Phase 2a (ui-mock high-fidelity): config + `feature-spec.md` + `technical-design.md` + fidelity flag `high-fidelity`
- Phase 3 (user-flows): config + `feature-spec.md`, `technical-design.md`
- Phase 4 (test-plan): config + all above + `user-flows.md`
- Phase 5 (task-breakdown): config + all above + `test-plan.md`
- Phase 6 (TDD): config + all above + `tasks.md`
- Phase 6a (review-tdd): config + all above + generated test files
- Phase 7 (scaffold): config + all above + `review-tdd.md` + test files
- Phase 8 (review-code): config + all above + generated source files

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
4. Use the correct model for pricing: `models.thinking` for phases 1-5, `models.generation` for phases 6-7, `models.review` for phases 6a and 8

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
phases:
  groom: { status: pending, artifact: feature-spec.md }
  ui-mock-wireframe: { status: pending, artifact: ui-mock.html, fidelity: wireframe }
  design: { status: pending, artifact: technical-design.md }
  ui-mock-hifi: { status: pending, artifact: ui-mock.html, fidelity: high-fidelity }
  user-flows: { status: pending, artifact: user-flows.md }
  test-plan: { status: pending, artifact: test-plan.md }
  task-breakdown: { status: pending, artifact: tasks.md }
  tdd: { status: pending, artifact: null }
  review-tdd: { status: pending, artifact: review-tdd.md }
  scaffold: { status: pending, artifact: null }
  review-code: { status: pending, artifact: review-code.md }
  jira-sync: { status: pending, artifact: jira-sync.md, epic_key: null, tasks_created: 0, tests_created: 0 }
```

## Completion

**SDLC is NOT complete until Jira Sync (Phase 9) has run.** If the user attempts to end the pipeline without syncing, remind them:

> *"The SDLC pipeline is functionally complete, but deliverables have not been synced to Jira. To mark this feature as SDLC-complete, please provide a Jira EPIC key so tasks and test cases can be linked. You can also say 'skip Jira sync' if this was exploratory work."*

If the user explicitly skips Jira sync, mark `jira-sync.status: skipped` in `progress.yaml` and proceed.

After all phases complete (including Jira Sync or explicit skip), present a summary showing:
1. Status of each phase and the artifact directory
2. **Jira Sync status**: EPIC key, number of tasks created, number of Zephyr test cases created, or "Skipped"
3. **Token cost summary table** (see Token Cost Tracking) with per-phase and total costs
4. Total elapsed time from pipeline start to completion
