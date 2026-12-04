# BobTheBuilder

<p align="center"><img src="assets/banner.svg" alt="BoB the Builder: measure twice, merge once" width="720"></p>

> BoB has never shipped a feature without a definition of done. He once refused to pour concrete until someone wrote down what "dry enough" meant.


## Meet the Crew

BoB doesn't build alone. Every phase has a crew member who takes it far too seriously.

| Phase | Crew member | What they do | Site legend |
|---|---|---|---|
| spec | **Pippa the Surveyor** | Walks the plot with a clipboard before anyone digs | Once sent a spec back because "make it pop" had no acceptance criterion |
| design + grill | **Marge the Mixer** | Keeps churning questions until every decision sets | Asked forty questions about a button. The button now has a decision log |
| security | **Hank the Hard Hat** | Checks every gate, lock and loose cable | Found a prompt injection in the site's suggestion box |
| plan | **Gantt the Crane** | Lifts the work into thin slices and lines them up | Refuses to lift a task labelled "backend, all of it" |
| eval-plan | **Judge Jackhammer** | Scores the AI's work against a rubric, then checks humans agree | Overruled once by a human scorer. Took it gracefully. Mostly |
| build | **Dug the Digger** | Digs one trench at a time: test first, then concrete | Has never poured concrete into a trench without a failing test |
| verify | **Tamp the Roller** | Rolls over the finished road to prove it holds | "Works on my machine" is not a road surface |
| review | **Level the Inspector** | A second pair of eyes that never built the thing | Can spot a 1mm slope and an unhandled null from across the site |
| ship | **Haul the Dump Truck** | Delivers small, tidy loads to GitHub | Never carries more than one task per load. Back trouble |

## Tales from the Site

- **The Great Rewrite of Tuesday.** Dug once built every test for the whole feature before laying a single brick. Half the tests described a building that never existed. Now it's one trench at a time.
- **The Unwritten Decision.** A junior builder asked where the reminder emails were stored. Nobody knew; it had been "obvious" in a meeting. Marge has kept a decision log ever since.
- **The Smoke Test That Wasn't.** The team celebrated a green build. Tamp tried to start the app. It didn't start. Verify now needs the app actually running.
- **The Very Confident Judge.** Judge Jackhammer gave every answer a 5. The humans gave them 2s. Now nobody trusts the judge until people agree with it.

---

BoB (as in Bob the Builder) takes a feature from idea to a reviewed, working MVP: spec, design, security review, tests, task-by-task implementation and PRs, with a human gate and a user-defined definition of done at every phase. Every phase leaves an artifact you can audit and re-run.

This README is the complete guide for first-time setup and day-to-day use.

## About this repository

This repository holds BoB's **skills** (`bob`, `bob-*`) and shared **templates**. They run in both **Claude Code** and **Codex** (see `bob/resources/platforms.md`).

- It is Markdown skills and templates only; there are no scripts to run.
- Runtime behaviour in your application is driven by **`.sdlc/config.yaml`** at the project root, especially **`bob.module_path`**, which must resolve to the folder that contains **`bob/`** (skills and `templates/` load from there).

## Who This Is For

- Teams who want consistent, auditable SDLC artifacts and a repeatable path to a working MVP
- Engineers who want test-first code generation with review checkpoints
- Tech leads who need traceability from requirements to generated tests/code

## What You Get

BoB is nine phase skills, two companion skills (grill and explain), and one orchestrator. Each skill works on its own; `bob` chains them with your definition of done and an approval gate at every step.

| Phase | Skill | Output |
|---|---|---|
| spec | `bob-spec` | `feature-spec.md` (+ `prompt.md` and a golden dataset for AI features) |
| design | `bob-design` (runs `bob-grill` first) | `technical-design.md` (TL;DR, decision log, MVP scope) |
| security | `bob-security` | `security-review.md` |
| plan | `bob-plan` | `user-flows.md`, `test-plan.md` (Playwright-ready E2E cases), `tasks.md` (vertical slices) |
| eval-plan *(AI features)* | `bob-eval` | `evals/eval-plan.md`, rubric, judge prompt |
| build | `bob-build`, one task per run | Tests and code in your project |
| verify | `bob-verify` | `verify/<run-id>/report.md`: CI green, app up, smoke flow passing |
| review | `bob-review` | `review-code.md`; in PR mode `review-pr-<n>-<sha>.md` and an optional PR comment |
| ship *(optional)* | `bob-ship` | `pr-plan.md`, `issue-sync.md`, `pr-sync.md` |

| Also | Skill | Use |
|---|---|---|
| Orchestrator | `bob` | Spike a new feature (default) or run or resume the full pipeline; says which skill fits a single job |
| Interview | `bob-grill` | Stress-test any plan (design runs it automatically) |
| Explain | `bob-explain` | Understand code by being questioned on it; saves a how-it-works note |
| Prototype | `bob-prototype` | Click through an HTML version of the feature and sign it off before any code |
| Fix | `bob-fix` | Fix one reported bug: learn the code around it, failing test, fix in the repo's own patterns, prove no side effects |
| Merge | `bob-merge` | Resolve merge conflicts between branches: keep both sides' intent, catch semantic clashes, prove it with the full test suite |
| Arbiter | `bob-arbiter` | Judge a delegated decision against the feature's goal contract: inside, edge or outside |

Each skill's `manifest.json` is its contract: its inputs, outputs, the phase it follows, the model that runs it, and whether it's AI-only.

### Security in the pipeline

Security is woven through the pipeline rather than tacked on at the end:

- **`spec` — Spec** runs a lightweight, **non-blocking** security challenge. Concerns are recorded as `SC-NNN` callouts in `feature-spec.md` §11 and forwarded to `security`. Spec also detects whether the feature is **AI-driven**, and if so, produces a draft `prompt.md` (system prompt, user template, tool definitions, untrusted-content wrapping, refusal rules) in the artifact directory. The feature is tagged with its AI Surface Kind, planned provider/model, untrusted-content sources, tool-calling profile, and data classification.
- **`security` — Security Review** runs an independent review of the technical design covering OWASP Top 10, CWE Top 25, and the **OWASP LLM Top 10** (direct + indirect **prompt injection**, insecure output handling, hallucinated dependencies / **slopsquatting**, excessive agency, sensitive-data-in-prompts). Every spec callout must be Resolved, Waived, or Carried Forward in the review's findings. For AI-driven features, `security` reads `prompt.md` and emits concrete prompt edits as part of its hand-off notes. Findings flow forward as explicit hand-off notes consumed by planning, build and review.
- **`plan`** carries those findings into mandatory `TC-SEC-` (traditional) and `TC-SEC-AI-` (LLM-specific) test cases, including direct + indirect prompt injection, insecure output handling, system-prompt extraction probes, excessive-agency gating, and slopsquatting checks.
- **`build`** writes runnable security tests, one red-green cycle each, with concrete payloads against a mocked LLM gateway (no real provider calls in unit / integration security tests), anchored to the prompts in `prompt.md`. It applies secure-by-default rules (parameterized queries, output encoding, secret hygiene, untrusted-content wrapping, no invented dependencies or APIs). Prompt changes go into `prompt.md` with the eval run that justified them.
- **`review`** applies a security checklist (traditional + AI / LLM) and **Blocks** on any auth bypass, injection, hardcoded secret, slopsquatted package, hallucinated API, excessive-agency violation, or sensitive data in a prompt.

## Repository layout

| Path | Role |
|------|------|
| **`bob/`** | Orchestrator; **`resources/config-schema.md`** describes `.sdlc/config.yaml`. |
| **`bob-spec/`** … **`bob-ship/`** | Phase skills: `SKILL.md`, `manifest.json` (the contract), `references/` and `templates/` where needed. |
| **`bob-grill/`** | Interview skill (adapted from Matt Pocock's MIT-licensed `grilling`). |
| **`bob-explain/`** | Code-understanding skill: questions you on an area of code and saves a cited note. |
| **`bob-prototype/`** | Prototype skill: a self-contained HTML mock in the project's look, revised in feedback rounds until you sign off. |
| **`bob-fix/`** | Bug-fix skill: learns the code first, fixes one bug test-first, proves no side effects. |
| **`bob-merge/`** | Merge-conflict skill: maps conflicts without touching a checkout, keeps both branches' intent, proves the merge with the full suite. |
| **`bob-arbiter/`** | Judges delegated decisions against `templates/goal-contract.yaml`, on a different model from the worker. |
| **`scripts/check-skills.py`** | Structural checks for the skills; CI runs it on every push. |
| **`scripts/bob-events.py`** | Collects CI events into `events.jsonl` and writes the digest. |
| **`templates/`** | Shared design template(s); paths in config are relative to **`bob.module_path`**. |
| **`SAMPLE_USAGE.md`** | Walkthrough prompts and expected artifacts. |

## Prerequisites

Before installing:

- **Claude Code** or **Codex** with skills enabled.
- A **target application repository** where generated code and **`.sdlc/`** artifacts should live.
- **`.sdlc/config.yaml`** populated for your stack (copy from [Configuration](#configuration)).

## Installation

BoB is a standalone folder of skills. It does **not** need to live inside your target project — it just needs to be reachable by path.

### Option 1: Clone as a sibling project (recommended for teams)

```bash
# In your workspace (e.g., ~/code/)
git clone <bob-repo-url> BobTheBuilder

# In your target project's .sdlc/config.yaml, point to it:
#   bob:
#     module_path: /absolute/path/to/BobTheBuilder
#   — or —
#     module_path: ../BobTheBuilder    (relative to project root)
```

### Option 2: Install into the target project

```bash
# From your target project root
cp -r /path/to/BobTheBuilder ./bob

# In .sdlc/config.yaml:
#   bob:
#     module_path: ./bob
```

## Configuration

Create `.sdlc/config.yaml` at your **target project** root:

```yaml
project:
  name: your-project
  artifact_dir: .sdlc

bob:
  # The BobTheBuilder folder (absolute, or relative to project root).
  module_path: ../BobTheBuilder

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

github:                          # Optional: GitHub issues from bob-ship
  repo: your-org/your-app
  # parent_issue: 12               # Existing feature issue; omit to let bob-ship create one
  labels: [bob]

e2e:
  framework: playwright
  test_dir: e2e/tests/
  base_url: http://localhost:3000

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
  title_template: "{summary} ({issues})"
  draft_by_default: false
  target_branch: main
  commit_strategy: checkout-restore

models:                          # Use whatever your runtime offers
  thinking: <strongest model>
  generation: <fast coding model>
  review: <a different model from generation>
```

Full schema: `bob/resources/config-schema.md`.

### Shipping to GitHub (Optional)

The pipeline is complete once code review is approved. `bob-ship` (user-invoked, since it pushes) delivers the change in three optional stages:

1. **Plan PRs** → `pr-plan.md`: the diff split into small PRs (default caps 400 changed lines and 8 files), grouped by repo and task, with dependencies noted. Each PR is its own branch off `pr.target_branch`.
2. **Publish issues** → `issue-sync.md`: a feature issue plus one sub-issue per task (and per E2E case with `github.test_case_issues: true`).
3. **Open PRs** → `pr-sync.md`: each PR confirmed with you, pushed and opened, with `Closes #N` for its task issues. Re-running retries only the PRs that didn't open.

It uses the GitHub MCP named in `pr.mcp_server`, or the `gh` CLI. Details: `bob-ship/references/`.

### E2E Testing with Playwright (Optional)

When `e2e.framework: playwright` is configured:

1. **Test plan** writes E2E cases (`E2E-NNN`) with preconditions, numbered steps, test data and expected results that map directly to Playwright actions and assertions.
2. **Build** turns each E2E case linked to a task into a Playwright test (the outermost seam of that task's red-green loop) and records its file in the test plan's E2E Case Registry.
3. **Verify** runs the smoke flow against the live app; **code review** checks every E2E case has its test.

Traceability: requirement → user flow → E2E case → Playwright test (→ GitHub issue, when issue sync runs).

### Knowledge Base Configuration (Optional)

If you have extracted patterns, coding standards, or domain knowledge, you can wire them into the pipeline so each phase automatically uses the relevant context:

```yaml
knowledge_base:
  dir: knowledge_base/
  index: knowledge_base/kb_index.json
  style_guide: knowledge_base/style_guide.md
  repo_structure: knowledge_base/repo_tree.md
  patterns:
    - knowledge_base/patterns_backend.md
    - knowledge_base/patterns_testing.md
```

Each phase loads the index and style guide, then the pattern files and past bugs for the code areas its work touches. How every phase uses them (precedence, citing pattern IDs, regression cases, suggesting updates) is one set of rules in `templates/phase-contract.md` §5. `phase_mapping` optionally pins exact files per phase.

Keep the knowledge base to what the code can't tell an agent: unwritten conventions, the why behind choices, gotchas, past bugs and fixes, and documented limits.

**What the knowledge base enables:**

| Phase | KB benefit |
|-------|-----------|
| spec | Known bug patterns inform risks and acceptance criteria |
| design | Decisions grounded in real codebase patterns and boundaries |
| plan | Error flows match real behaviour; regression tests from past bugs; accurate file paths per task |
| build | Tests and code follow project conventions and avoid known anti-patterns |
| review | Anti-pattern detection against your documented bugs and gotchas |

### Template Configuration Notes

`templates.design` is optional: a design template path relative to `bob.module_path`. When it's omitted, the design phase uses its default, `bob-design/templates/technical-design.md` (TL;DR, decision log, MVP scope). `templates/design-template.md` is a ready alternative with a considered-solutions layout; point at it, or at your team's own template, to change the format. Any template you use should still follow `templates/doc-standard.md`.

## Spike Lane

A new feature starts as a **spike** unless you ask for the full pipeline:

1. **Prototype**: an HTML prototype (`bob-prototype`), one to three rounds of feedback, then you sign off.
2. **Thin build** straight in the app: one end-to-end smoke test per user flow, unit tests only where logic branches, no spec, design, ADRs, test plan or task list.
3. **Try it**: BoB checks your one definition of done for the feature (asked once, at the start) and records one line of evidence; you say **keep** or **throw away**.
4. **Promotion** (kept features only, if you want it): the full pipeline runs against the code that exists.

In both lanes BoB runs only the affected tests while building (the full suite once before pushing), prefers text and DOM checks to screenshots, keeps evidence to one line, defaults to one build target, and uses one session per feature, ending at merge, with the feature folder as the hand-off. Spike branches are short-lived, with a PR body of a few lines. Rules: `bob/resources/economy.md`. Set `exposure: personal` in `.sdlc/config.yaml` for an app only you use, and the security phase is skipped unless you ask. Spike lane rules: `bob/resources/spike.md`.

## Quick Start (First Feature)

1. Point `bob.module_path` in `.sdlc/config.yaml` at this folder.
2. Run `bob` and describe the feature ("start a feature: stale draft reminders"). It starts a spike (see Spike Lane); say "full pipeline" to run every phase instead.
3. In the full pipeline, for each phase, BoB asks for your definition of done, runs the skill, checks your definition of done item by item, and waits for your approval.
4. Design grills you on every open decision before writing; build goes one task at a time; verify needs CI green, the app up with your launch command, and a passing smoke flow.
5. When review is approved, run `bob-ship` if you want PRs (and optional GitHub issues).

## How To Run

**Whole feature:** run `bob` (or say "start a feature" / "resume the feature"). A new feature starts as a spike; say "full pipeline" or "promote" a kept spike to run the phases in order. Both resume from `progress.yaml`.

**One job:** call the skill directly; each reads what it needs from the feature folder:

| To… | Run |
|---|---|
| Try a feature fast, keep or throw away | `bob` (spike lane, the default) |
| Prototype screens in HTML | `bob-prototype` |
| Turn an idea into a spec | `bob-spec` |
| Design it (with the grill) | `bob-design` |
| Security-review a design | `bob-security` |
| Map flows, plan tests, split tasks | `bob-plan` |
| Plan, run or calibrate evals | `bob-eval` |
| Build the next task test-first | `bob-build` |
| Prove a build works | `bob-verify` |
| Review a branch | `bob-review` |
| Review an open PR, or what changed since the last review | `bob-review` (PR mode) |
| See and try a feature before any code | `bob-prototype` |
| Fix a reported bug (no side effects) | `bob-fix` |
| Bring a branch up to date, or resolve merge conflicts | `bob-merge` |
| Let agents decide inside the feature's goals | `bob-arbiter` + `goal-contract.yaml` |
| Open PRs (and GitHub issues) | `bob-ship` |
| Stress-test any plan | `bob-grill` |
| Understand code an agent wrote | `bob-explain` |

## Outputs and Project Layout

Per-feature artifacts are stored under `<artifact_dir>/<feature-slug>/`:

```text
.sdlc/
  config.yaml
  my-feature/
    progress.yaml
    feature-spec.md           # Includes §10 AI-Driven Profile + §11 Security Callouts
    prompt.md                 # AI features only: prompts, tools, untrusted-content wrapping
    golden-data.md            # AI features only: golden dataset
    technical-design.md       # TL;DR, decision log, MVP scope; read by every later phase
    security-review.md        # OWASP Top 10 + LLM Top 10 findings, callout resolutions, prompt edits
    user-flows.md
    test-plan.md              # Includes TC-SEC- and TC-SEC-AI- cases and the E2E registry
    tasks.md                  # Task statuses updated as build completes each task
    manual-test-checklist.md  # Manual test cases, appended per task
    evals/                    # AI features only: eval plan, rubric, judge prompt, runs
    verify/<run-id>/          # CI, launch and smoke-flow evidence
    review-code.md
    review-pr-<n>-<sha>.md    # bob-review PR mode: one per reviewed PR delta
    fixes/<id>.md             # bob-fix: code map, red/green runs, before/after checks
    pr-plan.md                # bob-ship (optional)
    issue-sync.md             # bob-ship (optional)
    pr-sync.md                # bob-ship (optional)
```

Test files and source files are written to your actual project directories based on each configured stack's `test_dir` and `source_dirs`. For single-stack projects this is `stack.backend.*` / `stack.frontend.*`; for multi-stack projects (e.g., workspaces with several backends and frontends) it is each entry under `stack.backends[]` / `stack.frontends[]`. See `bob/resources/stacks.md` for the full normalization rules.

## Prototype Verification

Every `build` run ends with `bob-verify`, and a build counts as working only when one run shows all three gates green:

1. **CI green** on the pushed commit (BoB pushes only with your OK, or `verify.ci.auto_push: true`).
2. **App up** using the launch command **you** supply in `.sdlc/config.yaml` → `verify.launch` (BoB asks for it before `build` and never makes one up), with a ready check and timeout.
3. **Smoke flow passes**: a 3–8 step test of the workflow just built (from `user-flows.md`, confirmed by you), run against the live app, with a text or response capture saved per step (screenshots on request).

Evidence for each gate lands in `.sdlc/<feature>/verify/<run-id>/`. A red gate re-opens the task that owns it; you can accept a red gate only explicitly, and that's recorded. Run it any time with `bob-verify`.

## Eval-Driven Development (AI features)

When spec marks a feature `ai_driven: true`, BoB builds it **eval first**:

1. **Golden dataset**: spec drafts it, design refines it, security review adds adversarial cases; you supply reference outputs for the main cases.
2. **Eval plan (`eval-plan`, `bob-eval`)**: quality criteria you confirm, split into deterministic checks and judged criteria; a 1–5 rubric with anchors; an LLM-as-a-judge prompt run on `models.review` (never the generating model); a dev/holdout split; and **thresholds you set**.
3. **Eval harness first**: the first AI task builds the harness in your project and records a baseline. Every later AI task iterates until the dev-split thresholds are met; prompt changes go into `prompt.md` with the run that justified them.
4. **Human-in-the-loop scoring**: people score a blind sample with the same rubric. BoB measures judge–human agreement and only trusts the judge where it agrees; human scores always win.
5. **Release gate**: a single holdout run must meet your thresholds, or you explicitly accept the gap. Code review checks the eval report.

Every run records the prompt version, models, judge version and scores, so results can be reproduced and audited.

## Your Definition of Done

Every phase has a **definition of done** that you write, not the agent. Before a phase runs (at the plan checkpoint, or when you call a skill directly), the agent asks what has to be true for you to accept its output. It may help make each item checkable ("under what latency?"), but it never drafts items for you; its own checklists are only its minimum bar. Before the approval gate it reports every item as met (with evidence), not met, or yours to check, and **Approve** is only offered once each one is met, confirmed by you, or waived by you.

In the spike lane you set one definition of done for the whole feature, at the start, and it's checked once at the end.

Team-wide starting points can live in `.sdlc/config.yaml` under `definition_of_done.<phase>`; you accept or edit them per feature. For `build` you set it once and it applies to every task. The full protocol is in [`templates/definition-of-done.md`](templates/definition-of-done.md).

## Design Grill

Before the design records any decision, `bob-design` runs `bob-grill`, BoB's own copy of Matt Pocock's grilling skill (MIT; see `bob-grill/LICENSE`), so nothing needs installing. It questions you in rounds, each question with a recommended answer, until every decision the implementation depends on is settled: data, API and error behaviour, limits, naming, rollout, cross-stack contracts, AI behaviour, and any gaps in the spec. Facts come from the code; only decisions come to you. Spec changes it surfaces are shown as diffs for your approval. Skip it for a feature by saying so. You can also run `bob-grill` on its own to stress-test any plan.

## Autonomy Modes

Choose how often BoB stops for you with `autonomy.mode` in `.sdlc/config.yaml`, or say "run in moderate mode":

| Mode | Gates |
|---|---|
| **conservative** (default) | You answer every gate |
| **moderate** | BoB answers when the call is clear (your DoD met with evidence, checks green, no Critical/High finding, no open question); anything ambiguous comes to you |
| **aggressive** | BoB makes the yes/no call itself; a failure gets one re-run, then the phase stops as blocked |

Every call BoB makes for you is recorded with its evidence in `progress.yaml`, and you can overturn it. Some gates are never delegated: setting your definition of done, applying upstream edits or superseding ADRs, accepting red gates, anything that leaves your machine (push, PRs, issues), destructive actions, and Critical or High security findings. Rules: `bob/resources/autonomy.md`.

## See It First: `bob-prototype`

Spec, design, plan and build all run before you can click anything, so feedback on how a feature *feels* used to come late. `bob-prototype` runs first instead. Before `spec`, the orchestrator offers it for anything with a screen or a flow:

1. It agrees one to three questions the prototype must answer, and which screens it covers.
2. It writes `prototype/v1/index.html`, one self-contained file in your project's look, with fake data in memory and every button in the flow working. Open look questions get two or three variants side by side.
3. You click through it and say what to change. Feedback is recorded verbatim in `prototype/feedback.md` and applied in `v2`, `v3` and so on; earlier versions stay so you can compare.
4. You sign off one version. `spec` then writes requirements from it, citing its screens, and `design` must keep its flows.

The prototype never touches your project's code and is thrown away; what carries forward is your sign-off and feedback. Rules: [`bob-prototype/SKILL.md`](bob-prototype/SKILL.md).

## Prototype First: Deferrable Phases

Only `spec`, `design`, `plan` and `build` always run. Before `security`, `eval-plan`, `verify` and `review`, BoB asks: **run it now, defer it, or skip it**. Deferred phases come back as a pick-list once the build works (or whenever you say the basics are locked in), and run against the latest approved artifacts; anything they change flows back through the normal back-propagation. `ship` won't push code while security or review is deferred unless you say so. Set a standing answer per phase with `phase_policy:` in `.sdlc/config.yaml`. Rules: `bob/resources/deferrable-phases.md`.

## After the Build: PR Reviews and Bug Fixes

Once code is on a pull request, two skills keep it honest without re-running the pipeline:

- **`bob-review` in PR mode** reviews an open PR. When a review is already recorded, it reviews only the commits since that review.
  - It reads CI first.
  - It uses the same checklists and verdict rules on a different model.
  - It carries the earlier open findings forward.
  - It writes `review-pr-<n>-<sha>.md`.
  - It posts a comment only when you say so. Rules: [`bob-review/references/pr-mode.md`](bob-review/references/pr-mode.md).
- **`bob-fix`** fixes one reported bug: a GitHub issue, a `docs/issues/` entry, a red CI check, or your description. Its goal is that the test showing the bug fails before the fix and passes after, with nothing else changing behaviour. It:
  1. maps the code first: the owning module, the failing path and its callers, the patterns and helpers nearby, the repo's rules, and the tests that guard it;
  2. records a baseline of every check;
  3. writes a test that fails because of the bug;
  4. fixes it the way the surrounding code already works;
  5. proves no side effects with a before-and-after table of every check.

  It never weakens an assertion to get green. A bug that needs a spec or design change goes back to you. Pushing and closing the issue wait for your OK. Rules: [`bob-fix/SKILL.md`](bob-fix/SKILL.md).

### Dashboard and retros

`scripts/bob-dashboard.py` writes one HTML page per run: each feature's stage progress, its latest retro, and token use per session with suggestions for spending less. After every iteration BoB writes a short retro, `retro.md`, so the next one starts from what went wrong. Rules: [`bob/resources/dashboard.md`](bob/resources/dashboard.md), [`bob/resources/retro.md`](bob/resources/retro.md).

`scripts/bob-monitor.py` is the live view: a local page that shows each feature's phases and what it's waiting on, and lets you approve or reject a gate, resume a phase, send an instruction, start a feature, or run BoB's agentic loop once a prototype is signed off. Each action runs a headless `claude -p` in the project. Rules: [`bob/resources/monitor.md`](bob/resources/monitor.md).

### Letting the agents run the loops

In moderate or aggressive mode, with a goal contract written, these hand-offs happen without you:

- a red CI check or verify gate starts `bob-fix`;
- a Minor or Major review finding becomes an issue entry, then a fix;
- a fix gets a delta review;
- a changed design decision gets a security check of that decision.

Before every hop, [`bob-arbiter`](bob-arbiter/SKILL.md) checks it against the feature's [`goal-contract.yaml`](templates/goal-contract.yaml): **inside** runs, **edge** runs and is listed for you, **outside** stops and asks. Pushing a fix still waits for you: the loop pauses, and the digest asks. A loop stops and asks you once it uses up its attempts (two by default), creates a new failure, or flips a file back and forth. Rules: [`bob/resources/loops.md`](bob/resources/loops.md).

The loops start from an append-only event log, `events.jsonl`, and you hear about them through one page, `digest.md`. The digest lists what's waiting for you, the edge calls the agents made, and what the loops resolved. A scheduled or CI run collects new CI results, runs the loops, and rewrites the digest:

```bash
python3 scripts/bob-events.py collect --feature-dir .sdlc/<feature> --repo <owner/name> --pr <n>
python3 scripts/bob-events.py digest --feature-dir .sdlc/<feature>
```

Today only CI results become events; verify, review and design-change events are planned. The script needs PyYAML and the `gh` CLI. Rules: [`bob/resources/events.md`](bob/resources/events.md).

## Readable Code

Agent-written code has to stay explorable. [`templates/readable-code.md`](templates/readable-code.md) sets limits (40-line functions, 300-line files, nesting 3, complexity 10, 4 params; override in `code_limits:`) that the first build task wires into your project's linter and CI, plus rules on module shape, indirection, control flow, naming and why-comments. After the last task, a **trace test** follows the main user action: 6 hops or fewer, every file on the architecture map. Review checks all of it.

## Architecture Records

Feature artifacts describe one change; two project-wide records describe the whole system and outlive every feature, in your project's `docs/`:

- **ADRs** (`docs/adr/NNNN-*.md`): design promotes every lasting decision (stack, storage, module boundaries, data formats, dependencies, security stances) from its Decision Log. Accepted ADRs are never edited; a later feature supersedes them explicitly, and the grill flags any answer that would contradict one.
- **Architecture map** (`docs/architecture.md`): modules, what each owns, allowed dependencies, data flow and stores. Design proposes the change a feature needs, build applies exactly that as the code lands, and review fails code that adds a module, dependency or store the map doesn't show.

Rules: [`templates/architecture-records.md`](templates/architecture-records.md).

## Phase Boundary Protocol

Every phase except `spec` and `ship` ends with a two-step protocol the orchestrator runs **before** the next phase begins. The slowdown is the point. `ship` confirms each PR with you instead.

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

### 2. Plan checkpoint before the next phase

Before the next phase starts, the orchestrator stops and shows its plan in chat: the phase, its skill and model, the inputs and outputs, your definition of done for it, any stale phases, and (before design and build) the branch and repositories. Nothing changes and nothing runs until you confirm, refine or stop. It works the same in Claude Code and Codex; there's no IDE mode to switch.

### Resume across sessions

If you quit and resume later, the orchestrator detects any phase whose back-propagation review was never completed (`back_propagation.reviewed: false` in `progress.yaml`) and runs the prompt for that phase before continuing. The plan checkpoint also fires unconditionally at every resume that has a next phase.

### Stale phases

A phase you mark stale gets `status: stale_review_needed` in `progress.yaml`. The orchestrator raises it again in the next plan checkpoint, and re-running the phase sets it back to `completed`. Conversation logs, `.sdlc/config.yaml` and source/test trees never make a phase stale. Edits you make to artifacts outside the orchestrator aren't detected automatically; tell the orchestrator about them and it runs the same `[A]/[S]/[N]` prompt.

## Resume Behavior

`progress.yaml` tracks phase state and enables resume without re-running completed work.

Typical statuses:

- `pending`
- `in_progress`
- `completed`
- `deferred` (you chose to come back to it once the basics work)
- `skipped`
- `stale_review_needed`

If a phase was partially completed, rerun that phase's skill and continue from the latest artifact state.

## Recommended Team Workflow

1. Product owner runs `bob-spec`.
2. Tech lead runs `bob-design` (answering the grill) and owns `bob-security`.
3. Product and QA agree the test plan in `bob-plan` (security cases from the review are mandatory).
4. Engineers run `bob-build` task by task under the secure-by-default rules, then `bob-verify`.
5. An independent reviewer runs `bob-review`; security findings escalate to **Block** by default (see the `bob-review` security-severity floor).

This division keeps accountability clear and reduces single-agent bias.

## Troubleshooting

### No artifacts are generated

- Confirm `.sdlc/config.yaml` exists and is valid YAML
- Confirm `bob.module_path` points to a valid directory containing `bob-*` skill folders
- Confirm `project.artifact_dir` is writable
- Check the skill's inputs exist (for example, design needs an approved feature spec)

### Skills or templates not found

- Verify `bob.module_path` is correct (absolute path, or relative to the target project root)
- Run `ls <bob.module_path>/bob/` to confirm the module is accessible
- If using a relative path, ensure you're running from the target project root

### Generated files appear in the wrong directory

- Verify each stack's `source_dirs` and `test_dir`:
  - Single-stack projects: `stack.backend.*` and `stack.frontend.*`
  - Multi-stack projects: every entry under `stack.backends[]` and `stack.frontends[]`
- Check whether your repo has multiple roots or nested workspaces
- For multi-stack projects, confirm that `design`'s "Stacks in Scope" table in `technical-design.md` lists the stack the file belongs to — if a stack was incorrectly marked out-of-scope, downstream phases will skip it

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

1. **Style guide**: Extract from your linter and formatter configs. Document import ordering, naming conventions, and coding rules.
2. **Repo structure**: Generate a tree of your repository's key directories and annotate what each area contains.
3. **Bug patterns**: As you fix bugs, document the root cause, fix pattern and affected code areas. Use a structured format with pattern IDs for cross-referencing.
4. **Validation/architecture patterns**: Document how validation works across your stack, which systems exist, and when to use each one.
5. **Index**: Create a JSON index mapping keywords, code areas, and categories to pattern IDs for fast lookup.

Place the files in a `knowledge_base/` directory in your project and configure them in `.sdlc/config.yaml`.

### Do I need an issue tracker?

No. BoB runs end to end without one. When you want the work on GitHub, run `bob-ship`.

### Can I control which KB files load per phase?

Yes. `knowledge_base.phase_mapping` pins exact files per phase. Without it, each phase loads the index and style guide plus the entries for the code areas it touches.

## License

BoB is released under the [MIT License](LICENSE). `bob-grill/` is adapted from Matt Pocock's MIT-licensed `grilling` skill and keeps its own notice in [`bob-grill/LICENSE`](bob-grill/LICENSE).
