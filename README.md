# BMAD SDLC Automation Module (SDA)

The SDA module brings a structured, repeatable Software Development Lifecycle to BMAD. It takes a feature from initial idea through specification, design, testing strategy, implementation code generation, and review, with human checkpoints between phases.

This README is written as a complete user guide for first-time setup and day-to-day use.

## About this repository

**bmad-sdlc-module** is the **BMAD SDLC Automation (SDA)** package: a collection of **skills** (`bmad-sda-*`), **templates**, and optional **knowledge base** samples that extend [BMad Method](https://docs.bmad-method.org/) with a structured SDLC pipeline (grooming → design → tests → code → review → Jira).

- This repo is **not** the core [BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD) framework; that project ships the `bmad-method` CLI, core modules, and installer. **This repo is add-on content** you install as a **custom source** next to (or without) official modules such as **BMM** (`bmm`).
- Runtime behavior in your application is driven by **`.sdlc/config.yaml`** at the project root, especially **`sda.module_path`**, which must resolve to the folder that contains **`bmad-sda-orchestrate/`** (skills and `templates/` load from there).
- First-time wiring is automated by **`npm run init`** / **`node scripts/init-sda.mjs`** (see [Quick setup](#quick-setup-interactive-wizard)); `package.json` only declares the **`init`** script and Node **20+** (`engines`).

## Who This Is For

- Teams using BMAD who want consistent SDLC artifacts and implementation flow
- Engineers who want test-first code generation with review checkpoints
- Tech leads who need traceability from requirements to generated tests/code

## What You Get

The module provides a structured pipeline with human review gates between phases:

| # | Phase | Skill | Output |
|---|---|---|---|
| 1 | Feature Grooming | `bmad-sda-groom` | `feature-spec.md` (+ `prompt.md` if AI-driven) |
| 2 | Technical Design | `bmad-sda-design` | `technical-design.md` (canonical, long) + `design-brief.md` (3–5 pages, reviewer-friendly) |
| 2b | **Security Review** | `bmad-sda-security-review` | `security-review.md` |
| 3 | User Flows | `bmad-sda-user-flows` | `user-flows.md` |
| 4 | Test Plan | `bmad-sda-test-plan` | `test-plan.md` |
| 5 | Task Breakdown | `bmad-sda-task-breakdown` | `tasks.md` |
| 6 | TDD Generation | `bmad-sda-tdd` | Test files in project test dirs |
| 6a | TDD Review | `bmad-sda-code-review` | `review-tdd.md` |
| 7 | Generate Code | `bmad-sda-scaffold` | Source code in project dirs |
| 8 | Review Code | `bmad-sda-code-review` | `review-code.md` |
| 8a | **PR Plan** *(optional)* | `bmad-sda-pr-plan` | `pr-plan.md` (byte-sized PR slices) |
| 9 | Jira Sync | orchestrator-driven | `jira-sync.md` (tasks + test cases in Jira) |
| 9a | **PR Create** *(optional, final delivery step)* | `bmad-sda-pr-create` (orchestrator-driven, calls GitHub MCP) | `pr-sync.md` (opened-PR registry) |

Optional / supporting skills (not in the numbered pipeline above): **`bmad-sda-ui-mock`** (renders wireframe and high-fidelity mocks at phases 1a / 2a when used).

### Security in the pipeline

The **Architect** persona owns both Technical Architecture **and** Security. Security is woven through the pipeline rather than tacked on at the end:

- **Phase 1 — Grooming** runs a lightweight, **non-blocking** security challenge. Concerns are recorded as `SC-NNN` callouts in `feature-spec.md` §11 and forwarded to Phase 2b. Groom also detects whether the feature is **AI-driven**, and if so, produces a draft `prompt.md` (system prompt, user template, tool definitions, untrusted-content wrapping, refusal rules) in the artifact directory. The feature is tagged with its AI Surface Kind, planned provider/model, untrusted-content sources, tool-calling profile, and data classification.
- **Phase 2b — Security Review** runs an independent review of the technical design covering OWASP Top 10, CWE Top 25, and the **OWASP LLM Top 10** (direct + indirect **prompt injection**, insecure output handling, hallucinated dependencies / **slopsquatting**, excessive agency, sensitive-data-in-prompts). Every groom callout MUST be Resolved, Waived, or Carried Forward in the review's findings. For AI-driven features, Phase 2b reads `prompt.md` and emits concrete prompt edits as part of its hand-off notes. Findings flow forward as explicit hand-off notes consumed by user flows, test plan, TDD, scaffold, and code review.
- **Phase 4 — Test Plan** carries those findings into mandatory `TC-SEC-` (traditional) and `TC-SEC-AI-` (LLM-specific) test cases, including direct + indirect prompt injection, insecure output handling, system-prompt extraction probes, excessive-agency gating, and slopsquatting checks.
- **Phase 6 — TDD** generates runnable security tests with concrete payloads against a mocked LLM gateway (no real provider calls in unit / integration security tests). Prompt-injection tests are anchored to the canonical prompts in `prompt.md`.
- **Phase 7 — Scaffold** applies secure-by-default code-generation rules (parameterized queries, contextual output encoding, secret hygiene, untrusted-content wrapping for prompts, no direct provider SDK calls, no invented dependencies / APIs). For AI-driven features, scaffold uses the prompts in `prompt.md` verbatim — no silent edits.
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
| `--custom-source <paths>` | Comma-separated **local paths** or **Git URLs** of custom modules. This repo’s root is valid: it contains multiple **`bmad-sda-*/SKILL.md`** trees (**direct discovery**—one module, no `.claude-plugin/marketplace.json` required at repo root). |
| `--tools <ids>` | e.g. **`cursor`**, **`claude-code`**, or comma-separated; **`none`** skips IDE integration. |
| `--yes` / `-y` | Non-interactive; accept defaults where applicable. |
| `--action quick-update` | Refresh modules from recorded sources (see [install docs](https://docs.bmad-method.org/how-to/install-bmad/)). |

Older docs may mention **`--custom-content`**; the current CLI uses **`--custom-source`** (see [Install custom and community modules](https://docs.bmad-method.org/how-to/install-custom-modules/)).

### After install

- Run the **`bmad-help`** skill in your IDE to confirm the installation (recommended upstream).
- Point your app’s **`.sdlc/config.yaml`** → **`sda.module_path`** at the directory that contains **`bmad-sda-orchestrate/`** (often the same **local path** you passed to **`--custom-source`**; if you installed only from a Git URL, locate the materialized module under **`_bmad/`** and set **`module_path`** to the parent of **`bmad-sda-orchestrate/`**).

### Further reading

- [Install BMad](https://docs.bmad-method.org/how-to/install-bmad/)
- [Install custom and community modules](https://docs.bmad-method.org/how-to/install-custom-modules/)
- [Non-interactive installation](https://docs.bmad-method.org/how-to/non-interactive-installation/)
- Upstream repo: [github.com/bmad-code-org/BMAD-METHOD](https://github.com/bmad-code-org/BMAD-METHOD)

## Repository layout

| Path | Role |
|------|------|
| **`scripts/init-sda.mjs`** | Interactive / CI setup: BMad install + config, or git clone fallback; writes **`.sdlc/config.yaml`**. |
| **`package.json`** | **`npm run init`** → wizard; **`engines.node`** `>=20`. |
| **`bmad-sda-orchestrate/`** | Pipeline entry / resume; **`resources/config-schema.md`** describes `.sdlc/config.yaml`. |
| **`bmad-sda-groom/`** … **`bmad-sda-scaffold/`** | Phase skills (SKILL + `bmad-manifest.json` + templates where applicable). |
| **`bmad-sda-pm/`**, **`bmad-sda-architect/`**, **`bmad-sda-dev/`** | Persona entry skills. |
| **`bmad-sda-ui-mock/`** | Optional UI mock skill (not in the main 9-phase table). |
| **`templates/`** | Shared design template(s); paths in config are relative to **`sda.module_path`**. |
| **`knowledge_base/`** | Optional sample KB + **`kb_index.json`** for `knowledge_base` config. |
| **`SAMPLE_USAGE.md`** | Walkthrough prompts and expected artifacts. |

## Prerequisites

Before installing:

- A **BMad-compatible environment** (e.g. **Cursor** or **Claude Code** with skills enabled) when you use tool integration from **`npx bmad-method install`**.
- A **target application repository** where generated code and **`.sdlc/`** artifacts should live.
- **`.sdlc/config.yaml`** populated for your stack (use [Quick setup](#quick-setup-interactive-wizard) to generate one, or copy from [Configuration](#configuration)).
- **[Node.js 20+](https://nodejs.org)** for the init wizard and for **`npx bmad-method install`**. **`git`** on `PATH` is required only for the wizard’s **no-npm** fallback (clone path).

## Installation

The SDA module is a standalone project. It does **not** need to live inside your target project — it just needs to be reachable by path. Read **[About this repository](#about-this-repository)** and **[BMad Method (official installer)](#bmad-method-official-installer)** first if you are new to BMad vs this repo.

### Quick setup (interactive wizard)

From a clone of this repository, run a single **npm init–style** flow. It always asks for **directories** (application root, BMad install root when using npm, clone destination when using git), then writes **`.sdlc/config.yaml`** with **`sda.module_path`**, Jira placeholder, and a **stack preset**: **`ruby-react`** (Rails + React), **`python-react`** (FastAPI + React), or **`python-api`** (FastAPI + React under `web/`).

Requirements: **Node.js 20+**.

**If npm is on your PATH:** the wizard runs **`npx bmad-method install`** with **`--modules bmm`** and **`--custom-source`** set to your SDA skills directory (this repo by default), then writes config. You choose BMad tools (e.g. `cursor`).

**If npm is not found:** the wizard uses **git clone** for the SDA repo. You are prompted for **Git URL** and **clone destination**; set **`BMAD_SDLC_GIT_URL`** in the environment for a default URL, or paste your org’s clone URL. Non-interactive **`--yes`** without npm requires **`BMAD_SDLC_GIT_URL`** or **`--git-url=`** plus **`--clone-to=`**.

```bash
cd /path/to/bmad-sdlc-module
npm run init
# or:
node scripts/init-sda.mjs
```

Non-interactive (requires a valid **`--custom-source`** when npm exists, or **`git`** + **`--clone-to`** when npm is missing):

```bash
npm run init -- --yes --dir=/path/to/your-app --preset=ruby-react
npm run init -- --yes --dir=/path/to/your-app --custom-source=/path/to/bmad-sdlc-module --bmad-dir=/path/to/your-app
# Without npm (uses git):
BMAD_SDLC_GIT_URL=https://github.com/your-org/bmad-sdlc-module.git npm run init -- --yes --dir=/path/to/your-app --clone-to=/path/to/bmad-sdlc-module
```

Use **`--force`** to overwrite an existing `.sdlc/config.yaml`. Presets: **`ruby-react`**, **`python-react`**, **`python-api`**.

The wizard also asks whether to enable the **artifact ledger** (a separate versioned repo that records every approved phase). Skip it for now and turn it on later by editing `.sdlc/config.yaml -> artifacts.enabled` — see [Artifact Versioning](#artifact-versioning-optional). Non-interactive flags: `--artifacts`, `--artifacts-repo=`, `--artifacts-mode=org_wide|per_project|per_team`, `--artifacts-project=`, `--artifacts-team=`, `--artifacts-auth=ssh|app|pat`. Or `--no-artifacts` to skip the prompt.

Environment variables for CI: **`BMAD_SDA_TARGET`**, **`BMAD_SDA_BMAD_DIR`**, **`BMAD_SDA_CUSTOM_SOURCE`**, **`BMAD_SDA_TOOLS`**, **`BMAD_SDA_PRESET`**, **`BMAD_SDA_ARTIFACT_DIR`**, **`BMAD_SDA_CLONE_TO`**, **`BMAD_SDLC_GIT_URL`**, **`BMAD_ARTIFACTS_REPO`**, **`BMAD_ARTIFACTS_MODE`**, **`BMAD_ARTIFACTS_PROJECT`**, **`BMAD_ARTIFACTS_TEAM`**, **`BMAD_ARTIFACTS_AUTH`**, **`BMAD_ARTIFACTS_TOKEN`**.

After this wizard, when **npm** was used, you normally **do not** need to repeat **Option 3** for the same **`--directory`** / **`--custom-source`** paths—the installer has already run.

### Option 1: Clone as a sibling project (recommended for teams)

```bash
# In your workspace (e.g., ~/code/bmad/)
git clone <sda-repo-url> bmad-sdlc-module

# In your target project's .sdlc/config.yaml, point to it:
#   sda:
#     module_path: /absolute/path/to/bmad-sdlc-module
#   — or —
#     module_path: ../bmad-sdlc-module    (relative to project root)
```

### Option 2: Install into the target project

```bash
# From your target project root
cp -r /path/to/bmad-sdlc-module ./_bmad

# In .sdlc/config.yaml:
#   sda:
#     module_path: ./_bmad
```

### Option 3: BMad Method installer only (manual)

Use this if you are **not** using [Quick setup](#quick-setup-interactive-wizard) and want to run the upstream installer yourself. Full behavior, flags, and post-install checks are in **[BMad Method (official installer)](#bmad-method-official-installer)** above.

**Interactive:** From your **target project**, run `npx bmad-method install`, select modules and tools, then add this repo when prompted for a **custom source** (HTTPS, SSH, `~/…`, or local path to a clone).

**Non-interactive — core + custom SDA only** (no official `bmm`):

```bash
npx bmad-method install \
  --directory . \
  --custom-source /absolute/path/to/bmad-sdlc-module \
  --tools cursor \
  --yes
```

**Non-interactive — `bmm` + this module** (typical):

```bash
npx bmad-method install \
  --directory . \
  --modules bmm \
  --custom-source /absolute/path/to/bmad-sdlc-module \
  --tools cursor \
  --yes
```

Then set **`sda.module_path`** in **`.sdlc/config.yaml`** as described in the BMad Method section and [Configuration](#configuration).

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

sda:
  # Directory containing bmad-sda-orchestrate/ (absolute or relative to project root).
  # After a local --custom-source install, this is usually the same path passed to --custom-source.
  module_path: /path/to/bmad-sdlc-module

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
  design: templates/cog-technical-design.md   # Resolved relative to sda.module_path
  spec_evaluation: true

jira:
  project_key: HCL
  # epic_key: HCL-1234          # Optional here — orchestrator prompts when ready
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
3. You can provide the EPIC key at any time by saying "link to EPIC HCL-1234"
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
  project_key: HCL             # Your Jira project
  # epic_key: HCL-1234         # Can set upfront or provide later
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
| 8a | PR Plan | `bmad-sda-pr-plan` | `pr-plan.md` — deterministic split of the diff into independent slices |
| 9a | PR Create | `bmad-sda-pr-create` (orchestrator-driven, calls GitHub MCP) | `pr-sync.md` — registry of opened PRs |

**Why byte-sized PRs?** Each slice targets ~30 minutes of review time. The planner enforces hard caps: `<= 400 changed LOC` AND `<= 8 files` per PR by default. Slices are grouped by repo, then by parallel stream from `tasks.md`, then greedily bin-packed.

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
3. **TDD phase** reads the Zephyr test cases and generates Playwright `.spec.ts` files at `e2e.test_dir`, translating each test step into Playwright actions (`page.click`, `page.fill`) and assertions (`expect(locator).toBeVisible()`)
4. **Review phases** include Playwright files in the review scope

This creates full traceability: Requirement → User Flow → Zephyr Test Case (Jira) → Playwright Test File.

### Knowledge Base Configuration (Optional)

If you have extracted patterns, coding standards, or domain knowledge, you can wire them into the pipeline so each phase automatically uses the relevant context:

```yaml
knowledge_base:
  dir: knowledge_base/
  index: knowledge_base/kb_index.json
  style_guide: knowledge_base/nutella_style_guide.md
  repo_structure: knowledge_base/nutella_repo_tree.md
  patterns:
    - knowledge_base/patterns_backend_ruby.md
    - knowledge_base/patterns_frontend_react.md
    - knowledge_base/patterns_magma_analytics.md
    - knowledge_base/patterns_testing.md
    - knowledge_base/patterns_validation_complete.md
```

Each phase loads the subset of KB files relevant to its task. For example, the code review phase loads all patterns plus the style guide, while the task breakdown phase only needs the style guide and repo structure. See `config-schema.md` for the full default mapping and how to override it with explicit `phase_mapping`.

**What the knowledge base enables:**

| Phase | KB Benefit |
|-------|-----------|
| Groom | Known bug patterns inform risk assessment and acceptance criteria quality |
| Design | Architecture decisions grounded in real codebase patterns (correct validation system, service boundaries) |
| User Flows | Error flows match real error display patterns from the codebase |
| Test Plan | Regression tests auto-generated from known bug patterns; test conventions enforced |
| Task Breakdown | Accurate file paths and complexity estimates from real repo structure |
| TDD | Tests follow exact project conventions (mocking, naming, structure) |
| Code Review | Expert-level anti-pattern detection using 48+ documented bug patterns and gotchas |
| Scaffold | Generated code follows coding standards, avoids known anti-patterns |

### Template Configuration Notes

`templates.design` accepts either:

- A style token such as `COG`, `ADR`, or `RFC`
- A template path relative to `sda.module_path`, such as `templates/cog-technical-design.md`

Using an explicit path is recommended for distribution because it avoids ambiguity and ensures consistent formatting across environments.

## Quick Start (First Feature)

1. Ensure `sda.module_path` in `.sdlc/config.yaml` points to this SDA module directory.
2. Start with the Product Manager persona:
   - Run `bmad-sda-pm`
   - Select `GF` (Groom Feature)
3. Move through architect phases:
   - `DF` (Design Feature)
   - `SR` (Security Review — independent review of the design covering OWASP Top 10 + LLM Top 10)
   - `UF` (User Flows)
4. Create validation and execution plan:
   - `TP` (Test Plan — includes mandatory `TC-SEC-` and `TC-SEC-AI-` cases driven by `SR` findings)
   - `TB` (Task Breakdown)
5. Move to development:
   - `TD` (Generate TDD)
   - `RT` (Review TDD)
   - `GC` (Generate Code)
   - `RC` (Review Code)

At each phase, review the generated artifact before proceeding.

## How To Run

### Persona mode (recommended)

| Persona | Invoke | Common actions |
|---|---|---|
| Product Manager | `bmad-sda-pm` | `GF`, `TP`, start/resume flow |
| Architect (Technical & Security) | `bmad-sda-architect` | `DF`, `SR`, `UF`, `TB` |
| Developer | `bmad-sda-dev` | `TD`, `RT`, `GC`, `RC` |

### Orchestrator mode (single entry point)

```text
bmad-sda-orchestrate
```

Or start with natural language, such as: `start SDLC`.

### Direct phase commands

| Command | Purpose |
|---|---|
| `bmad-sda-groom` | Create feature spec |
| `bmad-sda-design` | Produce technical design |
| `bmad-sda-security-review` | Independent security review (OWASP Top 10 + LLM Top 10), produces `security-review.md` |
| `bmad-sda-user-flows` | Map user paths and edge cases (and abuse paths from security review) |
| `bmad-sda-test-plan` | Build comprehensive test plan including `TC-SEC-` and `TC-SEC-AI-` cases |
| `bmad-sda-task-breakdown` | Create implementable tasks with dependencies |
| `bmad-sda-tdd` | Generate failing tests (red phase) — includes runnable security tests |
| `bmad-sda-code-review` | Review TDD or generated code output (security checklist for traditional + LLM risks) |
| `bmad-sda-scaffold` | Generate source code to satisfy tests (`GC`) under secure-by-default rules |
| `bmad-sda-ui-mock` | Optional UI mock generation (supporting skill) |
| `bmad-sda-projects` | Project switcher: list / add / switch / status / doctor across multiple BMAD projects |

## Outputs and Project Layout

Per-feature artifacts are stored under `<artifact_dir>/<feature-slug>/`:

```text
.sdlc/
  config.yaml
  my-feature/
    progress.yaml
    feature-spec.md           # Includes §10 AI-Driven Profile + §11 Security Callouts (groom)
    prompt.md                 # Only for AI-driven features — canonical LLM prompt(s), tools, untrusted-content wrapping
    technical-design.md       # Canonical engineering spec (long; consumed by every downstream phase)
    design-brief.md           # 3–5 page reviewer-friendly distillation of technical-design.md (Phase 2 review surface)
    security-review.md        # Architect (Security) — OWASP Top 10 + LLM Top 10 findings, groom-callout resolutions, prompt edits
    user-flows.md
    test-plan.md              # Includes TC-SEC- and TC-SEC-AI- security cases
    tasks.md
    review-tdd.md
    review-code.md
    pr-plan.md                # Phase 8a (optional) — byte-sized PR split plan
    jira-sync.md              # Jira issue registry (EPIC, tasks, Zephyr tests)
    pr-sync.md                # Phase 9a (optional) — opened-PR registry
    manual-test-checklist.md  # Manual test cases for QA
```

Test files and source files are written to your actual project directories based on each configured stack's `test_dir` and `source_dirs`. For single-stack projects this is `stack.backend.*` / `stack.frontend.*`; for multi-stack projects (e.g., Highspot workspaces with several backends and frontends) it is each entry under `stack.backends[]` / `stack.frontends[]`. See `bmad-sda-orchestrate/SKILL.md` → "Stack Resolution & Multi-Stack Handling" for the full normalization rules.

## Project Switcher (working on multiple projects)

When you have more than one BMAD-driven project on your machine, the **project switcher** keeps track of them so you can hop between them without remembering paths.

State lives **per-user** under `~/.bmad/`:

| File | Purpose |
|------|---------|
| `~/.bmad/projects.json` | Registry of projects: `name`, `root`, `added`, `last_active`, `notes`. |
| `~/.bmad/state.json` | Active-project pointer (`current_project`) used by the orchestrator when no `.sdlc/config.yaml` is present in the cwd. |

Each entry stores **only** the friendly name and the absolute root. Everything else (Jira key, `sda.module_path`, artifact dir, feature progress) is read on demand from the project's own `.sdlc/config.yaml`, so the registry can never go stale.

### CLI usage

From inside this repo:

```bash
npm run projects                                       # list all projects
npm run projects -- current                            # show the active one
npm run projects -- add --path=/path/to/app --current  # register and make current
npm run projects -- switch project-name                # set active project
npm run projects -- status                             # feature progress for current
npm run projects -- doctor                             # health-check every project
npm run projects -- remove project-name --yes
npm run projects -- rename old-name new-name
npm run projects -- path                               # print just the root path
```

From anywhere on disk (works without an SDA-repo cwd):

```bash
node /path/to/bmad-sdlc-module/scripts/bmad-projects.mjs list
```

A useful shell alias for daily work:

```bash
alias bmad-projects="node /path/to/bmad-sdlc-module/scripts/bmad-projects.mjs"
# Jump into the current project:
cd "$(bmad-projects path)"
```

### IDE / agent usage

The **`bmad-sda-projects`** skill exposes the same operations through a menu when you invoke it inside Cursor / Claude Code:

| Menu | Action |
|------|--------|
| `[LP]` | List projects |
| `[CP]` | Current project |
| `[AP]` | Add project |
| `[SP]` | Switch project |
| `[ST]` | Status (current project's features) |
| `[MV]` | Rename project |
| `[RP]` | Remove project (does NOT delete files) |
| `[DR]` | Doctor (health-check all) |
| `[PP]` | Print path |

### Auto-registration

`npm run init` automatically registers the project it sets up and marks it current. You only need `[AP] Add Project` for projects that already have a `.sdlc/config.yaml` from a different setup path.

### Orchestrator integration

The orchestrator's setup looks for `.sdlc/config.yaml` in three places, in order:

1. The **current working directory** (most explicit).
2. The **active project root** from `~/.bmad/state.json` (lets you launch the orchestrator from anywhere as long as you've set a current project).
3. **Prompt the user** to create one (and auto-register it).

This means the typical multi-project workflow becomes:

```bash
bmad-projects switch my-app          # set active
cd "$(bmad-projects path)"           # jump there
# … run bmad-sda-orchestrate or any phase skill in your IDE …

bmad-projects switch other-app       # switch context
cd "$(bmad-projects path)"
```

### What does NOT happen

- The CLI never modifies your shell working directory — only the user can `cd`. The output always tells you the absolute path so you can copy / substitute it.
- Removing a project from the registry does **not** delete any files on disk.
- The registry never caches Jira keys, model choices, or artifact dirs — those are always read live from the project's `.sdlc/config.yaml`.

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
- If you do apply an upstream edit, the orchestrator runs the **drift detector** (`scripts/bmad-drift.mjs`) and lists every downstream phase that consumed the previous version, with the *specific* changed input per phase. You then choose `[A]` mark all stale, `[S]` mark a subset, or `[N]` accept the drift. Re-running stale phases is your choice — never automatic.
- `[D]` (Defer) records the divergence as accepted drift in `progress.yaml`. All deferred drift is replayed back to you in the final pipeline summary so nothing is silently forgotten.

### 2. Plan-Mode hand-off before the next phase

Before the orchestrator launches the next phase, it switches the IDE into **Plan Mode** via `SwitchMode` and presents a short plan:

- **Phase**: name and number
- **Skill**: `bmad-sda-<phase>` (with absolute path)
- **Model**: which of `models.thinking` / `models.generation` / `models.review`
- **Inputs**: artifacts being passed to the sandbox
- **Output**: artifact the sandbox will write
- **Stale phases** (if any): list of upstream-impacted phases the user already chose to mark stale

You confirm, refine, or stop the plan in Plan Mode. Only after you confirm does the orchestrator switch back to Agent Mode and run the phase. This means:

- No tool call ever fires for the next phase without your explicit go-ahead at the boundary.
- Refining the plan (different inputs, skip a UI mock, re-run a stale phase first) happens in Plan Mode where the orchestrator cannot accidentally start writing files.

### Resume across sessions

If you quit and resume later, the orchestrator detects any phase whose back-propagation review was never completed (`back_propagation.reviewed: false` in `progress.yaml`) and runs the prompt for that phase before continuing. The Plan-Mode hand-off also fires unconditionally at every resume that has a next phase.

### Forward-cascade drift detection (`inputs.json`)

The orchestrator records a fingerprint of every phase's inputs in `<artifact_dir>/<feature-slug>/inputs.json`, and runs `scripts/bmad-drift.mjs check` automatically:

- on every resume that has completed phases,
- after any back-propagation edit applied in Step B above,
- when you ask for it directly.

If any upstream artifact (markdown spec, design doc, security review, etc.) has been edited since a downstream phase ran — whether through Step B, an external editor, or a previous session — `bmad-drift check` lists each stale phase along with the specific changed input. The orchestrator then runs the same `[A]/[S]/[N]` prompt and records the choice.

You can also invoke the drift detector directly:

```bash
# Inside this repo:
npm run drift -- check        --root /path/to/project --feature my-feature
npm run drift -- impact       --root /path/to/project --feature my-feature --artifact feature-spec.md
npm run drift -- snapshot     --root /path/to/project --feature my-feature --phase design
npm run drift -- snapshot-all --root /path/to/project --feature my-feature

# From anywhere:
node /path/to/bmad-sdlc-module/scripts/bmad-drift.mjs check --root . --feature my-feature
```

Scope (v1):

- **Tracked**: every markdown artifact in Context Accumulation, plus `prompt.md` for AI-driven features.
- **Not tracked**: `.sdlc/config.yaml` (config edits don't raise drift), `ui-mock.html` (render artifact), source / test directories (still gated by the orchestrator's normal phase-6 / 6a / 7 / 8 approvals).
- **Stale-state semantics**: a phase moves to `status: stale_review_needed` when its inputs change. Re-running that phase clears it back to `completed` automatically; `bmad-drift snapshot` runs at the end of every successful phase to keep the cascade self-healing.

## Artifact Versioning (optional)

When the artifact ledger is enabled, every approved phase becomes a git commit in a separate repo (typically `bmad-sdlc-artifacts`). After each phase the orchestrator asks `Push to artifacts repo? [Y/n/later/never]`. Anyone in the org can later fetch the latest artifacts for any feature with one command.

### What you get

- Every phase commit is preserved in the artifacts repo (full diff history per spec/design/test-plan).
- Branches in the artifacts repo mirror your source feature branches; merging to `main` triggers a GitHub Action that cuts `artifacts/<project>/<feature>/vMAJOR.MINOR.PATCH` and updates `latest` aliases.
- A `<project>/.index.json` manifest is regenerated on every release so `list` is fast.
- Per-phase commit pins (`progress.yaml -> phases.<x>.artifact_commit`) let any reviewer reproduce exactly what they reviewed.

### Setup

1. The org-wide artifacts ledger lives at **[`highspot/bmad-sdlc-artifacts`](https://github.com/highspot/bmad-sdlc-artifacts)**. If it isn't bootstrapped yet, copy the starter into it once:

   ```bash
   git clone git@github.com:highspot/bmad-sdlc-artifacts.git
   cp -r /path/to/bmad-sdlc-module/templates/artifacts-repo/. bmad-sdlc-artifacts/
   cd bmad-sdlc-artifacts && git checkout -b chore/bootstrap
   git add . && git commit -m "chore: starter from bmad-sdlc-module"
   git push -u origin chore/bootstrap
   gh pr create --fill --base main
   ```

   You only do this once per ledger repo. Subsequent BMAD runs just push feature branches into it.

2. Enable in your project's `.sdlc/config.yaml` (the `npm run init` wizard offers this with this URL pre-filled; or edit by hand):

   ```yaml
   artifacts:
     enabled: true
     mode: org_wide
     repo: git@github.com:highspot/bmad-sdlc-artifacts.git
     project_slug: nutella
     prompt_after_each_phase: true
     default_answer: Y
     auth:
       method: ssh_deploy_key
   ```

3. Run BMAD as usual. After each approval you'll see:

   ```text
   Phase 'design' approved. Push technical-design.md to bmad-sdlc-artifacts? [Y/n/later/never]
   ```

### CLI for anyone (consumers)

```bash
# List all features in your project and their latest released version
node scripts/sync-artifacts.mjs list --project nutella

# Show every released tag plus the in-flight branch HEAD
node scripts/sync-artifacts.mjs versions --feature stale-draft-reminders

# Fetch the latest released artifacts into .sdlc/<feature>/
node scripts/sync-artifacts.mjs fetch --feature stale-draft-reminders

# Pin to a specific version
node scripts/sync-artifacts.mjs fetch --feature stale-draft-reminders --version v1.0.0

# Reproduce what the reviewer saw at Phase 6a
node scripts/sync-artifacts.mjs fetch --feature stale-draft-reminders --version phase:review-tdd

# Print one file at a version (no checkout)
node scripts/sync-artifacts.mjs show --feature stale-draft-reminders --artifact feature-spec.md --version latest
```

Or via the package scripts: `npm run artifacts:list`, `npm run artifacts:fetch -- --feature <slug>`, etc.

### Topology options

| `mode` | Layout | When to use |
|---|---|---|
| `org_wide` (default) | One repo, paths `<project>/<feature>/...` | Several projects, one shared ledger |
| `per_project` | One repo per source project, paths `<feature>/...` | Strict per-project isolation, separate access controls |
| `per_team` | One repo per team, paths `<team>/<project>/<feature>/...` | Team-scoped grouping when one org-wide repo would be too noisy |

Switching topology is a config-only change — same code path.

### Auth

- **`ssh_deploy_key`** (default) — uses your existing SSH keys; lowest friction.
- **`github_app`** — for shared CI use; set `BMAD_GH_APP_ID` and `BMAD_GH_APP_PRIVATE_KEY`.
- **`pat_env`** — last resort for HTTPS-only setups; set `BMAD_ARTIFACTS_TOKEN`.

Secrets are never written into `.sdlc/config.yaml` — only env var names. The wizard refuses to persist a secret literal.

## Resume Behavior

`progress.yaml` tracks phase state and enables resume without re-running completed work.

Typical statuses:

- `pending`
- `in_progress`
- `completed`
- `skipped`

If a phase was partially completed, rerun that phase command and continue from the latest artifact state.

## Recommended Team Workflow

1. Product owner or PM runs `GF`.
2. Architect owns `DF`, `SR` (Security Review), and `UF`.
3. PM/QA aligns on `TP` (security cases inherited from `SR` are mandatory).
4. Engineer performs `TB`, `TD`, `GC` under the secure-by-default rules.
5. Independent reviewer runs `RT` and `RC`; security findings escalate to **Block** by default (see `bmad-sda-code-review` security-severity floor).
6. Merge only after review artifacts are approved.

This division keeps accountability clear and reduces single-agent bias.

## Distribution Checklist (for sharing this module)

Before publishing to other repos or teams:

- Keep template files versioned under `templates/` within this module
- Document the `sda.module_path` value consumers should use
- Ensure schema docs reflect actual config behavior
- Include at least one end-to-end example feature artifact set
- Tag releases when changing artifact format expectations
- Verify all skill `SKILL.md` files and templates are self-contained (no references outside the module)

## Troubleshooting

### No artifacts are generated

- Confirm `.sdlc/config.yaml` exists and is valid YAML
- Confirm `sda.module_path` points to a valid directory containing `bmad-sda-*` skill folders
- Confirm `project.artifact_dir` is writable
- Ensure the phase command you ran matches prerequisites (for example, design requires feature spec)

### Skills or templates not found

- Verify `sda.module_path` is correct (absolute path, or relative to the target project root)
- Run `ls <sda.module_path>/bmad-sda-orchestrate/` to confirm the module is accessible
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

Yes. Say "link to EPIC HCL-1234" at any time. The orchestrator will offer natural sync points after task breakdown and after code review, but you're never forced to sync before you're ready.

### Can I control which KB files load per phase?

Yes. Use the `knowledge_base.phase_mapping` section in config to explicitly list which files each phase receives. If omitted, sensible defaults are applied automatically.

### Do I have to push artifacts after every phase?

No. The default is to ask `Y/n/later/never` after each approval. Pick `later` to queue the change and push it together at the next phase, or `never` to mute prompts for the rest of the run. You can also disable prompts entirely with `artifacts.prompt_after_each_phase: false` (used in CI mode where each phase auto-pushes per `push_on.<verdict>`).

### My teammate started a feature on another machine. How do I pick it up?

If `artifacts.enabled: true`, the orchestrator detects the missing local `.sdlc/<feature>/` directory and offers to hydrate from the artifacts repo. Or run it manually:

```bash
node scripts/sync-artifacts.mjs fetch --feature my-feature --version branch:nutella/feat/my-feature
```

The pipeline then resumes at the first non-completed phase as recorded in `progress.yaml`.

### How do I switch from `org_wide` to `per_team` (or vice versa)?

Edit `artifacts.mode` (and `team_slug` if applicable) in `.sdlc/config.yaml` and re-run `node scripts/sync-artifacts.mjs init --feature <slug>`. The helper creates the new branch under the new path prefix; previous tags remain valid since they're already pinned to specific commits.

### Can I disable the artifact ledger after enabling it?

Yes — set `artifacts.enabled: false`. Existing tags and history in the artifacts repo are not touched; the orchestrator simply stops pushing.

## License

MIT
