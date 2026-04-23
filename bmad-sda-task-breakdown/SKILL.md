---
name: bmad-sda-task-breakdown
description: Decomposes a feature into implementable tasks with dependency graph, complexity estimates, and parallel work streams. Use when breaking down a feature into tasks, planning sprints, or creating Jira tickets.
---

# Task Breakdown

Decomposes the feature into specific, implementable tasks organized by phase and dependency.

## Prerequisites

- Approved `feature-spec.md`
- Approved `technical-design.md`
- Approved `user-flows.md`
- Approved `test-plan.md`

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **task_breakdown** phase. Use them as follows:

- **Style guide**: Reference when estimating complexity — tasks that require following specific conventions (e.g., i18n with `Intl.t` hash keys, Redux Toolkit builder callback syntax for TypeScript, `simple-import-sort` ordering, SCSS modules) may need additional effort. The "DO NOT" rules apply to task scoping — don't include drive-by refactors (JS→TS conversion, class→function component rewrites) in bug fix tasks.
- **Repo structure**: Use as the definitive map for file path identification. Every task's "files to modify/create" list should reference real directories from the repo tree. Use the tree to identify sibling files that serve as implementation examples. Use the Key File Mappings table for scorecard-related work.
- **Backend patterns** (`patterns_backend_ruby.md`): Use to estimate complexity for backend tasks. Tasks involving `ValidationError` (single-point) are simpler than tasks requiring `Dry::Validation::Contract` (multi-field schema). Tasks touching AutoDocs forms need awareness of `ObjectReader`, `ExpressionError`, and the form required check pattern (`to_s.strip.empty?`). Flag tasks that cross the validation decision tree as higher complexity.
- **Frontend patterns** (`patterns_frontend_react.md`): Use to estimate complexity for frontend tasks. Tasks touching modals (Formik+Yup) differ from block settings (Valibot) and designer properties (getPropertyErrors). Tasks that require adding new `FORM_*_PATHS` + `ERROR_SUMMARY_CONFIG` entries are M+ complexity. Tasks mixing validation systems are red flags — call them out.
- **Validation limits** (`patterns_validation_complete.md`): Reference the KEY CONSTANTS table to ensure tasks include limit enforcement in acceptance criteria. Tasks for new fields should specify exact validation limits. Also flag tasks touching areas with known gotchas (e.g., `validate_required` nil bug, dirty guard, dead anchor links) as higher risk.
- **Bug patterns** (`fix_knowledge_base.md`): Cross-reference task file paths against `kb_index.json → by_code_area`. Tasks that touch code areas with many known patterns (e.g., chart rendering, autodocs forms, accessibility) carry higher regression risk — flag them and bump complexity estimate accordingly. Use batch grouping signals for tasks that could be combined.
- **Testing patterns** (`patterns_testing.md`): Use to estimate effort for test tasks. Tasks with known test coverage gaps (e.g., `useValidation` hook, FormSlides) need extra test infrastructure work. Tasks requiring new integration test setup (`*.itest.ts`, `MAGMA_TEST_SERVICES_AVAILABLE`) are higher complexity.
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): Tasks involving Magma/analytics should be scoped to Nutella's integration points only — never scope tasks to "fix Magma internals." Flag `schemaVersion` coupling as a dependency risk. Tasks requiring `magma-integration` specs need staging environment access.

### Step 1: Read All Prior Artifacts

1. Read `feature-spec.md` -- requirements and scope
2. Read `technical-design.md` -- implementation details, file paths, data model, APIs
3. Read `user-flows.md` -- all interaction paths
4. Read `test-plan.md` -- test cases (tasks should produce code that these tests verify)
5. Read `.sdlc/config.yaml` -- project structure
6. Read the template at [templates/tasks.md](templates/tasks.md)

### Step 2: Identify Task Boundaries

Break the implementation into tasks along these natural boundaries:

**Data Layer Tasks:**
- Schema/model changes (one task per new model or significant schema change)
- Data migrations (if needed)
- Seed data or fixtures

**Backend Tasks:**
- One task per API endpoint (or group closely related endpoints)
- One task per service/business-logic module
- One task per background job or worker

**Frontend Tasks:**
- One task per major UI component or page
- One task per complex hook or state management change
- One task per form or interactive flow

**Integration Tasks:**
- Feature flag setup
- End-to-end wiring (connecting frontend to backend)
- Monitoring/observability setup

**Each task should be:**
- Completable in 1-3 days
- Independently testable
- Assignable to one developer

If a task would take more than 3 days, break it down further.

### Step 3: Assign Complexity

For each task:
- **S (Small)**: < 1 day. Simple, well-understood change. Few files affected.
- **M (Medium)**: 1-2 days. Moderate complexity. Multiple files, some design decisions.
- **L (Large)**: 2-3 days. Complex logic, many files, or unfamiliar territory. Consider splitting.

### Step 4: Map Dependencies

For each task, identify:
- What tasks must complete before this one can start
- What tasks are blocked by this one

Build a dependency graph (Mermaid diagram) showing the critical path.

### Step 5: Group into Phases

Organize tasks into implementation phases:

1. **Foundation**: Data models, configuration, core abstractions
2. **Backend**: API endpoints, services, business logic
3. **Frontend**: Components, hooks, pages
4. **Integration & Polish**: Feature flags, E2E wiring, monitoring, docs

### Step 6: Identify Parallel Streams

Group tasks into work streams that can proceed independently:
- **Stream A (Backend)**: Data model through API endpoints
- **Stream B (Frontend)**: Components and hooks (can start after data model is stable)
- **Stream C (Testing/Infra)**: Feature flags, monitoring, E2E tests

### Step 7: Link to Test Cases

Each task should reference which test cases from the test plan it satisfies. This ensures every task has clear verification criteria.

### Step 8: Write the Task Breakdown

Write to `<artifact_dir>/<feature-slug>/tasks.md` using the template.

For each task, include:
- Specific file paths to modify or create (from the technical design)
- Acceptance criteria as a checkbox list
- Referenced test cases and requirements

**Jira-ready structure:** Each task MUST include fields that enable direct Jira sync in Phase 9:

| Field | Purpose | Example |
|-------|---------|---------|
| **Task ID** | Local identifier, maps to Jira issue | `TASK-001` |
| **Title** | Becomes Jira summary | `"Implement user validation endpoint"` |
| **Description** | Becomes Jira description body | Acceptance criteria + file paths + dependencies |
| **Complexity** | Maps to story points or T-shirt size | `M (1-2 days)` |
| **Dependencies** | Becomes Jira "blocked by" links | `TASK-001, TASK-003` |
| **Requirements** | Becomes Jira "implements" links | `R-001, R-002` |
| **Test Cases** | Becomes Jira "verified by" links | `TC-001, TC-005, ZTC-002` |

### Step 9: Self-Review

Verify before presenting:
- [ ] Every requirement from the feature spec maps to at least one task
- [ ] Every task has complexity, dependencies, and acceptance criteria
- [ ] Dependency graph has no cycles
- [ ] No task exceeds L (3 days) complexity
- [ ] Parallel work streams are identified
- [ ] Every task references at least one test case
- [ ] Task IDs are consistent across the document
- [ ] **Every task has the Jira-ready fields** (ID, title, description, complexity, dependencies, requirements, test cases) for Phase 9 sync
