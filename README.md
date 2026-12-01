# BoB

BoB (as in Bob the Builder) takes a feature from idea to a reviewed, working MVP: grooming, design, security review, tests, task-by-task implementation and PRs, with a human gate and a user-defined definition of done at every phase. Every phase leaves an artifact you can audit and re-run.

This README is the complete guide for first-time setup and day-to-day use.

## About this repository

This repository holds BoB's **skills** (`bob-*`), **templates**, and optional **knowledge base** samples.

- It is Markdown skills and templates only; there are no scripts to run.
- Runtime behaviour in your application is driven by **`.sdlc/config.yaml`** at the project root, especially **`bob.module_path`**, which must resolve to the folder that contains **`bob-orchestrate/`** (skills and `templates/` load from there).
- BoB started as an add-on to [BMad Method](https://docs.bmad-method.org/) and can still be installed with its installer as a **custom source** (see [Installation](#installation)); it doesn't depend on BMad otherwise.

## Who This Is For

- Teams who want consistent, auditable SDLC artifacts and a repeatable path to a working MVP
- Engineers who want test-first code generation with review checkpoints
- Tech leads who need traceability from requirements to generated tests/code

## What You Get

The module provides a structured pipeline with human review gates between phases:

| # | Phase | Skill | Output |
|---|---|---|---|
| 1 | Feature Grooming | `bob-groom` | `feature-spec.md` (+ `prompt.md` if AI-driven) |
| 2 | Technical Design | `bob-design` | `technical-design.md` (TL;DR, decision log, MVP scope) |
| 2b | **Security Review** | `bob-security-review` | `security-review.md` |
| 3 | User Flows | `bob-user-flows` | `user-flows.md` |
| 4 | Test Plan | `bob-test-plan` | `test-plan.md` |
| 4a | Eval Plan (AI features only) | `bob-eval` | `evals/eval-plan.md`, rubric, judge prompt |
| 5 | Task Breakdown | `bob-task-breakdown` | `tasks.md` (vertical-slice tasks with blocking edges) |
| 7 | Implement, one task at a time | `bob-implement` (runs the `bob-tdd` loop) | Tests + source code in project dirs |
| 7v | Verify Prototype | `bob-verify` | `verify/<run-id>/report.md` (CI, launch, smoke flow) |
| 8 | Review Code | `bob-code-review` | `review-code.md` |
| 8a | **PR Plan** *(optional)* | `bob-pr-plan` | `pr-plan.md` (byte-sized PR slices) |
| 9 | Jira Sync | orchestrator-driven | `jira-sync.md` (tasks + test cases in Jira) |
| 9a | **PR Create** *(optional, final delivery step)* | `bob-pr-create` (orchestrator-driven, calls GitHub MCP) | `pr-sync.md` (opened-PR registry) |

Optional / supporting skills (not in the numbered pipeline above): **`bob-ui-mock`** (renders wireframe and high-fidelity mocks at phases 1a / 2a when used).

### Security in the pipeline

The **Architect** persona owns both Technical Architecture **and** Security. Security is woven through the pipeline rather than tacked on at the end:

- **Phase 1 — Grooming** runs a lightweight, **non-blocking** security challenge. Concerns are recorded as `SC-NNN` callouts in `feature-spec.md` §11 and forwarded to Phase 2b. Groom also detects whether the feature is **AI-driven**, and if so, produces a draft `prompt.md` (system prompt, user template, tool definitions, untrusted-content wrapping, refusal rules) in the artifact directory. The feature is tagged with its AI Surface Kind, planned provider/model, untrusted-content sources, tool-calling profile, and data classification.
- **Phase 2b — Security Review** runs an independent review of the technical design covering OWASP Top 10, CWE Top 25, and the **OWASP LLM Top 10** (direct + indirect **prompt injection**, insecure output handling, hallucinated dependencies / **slopsquatting**, excessive agency, sensitive-data-in-prompts). Every groom callout MUST be Resolved, Waived, or Carried Forward in the review's findings. For AI-driven features, Phase 2b reads `prompt.md` and emits concrete prompt edits as part of its hand-off notes. Findings flow forward as explicit hand-off notes consumed by user flows, test plan, TDD, implement, and code review.
- **Phase 4 — Test Plan** carries those findings into mandatory `TC-SEC-` (traditional) and `TC-SEC-AI-` (LLM-specific) test cases, including direct + indirect prompt injection, insecure output handling, system-prompt extraction probes, excessive-agency gating, and slopsquatting checks.
- **Phase 7 — Implement** writes runnable security tests, one red-green cycle each, with concrete payloads against a mocked LLM gateway (no real provider calls in unit / integration security tests). Prompt-injection tests are anchored to the canonical prompts in `prompt.md`.
- **Phase 7 — Implement** also applies secure-by-default code-generation rules (parameterized queries, contextual output encoding, secret hygiene, untrusted-content wrapping for prompts, no direct provider SDK calls, no invented dependencies / APIs). For AI-driven features, implement uses the prompts in `prompt.md` verbatim — no silent edits.
- **Phases 6a / 8 — Code Review** apply an explicit security checklist (traditional + AI / LLM) and **Block** on any auth-bypass, injection, hardcoded secret, slopsquatted package, hallucinated API, excessive-agency violation, or sensitive-data-in-prompt finding.

Key characteristics:

- Project-specific behavior is configured in `.sdlc/config.yaml`
- Each phase consumes prior outputs for traceable continuity
- `progress.yaml` supports stop/resume workflows
- Human review gates preserve control before moving forward

## BMad Method (official installer)

[BMad Method](https://docs.bmad-method.org/how-to/install-bmad/) is installed with the **`bmad-method`** package from npm, invoked as:

```bash
npx bmad-method install
```

**Requirements:** [Node.js](https://nodejs.org) **20+** (includes `npm` and `npx`). Non-interactive options are documented in [Non-interactive installation](https://docs.bmad-method.org/how-to/non-interactive-installation/).

### What the installer does

- Writes **`_bmad/`** under the chosen project (core module, selected official modules such as **`bmm`**, optional custom modules, **`_bmad/_config/manifest.yaml`**).
- Creates **`_bmad-output/`** (or your chosen `--output-folder`) for generated BMad artifacts.
- Configures **IDE integrations** when you pick tools—for example **Cursor** (skills under **`.cursor/skills/`**) or **Claude Code** (see installer prompts). Use **`--tools none`** to skip tool wiring.

### Flags you will use with this repo

| Flag | Purpose |
|------|---------|
| `--directory <path>` | Project root where `_bmad/` and tool hooks are created (required for unattended installs). |
| `--modules <ids>` | Comma-separated official module IDs (e.g. **`bmm`** = BMad Method Master). Omit for core-only; combine with custom sources as needed. |
| `--custom-source <paths>` | Comma-separated **local paths** or **Git URLs** of custom modules. This repo’s root is valid: it contains multiple **`bob-*/SKILL.md`** trees (**direct discovery**—one module, no `.claude-plugin/marketplace.json` required at repo root). |
| `--tools <ids>` | e.g. **`cursor`**, **`claude-code`**, or comma-separated; **`none`** skips IDE integration. |
| `--yes` / `-y` | Non-interactive; accept defaults where applicable. |
| `--action quick-update` | Refresh modules from recorded sources (see [install docs](https://docs.bmad-method.org/how-to/install-bmad/)). |

Older docs may mention **`--custom-content`**; the current CLI uses **`--custom-source`** (see [Install custom and community modules](https://docs.bmad-method.org/how-to/install-custom-modules/)).

### After install

- Run the **`bmad-help`** skill in your IDE to confirm the installation (recommended upstream).
- Point your app’s **`.sdlc/config.yaml`** → **`bob.module_path`** at the directory that contains **`bob-orchestrate/`** (often the same **local path** you passed to **`--custom-source`**; if you installed only from a Git URL, locate the materialized module under **`_bmad/`** and set **`module_path`** to the parent of **`bob-orchestrate/`**).

### Further reading

- [Install BMad](https://docs.bmad-method.org/how-to/install-bmad/)
- [Install custom and community modules](https://docs.bmad-method.org/how-to/install-custom-modules/)
- [Non-interactive installation](https://docs.bmad-method.org/how-to/non-interactive-installation/)
- Upstream repo: [github.com/bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD)

## Repository layout

| Path | Role |
|------|------|
| **`bob-orchestrate/`** | Pipeline entry / resume; **`resources/config-schema.md`** describes `.sdlc/config.yaml`. |
| **`bob-groom/`** … **`bob-implement/`** | Phase skills (SKILL + `bmad-manifest.json` + templates where applicable). |
| **`bob-pm/`**, **`bob-architect/`**, **`bob-dev/`** | Persona entry skills. |
| **`bob-ui-mock/`** | Optional UI mock skill (not in the main 9-phase table). |
| **`templates/`** | Shared design template(s); paths in config are relative to **`bob.module_path`**. |
| **`knowledge_base/`** | Optional sample KB + **`kb_index.json`** for `knowledge_base` config. |
| **`SAMPLE_USAGE.md`** | Walkthrough prompts and expected artifacts. |

## Prerequisites

Before installing:

- A **BMad-compatible environment** (e.g. **Cursor** or **Claude Code** with skills enabled) when you use tool integration from **`npx bmad-method install`**.
- A **target application repository** where generated code and **`.sdlc/`** artifacts should live.
- **`.sdlc/config.yaml`** populated for your stack (copy from [Configuration](#configuration)).
- **[Node.js 20+](https://nodejs.org)** if you install with **`npx bmad-method install`**.

## Installation

BoB is a standalone folder of skills. It does **not** need to live inside your target project — it just needs to be reachable by path. Option 3 uses the BMad Method installer; see **[BMad Method (official installer)](#bmad-method-official-installer)** if you go that way.

### Option 1: Clone as a sibling project (recommended for teams)

```bash
# In your workspace (e.g., ~/code/)
git clone <bob-repo-url> bob

# In your target project's .sdlc/config.yaml, point to it:
#   bob:
#     module_path: /absolute/path/to/bob
#   — or —
#     module_path: ../bob    (relative to project root)
```

### Option 2: Install into the target project

```bash
# From your target project root
cp -r /path/to/bob ./bob

# In .sdlc/config.yaml:
#   bob:
#     module_path: ./bob
```

### Option 3: BMad Method installer only (manual)

Use this to run the upstream installer yourself. Full behavior, flags, and post-install checks are in **[BMad Method (official installer)](#bmad-method-official-installer)** above.

**Interactive:** From your **target project**, run `npx bmad-method install`, select modules and tools, then add this repo when prompted for a **custom source** (HTTPS, SSH, `~/…`, or local path to a clone).

**Non-interactive — core + custom BoB only** (no official `bmm`):

```bash
npx bmad-method install \
  --directory . \
  --custom-source /absolute/path/to/bob \
  --tools cursor \
  --yes
```

**Non-interactive — `bmm` + this module** (typical):

```bash
npx bmad-method install \
  --directory . \
  --modules bmm \
  --custom-source /absolute/path/to/bob \
  --tools cursor \
  --yes
```

Then set **`bob.module_path`** in **`.sdlc/config.yaml`** as described in the BMad Method section and [Configuration](#configuration).

**Updates:**

```bash
npx bmad-method install --directory /path/to/your-project --action quick-update --yes
```

## Configuration

Create `.sdlc/config.yaml` at your **target project** root:

```yaml
project:
  name: your-project
  artifact_dir: .sdlc

bob:
  # Directory containing bob-orchestrate/ (absolute or relative to project root).
  # After a local --custom-source install, this is usually the same path passed to --custom-source.
  module_path: /path/to/bob

stack:
  backend:
    language: ruby
    framework: rails
    test_framework: rspec
    source_dirs:
      - app/
    test_dir: spec/
  frontend:
    language: typescript
    framework: react
    test_framework: jest
    source_dirs:
      - src/
    test_dir: src/__tests__/

templates:
  # design: templates/design-template.md     # Optional; relative to bob.module_path. Omit to use the default design template.
  spec_evaluation: true

jira:
  project_key: PROJ
  # epic_key: PROJ-1234          # Optional here — orchestrator prompts when ready
  issue_defaults:
    task_type: Task
    subtask_type: Sub-task
    test_type: Test
    labels: [ai-generated, sdlc]

e2e:
  framework: playwright
  test_dir: e2e/tests/
  base_url: http://localhost:3000
  zephyr:
    enabled: true
    project_key: QA             # Falls back to jira.project_key if omitted
    folder: /Automated/Features
    labels: [automated, e2e]

conventions:
  feature_flags: launchdarkly
  ci: github-actions
  branching: feature-branch
  base_branch: main

pr:
  provider: github
  mcp_server: github-mcp
  max_loc_per_pr: 400
  max_files_per_pr: 8
  title_template: "[{epic}][{task_ids}] {summary}"
  draft_by_default: false
  target_branch: main
  auto_link_jira: true
  commit_strategy: checkout-restore

models:
  thinking: claude-4-opus
  generation: claude-4-sonnet
  review: gpt-5.3-codex
```

### Jira Integration & EPIC-Driven Delivery

The pipeline integrates with Jira to ensure all deliverables are traceable. The key design principle: **you can start from any source** (an idea, a conversation, a local spec), and **Jira linking happens when you're ready to commit to delivery**.

**How it works:**

1. Run the SDLC pipeline normally (phases 1-8) without needing a Jira EPIC
2. After task breakdown (Phase 5) or code review (Phase 8), the orchestrator offers: *"Would you like to provide a Jira EPIC key to sync?"*
3. You can provide the EPIC key at any time by saying "link to EPIC PROJ-1234"
4. **Phase 9 (Jira Sync)** creates all implementation tasks and Zephyr test cases under the EPIC
5. SDLC is marked complete only after Jira sync runs (or is explicitly skipped for exploratory work)

**What gets created in Jira:**

| Artifact | Jira Issue Type | Linked To |
|----------|----------------|-----------|
| Each task from `tasks.md` | Task (configurable) | EPIC, requirements, test cases |
| Each Zephyr test case (ZTC) | Test (configurable) | EPIC, requirements, user flows, Playwright files |

**Config:**

```yaml
jira:
  project_key: PROJ             # Your Jira project
  # epic_key: PROJ-1234         # Can set upfront or provide later
  issue_defaults:
    task_type: Task             # Issue type for implementation tasks
    test_type: Test             # Issue type for Zephyr test cases
    labels: [ai-generated, sdlc]
```

A `jira-sync.md` artifact is written to the feature directory with the full registry of created issues for traceability.

### Pull Request Automation (Optional)

After code review, the pipeline can split your feature's diff into byte-sized PRs and open them via a configured GitHub MCP. Two optional sub-phases bracket Jira Sync:

| # | Phase | Skill | Output |
|---|---|---|---|
| 8a | PR Plan | `bob-pr-plan` | `pr-plan.md` — deterministic split of the diff into independent slices |
| 9a | PR Create | `bob-pr-create` (orchestrator-driven, calls GitHub MCP) | `pr-sync.md` — registry of opened PRs |

**Why byte-sized PRs?** Each slice targets ~30 minutes of review time. The planner enforces hard caps: `<= 400 changed LOC` AND `<= 8 files` per PR by default. Slices are grouped by repo, then by task (each task is a vertical slice, so it's the natural PR), and annotated with the PRs they depend on.

**Branch model.** Every slice is a fresh sub-branch cut off `origin/<pr.target_branch>` (default: `main`) and opened as an independent PR. The feature branch acts only as the source of truth for cherry-picking — it is never the merge target. Cross-PR dependencies are annotated so reviewers and merge automation can honor landing order without forcing a stacked-PR tool.

**Required GitHub MCP tool surface.** The configured MCP MUST expose **all four** tools (or aliases via `pr.mcp_tool_overrides`):

| Tool | Used for |
|------|----------|
| `create_pull_request` | Opening each slice's PR |
| `get_pull_request` | Verifying the PR was opened correctly |
| `update_pull_request` | Toggling draft/ready, editing the body |
| `add_issue_comment` | Auto-link comments + (via the Jira MCP) posting PR URLs onto Jira tasks |

The orchestrator validates all four are reachable before Phase 9a starts. Any missing tool aborts the phase before any branch is touched.

**Config (under `.sdlc/config.yaml`):**

```yaml
pr:
  provider: github
  mcp_server: github-mcp           # The MCP server identifier you have configured
  max_loc_per_pr: 400              # Hard cap (additions + deletions)
  max_files_per_pr: 8              # Hard cap
  title_template: "[{epic}][{task_ids}] {summary}"
  draft_by_default: false
  target_branch: main              # Defaults to conventions.base_branch
  auto_link_jira: true             # PR body cites Jira keys for auto-linking;
                                   # Phase 9a also posts PR URLs back to Jira tasks
  commit_strategy: checkout-restore # or "cherry-pick"
  # mcp_tool_overrides:            # Optional — map canonical → MCP-specific names
  #   create_pr: createPullRequest
  #   get_pr: getPullRequest
  #   update_pr: updatePullRequest
  #   add_comment: addIssueComment
```

**Skipping.** Both 8a and 9a are optional. Skipping 8a auto-skips 9a. Skipping 9a after 8a runs leaves `pr-plan.md` for you to open the PRs manually — you can also re-enter Phase 9a later from `progress.yaml`; it is idempotent and only re-tries slices that didn't open cleanly.

### E2E Testing with Zephyr + Playwright (Optional)

When `e2e` is configured, the pipeline adds Zephyr test case management and Playwright automation:

1. **Test Plan phase** generates E2E test cases in Zephyr format — structured with preconditions, numbered steps, test data, and expected results that map directly to Playwright actions
2. **After approval**, Zephyr test cases are created as Jira "Test" issues via the Jira MCP (requires `e2e.zephyr.enabled: true` and a configured Jira MCP)
3. **Implement phase** writes Playwright `.spec.ts` files for the Zephyr test cases linked to each task at `e2e.test_dir`, translating each test step into Playwright actions (`page.click`, `page.fill`) and assertions (`expect(locator).toBeVisible()`)
4. **Review phases** include Playwright files in the review scope

This creates full traceability: Requirement → User Flow → Zephyr Test Case (Jira) → Playwright Test File.

### Knowledge Base Configuration (Optional)

If you have extracted patterns, coding standards, or domain knowledge, you can wire them into the pipeline so each phase automatically uses the relevant context:

```yaml
knowledge_base:
  dir: knowledge_base/
  index: knowledge_base/kb_index.json
  style_guide: knowledge_base/style_guide.md
  repo_structure: knowledge_base/repo_tree.md
  patterns:
    - knowledge_base/patterns_backend_ruby.md
    - knowledge_base/patterns_frontend_react.md
    - knowledge_base/patterns_integrations.md
    - knowledge_base/patterns_testing.md
    - knowledge_base/patterns_validation_complete.md
```

Each phase loads the index and style guide, then the pattern files and past bugs for the code areas its work touches. How every phase uses them (precedence, citing pattern IDs, regression cases, suggesting updates) is one set of rules in `templates/phase-contract.md` §5. `phase_mapping` optionally pins exact files per phase.

Keep the knowledge base to what the code can't tell an agent: unwritten conventions, the why behind choices, gotchas, past bugs and fixes, and documented limits.

**What the knowledge base enables:**

| Phase | KB Benefit |
|-------|-----------|
| Groom | Known bug patterns inform risk assessment and acceptance criteria quality |
| Design | Architecture decisions grounded in real codebase patterns (correct validation system, service boundaries) |
| User Flows | Error flows match real error display patterns from the codebase |
| Test Plan | Regression tests auto-generated from known bug patterns; test conventions enforced |
| Task Breakdown | Accurate file paths and complexity estimates from real repo structure |
| TDD loop | Tests follow exact project conventions (mocking, naming, structure) |
| Code Review | Expert-level anti-pattern detection using 48+ documented bug patterns and gotchas |
| Implement | Generated code follows coding standards, avoids known anti-patterns |

### Template Configuration Notes

`templates.design` is optional: a design template path relative to `bob.module_path`. When it's omitted, the design phase uses its default, `bob-design/templates/technical-design.md` (TL;DR, decision log, MVP scope). `templates/design-template.md` is a ready alternative with a considered-solutions layout; point at it, or at your team's own template, to change the format. Any template you use should still follow `templates/doc-standard.md`.

## Quick Start (First Feature)

1. Ensure `bob.module_path` in `.sdlc/config.yaml` points to this BoB directory.
2. Start with the Product Manager persona:
   - Run `bob-pm`
   - Select `GF` (Groom Feature)
3. Move through architect phases:
   - `DF` (Design Feature)
   - `SR` (Security Review — independent review of the design covering OWASP Top 10 + LLM Top 10)
   - `UF` (User Flows)
4. Create validation and execution plan:
   - `TP` (Test Plan — includes mandatory `TC-SEC-` and `TC-SEC-AI-` cases driven by `SR` findings)
   - `TB` (Task Breakdown)
5. Move to development:
   - `IM` (Implement), once per task: it agrees the test seams with you, then builds the task one failing test at a time
   - `RC` (Review Code)

At each phase, review the generated artifact before proceeding.

## How To Run

### Persona mode (recommended)

| Persona | Invoke | Common actions |
|---|---|---|
| Product Manager | `bob-pm` | `GF`, `TP`, start/resume flow |
| Architect (Technical & Security) | `bob-architect` | `DF`, `SR`, `UF`, `TB` |
| Developer | `bob-dev` | `TD`, `RT`, `IM`, `RC` |

### Orchestrator mode (single entry point)

```text
bob-orchestrate
```

Or start with natural language, such as: `start SDLC`.

### Direct phase commands

| Command | Purpose |
|---|---|
| `bob-groom` | Create feature spec |
| `bob-design` | Produce technical design |
| `bob-security-review` | Independent security review (OWASP Top 10 + LLM Top 10), produces `security-review.md` |
| `bob-user-flows` | Map user paths and edge cases (and abuse paths from security review) |
| `bob-test-plan` | Build comprehensive test plan including `TC-SEC-` and `TC-SEC-AI-` cases |
| `bob-task-breakdown` | Split the feature into vertical-slice tasks with acceptance criteria, linked tests and blockers |
| `bob-tdd` | The red-green loop: agree seams, then one failing test and the code that passes it, repeated (`TD`); used by `bob-implement` |
| `bob-code-review` | Review the feature's tests and code (security checklist for traditional + LLM risks) |
| `bob-implement` | Build one task test-first until its tests pass and its acceptance criteria are met (`IM`), under secure-by-default rules |
| `bob-ui-mock` | Optional UI mock generation (supporting skill) |

## Outputs and Project Layout

Per-feature artifacts are stored under `<artifact_dir>/<feature-slug>/`:

```text
.sdlc/
  config.yaml
  my-feature/
    progress.yaml
    feature-spec.md           # Includes §10 AI-Driven Profile + §11 Security Callouts (groom)
    prompt.md                 # Only for AI-driven features — canonical LLM prompt(s), tools, untrusted-content wrapping
    technical-design.md       # TL;DR, decision log, MVP scope; read by every later phase
    security-review.md        # Architect (Security) — OWASP Top 10 + LLM Top 10 findings, groom-callout resolutions, prompt edits
    user-flows.md
    test-plan.md              # Includes TC-SEC- and TC-SEC-AI- security cases
    tasks.md                  # Task statuses updated as Phase 7 completes each task
    manual-test-checklist.md  # Manual test cases, appended per task
    review-code.md
    pr-plan.md                # Phase 8a (optional) — byte-sized PR split plan
    jira-sync.md              # Jira issue registry (EPIC, tasks, Zephyr tests)
    pr-sync.md                # Phase 9a (optional) — opened-PR registry
    manual-test-checklist.md  # Manual test cases for QA
```

Test files and source files are written to your actual project directories based on each configured stack's `test_dir` and `source_dirs`. For single-stack projects this is `stack.backend.*` / `stack.frontend.*`; for multi-stack projects (e.g., workspaces with several backends and frontends) it is each entry under `stack.backends[]` / `stack.frontends[]`. See `bob-orchestrate/resources/stacks.md` for the full normalization rules.

## Prototype Verification

Every Phase 7 run ends with `bob-verify`, and a build counts as working only when one run shows all three gates green:

1. **CI green** on the pushed commit (BoB pushes only with your OK, or `verify.ci.auto_push: true`).
2. **App up** using the launch command **you** supply in `.sdlc/config.yaml` → `verify.launch` (BoB asks for it before Phase 7 and never makes one up), with a ready check and timeout.
3. **Smoke flow passes**: a 3–8 step test of the workflow just built (from `user-flows.md`, confirmed by you), run against the live app, with a screenshot or response saved per step.

Evidence for each gate lands in `.sdlc/<feature>/verify/<run-id>/`. A red gate re-opens the task that owns it; you can accept a red gate only explicitly, and that's recorded. Run it any time with the dev persona's `[VP]`.

## Eval-Driven Development (AI features)

When grooming marks a feature `ai_driven: true`, BoB builds it **eval first**:

1. **Golden dataset**: groom drafts it, design refines it, security review adds adversarial cases; you supply reference outputs for the main cases.
2. **Eval plan (Phase 4a, `bob-eval`)**: quality criteria you confirm, split into deterministic checks and judged criteria; a 1–5 rubric with anchors; an LLM-as-a-judge prompt run on `models.review` (never the generating model); a dev/holdout split; and **thresholds you set**.
3. **Eval harness first**: the first AI task builds the harness in your project and records a baseline. Every later AI task iterates until the dev-split thresholds are met; prompt changes go into `prompt.md` with the run that justified them.
4. **Human-in-the-loop scoring**: people score a blind sample with the same rubric. BoB measures judge–human agreement and only trusts the judge where it agrees; human scores always win.
5. **Release gate**: a single holdout run must meet your thresholds, or you explicitly accept the gap. Code review checks the eval report.

Every run records the prompt version, models, judge version and scores, so results can be reproduced and audited.

## Your Definition of Done

Every phase has a **definition of done** that you write, not the agent. Before a phase runs (at the plan-mode hand-off, or when you call a skill directly), the agent asks what has to be true for you to accept its output. It may help make each item checkable ("under what latency?"), but it never drafts items for you; its own checklists are only its minimum bar. Before the approval gate it reports every item as met (with evidence), not met, or yours to check, and **Approve** is only offered once each one is met, confirmed by you, or waived by you.

Team-wide starting points can live in `.sdlc/config.yaml` under `definition_of_done.<phase>`; you accept or edit them per feature. For Phase 7 you set it once and it applies to every task. The full protocol is in [`templates/definition-of-done.md`](templates/definition-of-done.md).

## Plan Grill (end of planning)

Once the technical design is approved, the orchestrator grills you on the spec and design: rounds of numbered questions, each with a recommended answer, until every decision later phases depend on is settled (limits, error and empty states, data migration, rollout, cross-stack contracts, AI behaviour). It uses Matt Pocock's grilling skill (`/mattpocock-skills:grill-me`) when the plugin is installed and runs the same interview itself otherwise. Answers that change the spec or design are applied as approved diffs. Skip it for a feature by saying so, or turn it off by default with `plan_grill.enabled: false`. See [`templates/plan-grill.md`](templates/plan-grill.md).

## Phase Boundary Protocol

Every phase (except Phase 1 Groom and Phase 9a PR Create) ends with a two-step protocol the orchestrator runs **before** the next phase begins. This is a deliberate slowdown — the slowdown is the point. Phase 9a is orchestrator-driven and runs its own per-PR confirmation gate in place of the standard protocol.

### 1. Back-propagation review (explicit, never automatic)

After each completed phase, the orchestrator asks:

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

- **Tech-spec edits never silently rewrite the feature spec.** Even when you pick `[Y]`, the orchestrator proposes the upstream edit as a unified diff and waits for a per-file approval before applying it.
- If you do apply an upstream edit, the orchestrator lists every completed downstream phase that reads the edited artifact. You then choose `[A]` mark all stale, `[S]` mark a subset, or `[N]` accept the drift. Re-running stale phases is your choice — never automatic.
- `[D]` (Defer) records the divergence as accepted drift in `progress.yaml`. All deferred drift is replayed back to you in the final pipeline summary so nothing is silently forgotten.

### 2. Plan-Mode hand-off before the next phase

Before the orchestrator launches the next phase, it switches the IDE into **Plan Mode** via `SwitchMode` and presents a short plan:

- **Phase**: name and number
- **Skill**: `bob-<phase>` (with absolute path)
- **Model**: which of `models.thinking` / `models.generation` / `models.review`
- **Inputs**: artifacts being passed to the sandbox
- **Output**: artifact the sandbox will write
- **Stale phases** (if any): list of upstream-impacted phases the user already chose to mark stale

You confirm, refine, or stop the plan in Plan Mode. Only after you confirm does the orchestrator switch back to Agent Mode and run the phase. This means:

- No tool call ever fires for the next phase without your explicit go-ahead at the boundary.
- Refining the plan (different inputs, skip a UI mock, re-run a stale phase first) happens in Plan Mode where the orchestrator cannot accidentally start writing files.

### Resume across sessions

If you quit and resume later, the orchestrator detects any phase whose back-propagation review was never completed (`back_propagation.reviewed: false` in `progress.yaml`) and runs the prompt for that phase before continuing. The Plan-Mode hand-off also fires unconditionally at every resume that has a next phase.

### Stale phases

A phase you mark stale gets `status: stale_review_needed` in `progress.yaml`. The orchestrator raises it again in the next Plan-Mode hand-off, and re-running the phase sets it back to `completed`. Conversation logs, `.sdlc/config.yaml`, `ui-mock.html` and source/test trees never make a phase stale. Edits you make to artifacts outside the orchestrator aren't detected automatically; tell the orchestrator about them and it runs the same `[A]/[S]/[N]` prompt.

## Resume Behavior

`progress.yaml` tracks phase state and enables resume without re-running completed work.

Typical statuses:

- `pending`
- `in_progress`
- `completed`
- `skipped`
- `stale_review_needed`

If a phase was partially completed, rerun that phase command and continue from the latest artifact state.

## Recommended Team Workflow

1. Product owner or PM runs `GF`.
2. Architect owns `DF`, `SR` (Security Review), and `UF`.
3. PM/QA aligns on `TP` (security cases inherited from `SR` are mandatory).
4. Engineer performs `TB`, `TD`, `IM` under the secure-by-default rules.
5. Independent reviewer runs `RT` and `RC`; security findings escalate to **Block** by default (see `bob-code-review` security-severity floor).
6. Merge only after review artifacts are approved.

This division keeps accountability clear and reduces single-agent bias.

## Distribution Checklist (for sharing this module)

Before publishing to other repos or teams:

- Keep template files versioned under `templates/` within this module
- Document the `bob.module_path` value consumers should use
- Ensure schema docs reflect actual config behavior
- Include at least one end-to-end example feature artifact set
- Tag releases when changing artifact format expectations
- Verify all skill `SKILL.md` files and templates are self-contained (no references outside the module)

## Troubleshooting

### No artifacts are generated

- Confirm `.sdlc/config.yaml` exists and is valid YAML
- Confirm `bob.module_path` points to a valid directory containing `bob-*` skill folders
- Confirm `project.artifact_dir` is writable
- Ensure the phase command you ran matches prerequisites (for example, design requires feature spec)

### Skills or templates not found

- Verify `bob.module_path` is correct (absolute path, or relative to the target project root)
- Run `ls <bob.module_path>/bob-orchestrate/` to confirm the module is accessible
- If using a relative path, ensure you're running from the target project root
- After a BMad Method install, run the **`bmad-help`** skill to confirm tool wiring (see [BMad Method (official installer)](#bmad-method-official-installer))

### Generated files appear in the wrong directory

- Verify each stack's `source_dirs` and `test_dir`:
  - Single-stack projects: `stack.backend.*` and `stack.frontend.*`
  - Multi-stack projects: every entry under `stack.backends[]` and `stack.frontends[]`
- Check whether your repo has multiple roots or nested workspaces
- For multi-stack projects, confirm that Phase 2's "Stacks in Scope" table in `technical-design.md` lists the stack the file belongs to — if a stack was incorrectly marked out-of-scope, downstream phases will skip it

### Design format is not what you expected

- Check `templates.design` in `.sdlc/config.yaml`
- Prefer explicit template path if you need strict consistency

### Review phases use the wrong model

- Confirm `models.review` is set in `.sdlc/config.yaml`
- Confirm your runtime/orchestrator supports per-phase model routing

## FAQ

### Can I use only part of the pipeline?

Yes. You can run any phase directly, but quality is best when upstream artifacts exist.

### Can I customize templates?

Yes. Add your own templates and point config to the custom path.

### Is this tied to a specific language stack?

No. The module is stack-agnostic and driven by `config.yaml`.

### How do I create a knowledge base for my project?

The knowledge base is a collection of markdown files containing extracted patterns, coding standards, and domain knowledge. To create one:

1. **Style guide**: Extract from your ESLint, Prettier, tsconfig, and RuboCop configs. Document import ordering, naming conventions, and coding rules.
2. **Repo structure**: Generate a tree of your repository's key directories and annotate what each area contains.
3. **Bug patterns**: As you fix bugs, document the root cause, fix pattern, affected code areas, and example tickets. Use a structured format with pattern IDs for cross-referencing.
4. **Validation/architecture patterns**: Document how validation works across your stack, which systems exist, and when to use each one.
5. **Index**: Create a JSON index mapping keywords, code areas, and categories to pattern IDs for fast lookup.

Place all files in a `knowledge_base/` directory and configure them in `.sdlc/config.yaml`.

### Do I need a Jira EPIC before starting?

No. The SDLC pipeline works without Jira. You can explore ideas, generate specs, designs, and even code without an EPIC. When you're ready to commit to delivery, provide the EPIC key and everything gets synced. You can also skip Jira sync entirely for exploratory or prototype work.

### Can I sync to Jira at any point during the pipeline?

Yes. Say "link to EPIC PROJ-1234" at any time. The orchestrator will offer natural sync points after task breakdown and after code review, but you're never forced to sync before you're ready.

### Can I control which KB files load per phase?

Yes. `knowledge_base.phase_mapping` pins exact files per phase. Without it, each phase loads the index and style guide plus the entries for the code areas it touches.

## License

MIT
