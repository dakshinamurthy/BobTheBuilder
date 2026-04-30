---
name: bmad-sda-design
description: Generates a technical design document from an approved feature spec, grounded in actual codebase patterns. Use when creating a technical design, writing an engineering spec, or planning implementation architecture.
---

# Technical Design Generation

Produces a detailed technical design document grounded in the project's actual codebase.

## Prerequisites

- An approved `feature-spec.md` from the grooming phase
- Access to `.sdlc/config.yaml` for project stack details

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
3. Update `expected_assertions` so they are checkable by a snapshot test (Phase 6).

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
- [ ] **Golden dataset refined (if `ai_driven: true`)**: every `GD-NNN`'s `expected_output_contract` is concrete (no `"status": "TBD — design phase"` entries remain); design-driven cases (chunking, streaming, caching, tenant isolation, tool-calling) are added where the architecture introduces them; every distinct API / data-model shape has at least one happy + one edge `GD-NNN`; `golden-data.md` and `golden-data.json` are byte-equivalent in content and `schema_version` / `refined_in_phase` are bumped
