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

The module provides a 9-phase pipeline:

| # | Phase | Skill | Output |
|---|---|---|---|
| 1 | Feature Grooming | `bmad-sda-groom` | `feature-spec.md` |
| 2 | Technical Design | `bmad-sda-design` | `technical-design.md` |
| 3 | User Flows | `bmad-sda-user-flows` | `user-flows.md` |
| 4 | Test Plan | `bmad-sda-test-plan` | `test-plan.md` |
| 5 | Task Breakdown | `bmad-sda-task-breakdown` | `tasks.md` |
| 6 | TDD Generation | `bmad-sda-tdd` | Test files in project test dirs |
| 6a | TDD Review | `bmad-sda-code-review` | `review-tdd.md` |
| 7 | Generate Code | `bmad-sda-scaffold` | Source code in project dirs |
| 8 | Review Code | `bmad-sda-code-review` | `review-code.md` |
| 9 | Jira Sync | orchestrator-driven | `jira-sync.md` (tasks + test cases in Jira) |

Optional / supporting skills (not in the numbered pipeline above): **`bmad-sda-ui-mock`**.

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

Environment variables for CI: **`BMAD_SDA_TARGET`**, **`BMAD_SDA_BMAD_DIR`**, **`BMAD_SDA_CUSTOM_SOURCE`**, **`BMAD_SDA_TOOLS`**, **`BMAD_SDA_PRESET`**, **`BMAD_SDA_ARTIFACT_DIR`**, **`BMAD_SDA_CLONE_TO`**, **`BMAD_SDLC_GIT_URL`**.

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
   - `UF` (User Flows)
4. Create validation and execution plan:
   - `TP` (Test Plan)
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
| Technical Architect | `bmad-sda-architect` | `DF`, `UF`, `TB` |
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
| `bmad-sda-user-flows` | Map user paths and edge cases |
| `bmad-sda-test-plan` | Build comprehensive test plan |
| `bmad-sda-task-breakdown` | Create implementable tasks with dependencies |
| `bmad-sda-tdd` | Generate failing tests (red phase) |
| `bmad-sda-code-review` | Review TDD or generated code output |
| `bmad-sda-scaffold` | Generate source code to satisfy tests (`GC`) |
| `bmad-sda-ui-mock` | Optional UI mock generation (supporting skill) |

## Outputs and Project Layout

Per-feature artifacts are stored under `<artifact_dir>/<feature-slug>/`:

```text
.sdlc/
  config.yaml
  my-feature/
    progress.yaml
    feature-spec.md
    technical-design.md
    user-flows.md
    test-plan.md
    tasks.md
    review-tdd.md
    review-code.md
    jira-sync.md              # Jira issue registry (EPIC, tasks, Zephyr tests)
    manual-test-checklist.md  # Manual test cases for QA
```

Test files and source files are written to your actual project directories based on `stack.backend.test_dir`, `stack.frontend.test_dir`, and `source_dirs`.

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
2. Architect owns `DF` and `UF`.
3. PM/QA aligns on `TP`.
4. Engineer performs `TB`, `TD`, `GC`.
5. Independent reviewer runs `RT` and `RC`.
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

- Verify `stack.backend.source_dirs`, `stack.backend.test_dir`, `stack.frontend.source_dirs`, and `stack.frontend.test_dir`
- Check whether your repo has multiple roots or nested workspaces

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

## License

MIT
