---
name: bmad-sda-design
description: Generates two artifacts from an approved feature spec — (1) `technical-design.md`, the comprehensive engineering specification grounded in actual codebase patterns, and (2) `design-brief.md`, a 3–5 page reviewer-friendly distillation suitable for peer review. Use when creating a technical design, writing an engineering spec, planning implementation architecture, or preparing a design for peer review.
---

# Technical Design Generation

Produces two sibling artifacts:

1. **`technical-design.md`** — the canonical, comprehensive engineering specification grounded in the project's actual codebase. Consumed by every downstream phase (Security Review, User Flows, Test Plan, TDD, Implement, Code Review, PR Plan).
2. **`design-brief.md`** — a short-form (3–5 page) distillation optimized for peer review. Contains only the chosen solution, the few decisions with non-obvious tradeoffs, explicit reviewer focus areas, and risks. It links into `technical-design.md` for everything else.

The long doc is canonical — if the two ever disagree, the long doc wins. The brief exists to make Phase 2's approval gate actually reviewable in ~15–20 minutes instead of forcing a 50-page read.

## Prerequisites

- An approved `feature-spec.md` from the grooming phase
- Access to `.sdlc/config.yaml` for project stack details
- **Proposed source-control plan provided by the orchestrator** — when the orchestrator launches this sandbox, it passes:
  - `proposed_branch_name` — derived from `jira.epic_key` (if set) and the feature slug, sanitized per `git check-ref-format`
  - `base_branch` — from `conventions.base_branch` (default `main`)
  - `repositories[]` — the list of git repo roots discovered by walking every normalized stack's `source_dirs` / `test_dir` and `e2e.test_dir`, merged with any explicit `conventions.repos`

  These values are inputs only — the sandbox MUST NOT run `git`. Branch creation happens in the orchestrator immediately before Phase 7 (Implement); see `bmad-sda-orchestrate/SKILL.md` → "Source Control — Branch Determination & Creation".

- **Normalized stack list provided by the orchestrator** — `stacks` is a `{ backends: [...], frontends: [...] }` object with one entry per configured stack (see `bmad-sda-orchestrate/SKILL.md` → "Stack Resolution & Multi-Stack Handling"). Each entry has `name`, `language`, `framework`, `test_framework`, `source_dirs[]`, `test_dir`. The design subagent's job in Step 4f is to identify which of these stacks the feature touches and produce `stacks_in_scope` (a list of stack names) that downstream phases will iterate over.

- **UX reference provided by the orchestrator** (optional) — when the user picked `generate` or `html` for the wireframe, the file `<feature-dir>/ui-mock.html` is on disk; when they picked `figma`, `progress.yaml.ui_mock.figma_url` is set; when they picked `skip`, no UX reference exists. The design subagent uses whichever reference is provided as input to the UX-facing sections (Frontend Changes, Sequence Diagram).

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **design** phase. Use them throughout this skill as follows:

- **Style guide**: Use as the authoritative reference for all code conventions — import ordering, naming, TypeScript vs JavaScript decisions, Redux patterns, SCSS modules, i18n patterns. Every code example in the design must conform to the style guide.
- **Repo structure**: Use as the map for codebase research (Step 2). Instead of searching blindly, navigate directly to relevant directories. Use it to propose correct file placement for new code.
- **Backend patterns** (e.g., `patterns_backend_ruby.md`): When designing backend components, reference the validation architecture (ValidationError vs Dry contracts), API layer patterns (halt/json), and error handling conventions. Choose the correct validation approach based on the pattern decision tree.
- **Frontend patterns** (e.g., `patterns_frontend_react.md`): When designing frontend components, identify which of the three validation systems applies (Formik+Yup, Valibot, or getPropertyErrors). Reference error display patterns for the correct UI approach.
- **Analytics/integration patterns** (e.g., `patterns_magma_analytics.md`): When the feature touches analytics, search, or pipeline functionality, reference the Magma service boundary. Never design Magma internals — only design how Nutella calls or interprets Magma. Reference `schemaVersion` / `minDatasetVersion` coupling when designing analytics data flows. Use `MAGMA_TEST_SERVICES_AVAILABLE` awareness when proposing test strategies.
- **Bug patterns** (`fix_knowledge_base.md`): When designing around code areas with known patterns, reference the root causes and fix patterns to avoid reintroducing the same class of bugs. Flag any design decisions that risk triggering a known pattern.
- **Validation limits** (`patterns_validation_complete.md`): When designing data models, API contracts, or forms, reference the KEY CONSTANTS table for exact limits (title 200, description 2000, upload 20GB/50MB, share 50k/1k, search 512). Design should specify these limits explicitly in API contracts and form schemas — never leave them to implementation discretion. Also reference the `validate_required` vs `validate_required_new` distinction (nil short-circuit bug) when designing backend validation.
- **Testing patterns** (`patterns_testing.md`): Reference known test coverage gaps when making design decisions. If the design touches areas with known gaps (e.g., `useValidation` hook, FormSlides, AutoDocs controller), call out testability considerations and recommend how to make the design testable. Use the "checklist for new validation" to verify the design enables all required test layers (backend unit + integration + frontend Yup/component + cross-layer parity).

### Step 1: Read Context

1. Read `.sdlc/config.yaml` to understand the tech stack
2. Read the approved `feature-spec.md` for this feature
3. Read the template at [templates/technical-design.md](templates/technical-design.md)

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

### Step 3: Generate Considered Solutions

For each major design decision, present at least 2 options with pros/cons. Key decisions typically include:

- **Data model approach**: How to store/structure the data
- **API design**: REST endpoints, request/response shapes
- **Frontend architecture**: Component structure, state management
- **Integration strategy**: How this connects to existing code
- **Validation strategy**: Which validation system to use (see KB patterns if loaded — backend: ValidationError vs Dry contracts; frontend: Formik+Yup vs Valibot vs getPropertyErrors)

Recommend one option per decision with clear rationale. For each recommendation, cite specific evidence from the codebase (file paths, existing patterns) that supports the choice. When KB patterns are loaded, reference specific pattern IDs (e.g., "Following the pattern from P035, we use Dry contracts here because the form has 3+ cross-field rules").

### Step 4: Write the Technical Design

Write to `<artifact_dir>/<feature-slug>/technical-design.md` using the template. Ensure:

- **Introduction** references the feature spec and summarizes the problem
- **Architecture Overview** includes a Mermaid diagram showing the feature in system context
- **Implementation** section references actual file paths from Step 2
- **Data Model** specifies field names, types, and relationships
- **API Contracts** include full request/response JSON schemas
- **Sequence Diagram** shows the primary flow end-to-end
- **Testing Strategy** maps to the project's actual test frameworks from config
- **Deployment Plan** uses the project's feature flag system from config

### Step 4b: Observability Design (Mandatory)

This section is NOT optional. Every design MUST include:

**New Relic Instrumentation:**
- Custom transaction names for new API endpoints (format: `Custom/FeatureName/ActionName`)
- Custom events for key business logic outcomes (e.g., `RecommendationServed`, `PolicyViolationDetected`)
- Error tracking: which exceptions are reported and at what severity
- Alert conditions: thresholds that trigger PagerDuty (e.g., error rate > 5%, p99 latency > 2s)
- Dashboard panels: what metrics to visualize

**Amplitude Events:**
- Event name, trigger, and properties for each user-facing interaction
- Funnel definition if the feature involves multi-step flows
- Cohort definitions for A/B testing (if feature-flagged)

If the feature spec defined events in the Observability Plan, reference them here and add implementation details (where in the code to instrument, which libraries to use).

### Step 4c: Non-Functional Requirements (Mandatory)

Expand the NFRs from the feature spec into concrete, testable technical requirements:

**Security:**
- List every new user input and its validation strategy (allowlist, sanitization, bounds)
- List every authorization check the feature performs and where in the code it runs
- Identify any new data flows that touch sensitive information (PII, credentials, tokens)

**Reliability:**
- Define fallback behavior for every external dependency (Solr, S3, LLM, etc.)
- Specify retry strategy with backoff parameters
- Define circuit breaker thresholds if calling external services
- Document what happens when the feature flag is toggled mid-request

**Performance:**
- Define latency budget for each new endpoint (e.g., p50 < 200ms, p99 < 1s)
- Estimate query complexity and document upper bounds
- Identify caching opportunities and cache invalidation strategy
- Document expected throughput and how the design handles 10x traffic spikes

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

If `ai_driven: true` was set retroactively (legacy feature) and groom did not produce a golden dataset, generate one now using the structure documented in `bmad-sda-groom/SKILL.md` §3c.5. Do NOT skip this — Phases 4, 6, and 8 all assume the dataset exists for AI-driven features.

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

A project may configure multiple backend stacks and multiple frontend stacks (see `bmad-sda-orchestrate/SKILL.md` → "Stack Resolution & Multi-Stack Handling"). Most features only touch a subset — e.g., a search-relevance change might involve the `search` backend stack and the `web` frontend stack, but leave the `mobile`, `admin`, and `jobs` stacks untouched. Phase 2 (Design) is responsible for declaring which stacks are in scope so that Phases 4 (Test Plan), 6 (TDD), 7 (Implement), 6a / 8 (Code Review) iterate only over those.

Procedure:

1. **Walk every entry** in the `stacks.backends[]` and `stacks.frontends[]` lists the orchestrator passed in.
2. **For each stack**, ask: does any change described in the Implementation, Data Model, or API Contracts sections of this design land in that stack's `source_dirs`? Or does the Frontend / Backend Changes section call out files in that stack's `source_dirs`?
   - If yes → in scope.
   - If no → out of scope.
3. **At least one stack MUST be in scope.** A feature that touches zero configured stacks is a configuration error — surface a `subagent_question` asking whether (a) the design is incomplete, or (b) the project's `stack.*` configuration is missing the codebase this feature actually touches.
4. **Populate the "Stacks in Scope" subsection** of the `## Source Control` section in `technical-design.md` per the template — one row per in-scope stack with name, role (`backend` / `frontend`), language/framework, and a short justification linking back to the Implementation section.
5. **Out-of-scope stacks**: list them in a one-line note below the table, so reviewers can sanity-check that nothing was accidentally dropped (e.g., *"Out of scope: jobs, mobile — feature is search-relevance only and has no async or mobile surface."*).

The orchestrator reads this section back when Phase 2 completes and persists the resolved name list to `progress.yaml.stacks_in_scope`. Downstream phases use that persisted list — not the prose — so the names you write here MUST exactly match the `name:` field of each stack as passed in by the orchestrator.

### Step 4g: Generate Design Brief (Mandatory)

Now that `technical-design.md` is complete, distill it into a peer-review-optimized **design brief** at `<artifact_dir>/<feature-slug>/design-brief.md` using the template at [templates/design-brief.md](templates/design-brief.md).

**Why a second artifact:** `technical-design.md` is correctly comprehensive — every downstream phase reads specific sections of it (Test Plan reads API Contracts; Implement reads Data Model; Code Review reads NFRs; Security Review reads everything). That makes the long doc indispensable but also unreviewable in a 30-minute pre-merge gate. The brief is the reviewer's entry point; the long doc is the engineer's reference.

**Hard length budget:** the populated brief MUST be **≤ 200 lines of markdown** (roughly 3–5 rendered pages). If a section pushes the brief past 200 lines, compress that section and link out to the corresponding §section of `technical-design.md`. Never re-fill the brief by trimming substance from the long doc — the long doc stays canonical.

**Content rules:**

1. **Problem (≤ 2 sentences).** Link to `feature-spec.md` for the full motivation. Do NOT restate the spec.
2. **Solution (≤ 150 words).** Describe the chosen approach in plain prose with confidence. Do NOT discuss alternatives in this section — they're under [Key Decisions](#key-decisions) below and the full discussion lives in `technical-design.md` § Considered Solutions. Cite 2–4 concrete codebase anchors (file paths, classes, pattern IDs).
3. **Architecture (one diagram).** Re-use the system-context Mermaid graph from `technical-design.md` § Architecture Overview. Component-internal diagrams and sequence diagrams stay in the long doc.
4. **Key Decisions (≤ 4 entries).** Only decisions with non-obvious tradeoffs and on which you actively want reviewer input. Each entry has four lines: *What we chose / Alternative considered (with link to long doc) / Why this (with codebase evidence) / Risk if wrong*. Boilerplate / consensus choices (e.g., "use the existing validation library") do NOT belong in the brief. If you find yourself wanting to add a 5th decision, the design has too many open questions — surface that as a `subagent_question` rather than padding the brief.
5. **What I Need From Reviewers (≤ 5 questions).** Be explicit. Reviewers reading this must know what feedback would be useful and what would be noise. Each question SHOULD link to the specific Decision or §section it references.
6. **Risks & Open Issues.** A small table — only what's not yet decided OR what's decided with a meaningful chance of changing. Severity is `Low / Medium / High`. Every row has a named owner and a next-step.
7. **Out of Scope (explicit).** So reviewers don't critique the wrong axis. Bulleted, one line each.
8. **Pointers to Deep Dives.** A small table mapping topics (Data model, API contracts, Observability, NFRs, Source Control, Stacks in Scope, Security Review, Golden Dataset, Feature Spec) to the corresponding §anchor in `technical-design.md` / sibling artifact. Reviewers who want depth go there.

**What MUST NOT be in the brief:**

- Full data model. Link to it.
- Full API contracts (request/response schemas). Link to them.
- Per-stack iteration of Backend Changes / Frontend Changes. The brief is one-shot per feature, not per stack.
- The Considered Solutions section in full. The brief mentions one alternative per Decision; the rest live in the long doc.
- Observability instrumentation details (New Relic event names, Amplitude funnels). Link out.
- Source Control table. Link out.
- NFR tables / latency budgets / retry curves. Link out.
- Self-review checklists.
- Golden dataset entries.

**Coherence with the long doc:**

- Every Decision in the brief MUST also appear in `technical-design.md` § Chosen Solution or § Considered Solutions. The brief does not introduce new content; it surfaces a curated subset.
- The architecture diagram in the brief MUST be identical to (or a strict simplification of) the one in `technical-design.md` § Architecture Overview. No new arrows, no new nodes that weren't in the long doc.
- If a reviewer's feedback during the Phase 2 approval gate triggers a change, the change MUST be applied to **both** files. Back-propagation always updates the long doc first, then re-derives the brief.

### Step 5: Self-Review

Verify before presenting:
- [ ] Architecture diagram is included and accurate
- [ ] At least 2 solutions were considered for the main design decision
- [ ] Data model has specific field names and types
- [ ] API contracts have request/response examples
- [ ] Sequence diagram covers the primary flow
- [ ] Implementation references real file paths in the codebase
- [ ] Testing strategy uses the correct frameworks from config
- [ ] Deployment plan mentions feature flags (if configured)
- [ ] **New Relic instrumentation is fully specified** (events, alerts, dashboard)
- [ ] **Amplitude events are fully specified** (name, trigger, properties)
- [ ] **Security NFR has concrete validation/auth details** (not boilerplate)
- [ ] **Reliability NFR has fallback and retry details** (not boilerplate)
- [ ] **Performance NFR has latency budgets and load estimates** (not boilerplate)
- [ ] Every design claim cites evidence from the codebase (file paths, existing patterns)
- [ ] **Source Control section is present and complete** (Step 4e): `Feature Branch` matches the orchestrator-supplied `proposed_branch_name` verbatim, `Base Branch` matches `base_branch`, the Repositories Touched table lists every entry from `repositories[]` with a non-placeholder "Reason in scope", and the "Pre-Implement Action" column is left as `pending` for the orchestrator to fill in
- [ ] **Stacks in Scope is populated** (Step 4f): every in-scope stack has a row with a justification grounded in the Implementation section; at least one stack is in scope; out-of-scope stacks are listed in the one-line note; every name matches a `name:` from the orchestrator-supplied `stacks.backends[]` / `stacks.frontends[]` exactly (no typos, no invented names)
- [ ] **Golden dataset refined (if `ai_driven: true`)**: every `GD-NNN`'s `expected_output_contract` is concrete (no `"status": "TBD — design phase"` entries remain); design-driven cases (chunking, streaming, caching, tenant isolation, tool-calling) are added where the architecture introduces them; every distinct API / data-model shape has at least one happy + one edge `GD-NNN`; `golden-data.md` and `golden-data.json` are byte-equivalent in content and `schema_version` / `refined_in_phase` are bumped
- [ ] **Design brief exists and respects the length budget (Step 4g)**: `<artifact_dir>/<feature-slug>/design-brief.md` is written, is **≤ 200 lines** of markdown, contains the eight required sections (Problem, Solution, Architecture, Key Decisions, Reviewer asks, Risks & Open Issues, Out of Scope, Pointers to Deep Dives), and contains NO new content that is not also in `technical-design.md`
- [ ] **Brief decision caps respected**: Key Decisions has 1–4 entries (not 0, not 5+); What I Need From Reviewers has 1–5 questions; both lists link into the specific §section of `technical-design.md` they reference
- [ ] **Brief and long doc agree**: every Decision in the brief is also in `technical-design.md` § Chosen Solution or § Considered Solutions; the brief's architecture diagram is identical to (or a strict simplification of) the long doc's § Architecture Overview diagram (no new arrows or nodes)
- [ ] **Reviewer focus line is set**: the "At a Glance" table's *Reviewer focus (one line)* field names the single most important thing reviewers should weigh in on — not boilerplate like "please review the design"
