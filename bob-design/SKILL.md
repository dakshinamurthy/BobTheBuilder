---
name: bob-design
description: Writes technical-design.md from an approved feature spec: a short, decision-complete design for a working MVP, grounded in the project's real code and readable in 15–20 minutes. Use when creating a technical design, writing an engineering spec, or planning implementation architecture.
---

# Technical Design

Writes `technical-design.md`: the design a junior engineer can build the MVP from without guessing. It follows `templates/doc-standard.md` in BoB: TL;DR first, about 3,000 words at most, every decision that shapes the code written down, and nothing beyond what a working MVP needs. Every downstream phase reads it.

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Document Standard

Write the document per `templates/doc-standard.md` in BoB: TL;DR first, readable in 15–20 minutes by a junior engineer, every decision written down, MVP scope only. It outranks any step below that asks for more length.

## Prerequisites

- An approved `feature-spec.md` from the grooming phase
- Access to `.sdlc/config.yaml` for project stack details
- **Proposed source-control plan provided by the orchestrator** — when the orchestrator launches this sandbox, it passes:
  - `proposed_branch_name` — derived from `jira.epic_key` (if set) and the feature slug, sanitized per `git check-ref-format`
  - `base_branch` — from `conventions.base_branch` (default `main`)
  - `repositories[]` — the list of git repo roots discovered by walking every normalized stack's `source_dirs` / `test_dir` and `e2e.test_dir`, merged with any explicit `conventions.repos`

  These values are inputs only — the sandbox MUST NOT run `git`. Branch creation happens in the orchestrator immediately before Phase 7 (Implement); see `bob-orchestrate/resources/source-control.md`.

- **Normalized stack list provided by the orchestrator** — `stacks` is a `{ backends: [...], frontends: [...] }` object with one entry per configured stack (see `bob-orchestrate/resources/stacks.md`). Each entry has `name`, `language`, `framework`, `test_framework`, `source_dirs[]`, `test_dir`. The design subagent's job in Step 4f is to identify which of these stacks the feature touches and produce `stacks_in_scope` (a list of stack names) that downstream phases will iterate over.

- **UX reference provided by the orchestrator** (optional) — when the user picked `generate` or `html` for the wireframe, the file `<feature-dir>/ui-mock.html` is on disk; when they picked `figma`, `progress.yaml.ui_mock.figma_url` is set; when they picked `skip`, no UX reference exists. The design subagent uses whichever reference is provided as input to the UX-facing sections (Frontend Changes, Sequence Diagram).

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **design** phase and apply them per [references/kb-guidance.md](references/kb-guidance.md).

### Step 1: Read Context

1. Read `.sdlc/config.yaml` to understand the tech stack
2. Read the approved `feature-spec.md` for this feature
3. Read the design template: the path in `templates.design` in `.sdlc/config.yaml` (relative to `bob.module_path`) when set, otherwise [templates/technical-design.md](templates/technical-design.md). Whatever its layout, keep the Source Control and Stacks in Scope sections from the default template; the orchestrator reads them back

### Step 2: Codebase Research

Before writing the design, research the existing codebase to ground the design in reality:

1. **Find similar features**: Search `source_dirs` for code that implements similar functionality. Read 2-3 representative files to understand patterns.
2. **Identify integration points**: Based on the feature requirements, find the modules/classes/components where the new feature will connect.
3. **Check existing data models**: Look at how similar data is structured in the project.
4. **Review test patterns**: Read 1-2 existing test files in `test_dir` to understand testing conventions.

Document specific file paths and code patterns you discovered -- these ground the design.

### Step 2b: Challenge the Feature Spec

Before designing, critically evaluate the approved spec against what you found in the codebase:

1. **Challenge feasibility**: For each P0 requirement, verify it is technically achievable with the current architecture. If the spec assumes something that the codebase does not support, push back: "The spec assumes [X], but the codebase currently does [Y]. This would require [Z] to change. Was this considered?"
2. **Challenge scope**: If the spec's requirements could be achieved with a simpler approach than implied, propose it: "The spec calls for [complex approach], but the codebase already has [simpler pattern] that could achieve 80% of the goal with 20% of the effort. Should we consider this?"
3. **Demand proof for performance claims**: If the spec claims the feature will handle certain loads or response times, verify against existing benchmarks in the codebase.

### Step 3: Decide, and Record Every Decision

List every decision the implementation depends on, including the ones that feel obvious: data shape and location, API shape, component and state structure, validation approach, defaults and limits, naming, error behaviour, migration of existing data, reuse versus build. For a junior engineer, an unwritten decision is a hidden one.

For each, pick the option that gets a correct, secure MVP working soonest, preferring patterns the codebase already uses (cite the file or KB pattern ID). Record it in the **Decision Log**: chosen, the alternative rejected, why. Anything you can't decide from the spec and the code becomes an **open question** with an owner; ask it as a `subagent_question` when it blocks the design.

### Step 4: Write the Technical Design

Write `<artifact_dir>/<feature-slug>/technical-design.md` from the template, in this order of importance:

1. **TL;DR** (≤ 5 bullets) and **MVP Scope**: what's in, what's deferred.
2. **Decision Log** and open questions.
3. **How It Works**: one paragraph and the primary sequence diagram.
4. **Changes by Layer**: data model (fields, types, defaults, migration), API contracts (request, response, errors and what the UI shows for each), backend and frontend changes, each citing the real file it touches or copies from.
5. **Security, Reliability, Performance (MVP only)**: every new input and its validation, every authorisation check, behaviour when each dependency fails, and the concrete limits the MVP needs.
6. **Testing Approach** (the seams worth testing) and **Rollout** (flag, audience, off switch).

Keep it MVP-sized:

- **No unnecessary integrations.** Don't add a service, dependency, analytics event, dashboard, alert, cache, queue or vendor unless the feature spec requires it for the MVP. Use the project's existing logging and metrics. Put everything else under "Deferred".
- **Observability**: only what the spec asks for, plus logging failures with the existing logger. Detailed instrumentation (custom events, dashboards, paging alerts) is deferred unless the spec requires it.
- **NFRs**: concrete numbers only where the MVP's correctness depends on them (an input limit, a timeout). Load modelling, circuit breakers and capacity planning are deferred unless the spec requires them.
- **Security is never deferred**: authentication, authorisation, input validation and data protection are always MVP.

If the document passes ~3,000 words, cut detail, not decisions: move a long schema or contract list into an appendix at the end and say so in one line.

### Step 4d: Refine the Golden Dataset (only if `ai_driven: true`)

If groom (Phase 1, Step 3c.5) wrote `<artifact_dir>/<feature-slug>/golden-data.md` and `<artifact_dir>/<feature-slug>/golden-data.json`, refine them now that the schemas, API contracts, and data model are firm.

> **Why design owns this step**: The Output Contract for an AI-driven feature is often left as `"status": "TBD — design phase"` during groom because the assembled prompt's response shape only stabilizes once the technical design picks a chunking strategy, streaming mode, persistence layer, etc. Phase 2b (Security Review) then adds adversarial cases. By Phase 4 (Test Plan) the dataset MUST be complete enough that every test case can cite a `GD-NNN`.

#### 4d.1: Lock the Output Contract

For every `GD-NNN` whose `expected_output_contract.status` is `"TBD — design phase"`:

1. Replace the TBD entry with concrete **structural invariants** (required fields, value ranges, forbidden tokens) derived from the API Contracts and Data Model sections of this design.
2. Cite the exact `technical-design.md` §location (e.g., `"schema_ref": "technical-design.md#api-contracts/POST-/podcasts"`).
3. Update `expected_assertions` so they are checkable by a snapshot test (Phase 7).

#### 4d.2: Add design-driven cases

Architecture decisions made in this phase typically surface new edge / negative cases the grooming step could not anticipate. For each of the following dimensions that applies, add at least one `GD-NNN`:

- **Chunking / pagination boundaries** (e.g., "chapter spans the page boundary", "input exactly equals the chunk size", "input one token over the chunk size")
- **Streaming vs. single-shot** (e.g., "stream truncated mid-response", "abrupt provider disconnect", "first chunk arrives after timeout budget")
- **Caching paths** (e.g., "cache hit returns identical output", "cache miss falls back to provider", "stale-while-revalidate edge")
- **Tenant isolation probes** (e.g., "request crafted to read another tenant's RAG corpus → expected: empty / 403")
- **Tool-calling / agent paths** (only if the design adds any tools): one happy path per tool + one schema-violation negative per tool

#### 4d.3: Cross-check coverage against the design

Walk the Data Model and API Contracts. Every distinct shape (request body / response body / persisted entity) MUST have at least one happy + one edge `GD-NNN`. Flag any uncovered shape as a gap to fill before the design phase completes.

#### 4d.4: Keep the two files in lockstep

Whenever you edit `golden-data.json`, you MUST update `golden-data.md` to match (and vice versa). The two files are the same content in two formats; they are not the same authority — but they MUST agree. Bump `schema_version` and add `"refined_in_phase": "design"` to the JSON when you edit.

#### 4d.5: Backfill if missing

If `ai_driven: true` was set retroactively (legacy feature) and groom did not produce a golden dataset, generate one now using the structure documented in `bob-groom/SKILL.md` §3c.5. Do NOT skip this — Phases 4, 6, and 8 all assume the dataset exists for AI-driven features.

If `ai_driven: false`, skip this step entirely (golden datasets are AI-only).

### Step 4e: Record Source Control Plan (Mandatory)

The technical design must state, in writing, which branch the feature will be implemented on and which repositories will receive changes. Downstream phases (Implement, Code Review, Jira Sync) rely on this section to know where to commit.

The orchestrator already computed the proposed plan and passed it into this sandbox as `proposed_branch_name`, `base_branch`, and `repositories[]` (see **Prerequisites**). Your job in this step is to render the plan into the `## Source Control` section of `technical-design.md` exactly as the template specifies.

Rules:

1. **Do not invent or modify the branch name.** Use `proposed_branch_name` verbatim. If you believe the name is wrong (e.g., the epic was set after groom and the slug looks stale), surface this as a `subagent_question` instead of silently editing the value — the orchestrator owns naming.
2. **Do not run `git`.** This sandbox is read-only with respect to source control. Branch creation is handled by the orchestrator in the pre-Phase-7 step.
3. **Populate the Repositories Touched table** with one row per entry in `repositories[]`. For the "Reason in scope" column, derive a short justification from the implementation sections you wrote in Step 4 (e.g., "Backend API + RSpec specs", "Frontend React components + Jest tests", "Playwright E2E"). For the "Pre-Implement Action" column, leave the value as `pending` — the orchestrator overwrites it when it actually creates the branch.
4. **Leave the "Created At (Phase 7 pre-flight)" field as the literal string `pending — set by orchestrator`** (matching the template). The orchestrator searches for this exact string and replaces it with the ISO timestamp when the branch is created.
5. If `repositories[]` is empty, this is a configuration error — surface a `subagent_question` asking the user to either populate `stack.*.source_dirs` or set `conventions.repos`. Do not write `technical-design.md` with an empty Repositories Touched table.

This section is **not** a recommendation — it is the binding source-control contract for the rest of the pipeline. The orchestrator reads it back when persisting `source_control` into `progress.yaml`.

### Step 4f: Identify Stacks in Scope (Mandatory)

A project may configure multiple backend stacks and multiple frontend stacks (see `bob-orchestrate/resources/stacks.md`). Most features only touch a subset — e.g., a search-relevance change might involve the `search` backend stack and the `web` frontend stack, but leave the `mobile`, `admin`, and `jobs` stacks untouched. Phase 2 (Design) is responsible for declaring which stacks are in scope so that Phases 4 (Test Plan), 7 (Implement) and 8 (Code Review) iterate only over those.

Procedure:

1. **Walk every entry** in the `stacks.backends[]` and `stacks.frontends[]` lists the orchestrator passed in.
2. **For each stack**, ask: does any change described in the Implementation, Data Model, or API Contracts sections of this design land in that stack's `source_dirs`? Or does the Frontend / Backend Changes section call out files in that stack's `source_dirs`?
   - If yes → in scope.
   - If no → out of scope.
3. **At least one stack MUST be in scope.** A feature that touches zero configured stacks is a configuration error — surface a `subagent_question` asking whether (a) the design is incomplete, or (b) the project's `stack.*` configuration is missing the codebase this feature actually touches.
4. **Populate the "Stacks in Scope" subsection** of the `## Source Control` section in `technical-design.md` per the template — one row per in-scope stack with name, role (`backend` / `frontend`), language/framework, and a short justification linking back to the Implementation section.
5. **Out-of-scope stacks**: list them in a one-line note below the table, so reviewers can sanity-check that nothing was accidentally dropped (e.g., *"Out of scope: jobs, mobile — feature is search-relevance only and has no async or mobile surface."*).

The orchestrator reads this section back when Phase 2 completes and persists the resolved name list to `progress.yaml.stacks_in_scope`. Downstream phases use that persisted list — not the prose — so the names you write here MUST exactly match the `name:` field of each stack as passed in by the orchestrator.

### Step 5: Self-Review

Verify before presenting:
- [ ] TL;DR comes first (≤ 5 bullets) and the document reads in 15–20 minutes (about 3,000 words or less)
- [ ] Every decision the code depends on is in the Decision Log with chosen / rejected / why, including defaults, limits, naming, error behaviour and data migration; nothing is left for the implementer to infer
- [ ] Open questions have owners and name the task they block
- [ ] MVP Scope separates in from deferred; no integration, dependency, event, dashboard or alert is in the MVP without a spec requirement behind it
- [ ] Data model has field names, types and defaults; API contracts have request, response and errors with what the UI shows
- [ ] Every claim about the codebase cites a real file or KB pattern
- [ ] Diagrams per the doc standard: system context, the primary sequence, the data model, and a state diagram if anything has states; each small and captioned
- [ ] Security: every new input has validation and every new action an authorisation check
- [ ] **Source Control** (Step 4e): Feature Branch is `proposed_branch_name` verbatim, Base Branch is `base_branch`, every repository is listed with a reason, and "Pre-Implement Action" is left `pending`
- [ ] **Stacks in Scope** (Step 4f): at least one in-scope stack, every name matches a configured stack exactly, out-of-scope stacks listed with a reason
- [ ] **Golden dataset refined (if `ai_driven: true`)**: no `"status": "TBD — design phase"` contracts remain; design-driven cases added; `golden-data.md` and `golden-data.json` agree
