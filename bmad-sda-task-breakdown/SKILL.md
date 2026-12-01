---
name: bmad-sda-task-breakdown
description: Splits a feature into vertical-slice tasks, each a thin end-to-end behaviour with acceptance criteria, linked test cases and the tasks that block it. Use when breaking a feature into tasks, planning implementation order, or preparing Jira tickets.
---

# Task Breakdown

Splits the feature into **vertical slices**: tasks that each cut a thin but complete path through every layer they need (schema, API, UI, tests) and deliver one behaviour you can demo or verify on its own. The implement phase builds one task at a time, test first, in a fresh context, so each task must carry everything that build needs.

## Prerequisites

- Approved `feature-spec.md`
- Approved `technical-design.md`
- Approved `user-flows.md`
- Approved `test-plan.md`

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **task_breakdown** phase. Use them as follows:

- **Style guide**: Reference when sizing tasks — tasks that require following specific conventions (e.g., i18n with `Intl.t` hash keys, Redux Toolkit builder callback syntax for TypeScript, `simple-import-sort` ordering, SCSS modules) may need additional effort. The "DO NOT" rules apply to task scoping — don't include drive-by refactors (JS→TS conversion, class→function component rewrites) in bug fix tasks.
- **Repo structure**: Use as the definitive map for file path identification. Every task's "files to modify/create" list should reference real directories from the repo tree. Use the tree to identify sibling files that serve as implementation examples. Use the Key File Mappings table for scorecard-related work.
- **Backend patterns** (`patterns_backend_ruby.md`): Use to estimate complexity for backend tasks. Tasks involving `ValidationError` (single-point) are simpler than tasks requiring `Dry::Validation::Contract` (multi-field schema). Tasks touching AutoDocs forms need awareness of `ObjectReader`, `ExpressionError`, and the form required check pattern (`to_s.strip.empty?`). Flag tasks that cross the validation decision tree as higher complexity.
- **Frontend patterns** (`patterns_frontend_react.md`): Use to estimate complexity for frontend tasks. Tasks touching modals (Formik+Yup) differ from block settings (Valibot) and designer properties (getPropertyErrors). Tasks that require adding new `FORM_*_PATHS` + `ERROR_SUMMARY_CONFIG` entries are M+ complexity. Tasks mixing validation systems are red flags — call them out.
- **Validation limits** (`patterns_validation_complete.md`): Reference the KEY CONSTANTS table to ensure tasks include limit enforcement in acceptance criteria. Tasks for new fields should specify exact validation limits. Also flag tasks touching areas with known gotchas (e.g., `validate_required` nil bug, dirty guard, dead anchor links) as higher risk.
- **Bug patterns** (`fix_knowledge_base.md`): Cross-reference task file paths against `kb_index.json → by_code_area`. Tasks that touch code areas with many known patterns (e.g., chart rendering, autodocs forms, accessibility) carry higher regression risk — flag them and bump complexity estimate accordingly. Use batch grouping signals for tasks that could be combined.
- **Testing patterns** (`patterns_testing.md`): Use to estimate effort for test tasks. Tasks with known test coverage gaps (e.g., `useValidation` hook, FormSlides) need extra test infrastructure work. Tasks requiring new integration test setup (`*.itest.ts`, `MAGMA_TEST_SERVICES_AVAILABLE`) are higher complexity.
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): Tasks involving Magma/analytics should be scoped to Nutella's integration points only — never scope tasks to "fix Magma internals." Flag `schemaVersion` coupling as a dependency risk. Tasks requiring `magma-integration` specs need staging environment access.

### Step 1: Read All Prior Artifacts

1. Read `feature-spec.md` -- requirements and scope
2. Read `technical-design.md` -- contracts, data model, components, file locations
3. Read `user-flows.md` -- interaction paths, including abuse and failure flows
4. Read `test-plan.md` -- every test case (`TC-`, `TC-SEC-`, `TC-SEC-AI-`, `ZTC-`) and, when `ai_driven: true`, the golden cases (`GD-`)
5. Read `security-review.md` -- implementation constraints and mitigations
6. Read `.sdlc/config.yaml` -- stacks and project structure
7. Read the template at [templates/tasks.md](templates/tasks.md)

### Step 2: Find Prefactoring

Look for changes to existing code that would make the feature easy to add: extracting a shared helper, widening an interface, adding a seam that tests can reach. Each becomes a task at the front of the graph, with its own tests showing behaviour is unchanged. Make the change easy, then make the easy change.

### Step 3: Draft Vertical Slices

Split the rest of the work into slices:

- **The first slice is a tracer bullet**: the thinnest path that runs end to end through every layer the feature touches, even if it handles only the simplest case. Later slices widen it.
- **Each slice delivers a behaviour, not a layer.** "User can save a draft with a title" is a slice; "add drafts table" or "build drafts API" is a layer and goes inside the slice that first needs it.
- **Each slice fits one fresh session**: roughly a day or two of work, small enough that one implement run can build and test it without carrying context from other tasks.
- **Security mitigations are explicit.** Each mitigation in `security-review.md` becomes an acceptance criterion on the slice it protects, or its own slice when it stands alone (rate limiting, audit logging).
- **Wide refactors are the exception.** A mechanical change that breaks many call sites at once (renaming a column, retyping a shared symbol) can't land as one green slice. Sequence it as expand, migrate, contract: add the new form beside the old; move call sites over in batches, one task per batch; then remove the old form in a task blocked by every batch.

### Step 4: Set Blocking Edges

For each task, list the tasks that must be finished before it can start. Include only real blockers: a task that merely touches the same area isn't one. Tasks with no blockers form the starting **frontier**; the graph must have no cycles.

### Step 5: Link Test Cases and Requirements

Assign every automatable test case and every `GD-` case to exactly one task, the one whose behaviour it verifies. This list is what the implement phase builds test-first, so a test case missing from every task never gets built. Also link each task to the requirements (`R-`) it delivers.

### Step 6: Size and Describe Each Task

For each task record:

- **What it delivers**: the behaviour, from the user's point of view.
- **Acceptance criteria**: checkboxes, including validation limits, error states and the security mitigations from Step 3.
- **Stacks**: which in-scope stacks it touches.
- **Complexity**: S (under a day), M (1–2 days), L (split it).
- **Likely files**: hints from the design for where the change lands. The implementer confirms them against the code.

### Step 7: Review the Breakdown with the User

Present the tasks as a numbered list, each with its title, blockers and what it delivers. Ask:

- Is the granularity right, or are some tasks too coarse or too fine?
- Does each blocking edge reflect a real dependency?
- Should any tasks be merged or split?

Revise until the user approves.

### Step 8: Write the Task Breakdown

Write `<artifact_dir>/<feature-slug>/tasks.md` using the template. Every task starts with `Status: pending`; the implement phase updates it.

Each task carries the fields Phase 9 (Jira Sync) needs:

| Field | Becomes in Jira | Example |
|-------|-----------------|---------|
| **ID** | Local key mapped to the Jira issue | `T-001` |
| **Title** | Summary | `User can save a draft with a title` |
| **What it delivers + acceptance criteria** | Description | |
| **Complexity** | Story points / T-shirt size | `M` |
| **Blocked by** | "is blocked by" links | `T-001, T-003` |
| **Requirements** | "implements" links | `R-001, R-002` |
| **Test cases** | "verified by" links | `TC-001, TC-SEC-002, ZTC-002` |

### Step 9: Self-Review

Verify before presenting:
- [ ] The first task is an end-to-end tracer bullet, and every task delivers a behaviour rather than a layer
- [ ] Every requirement in the feature spec maps to at least one task
- [ ] Every automatable test case and `GD-` case is linked to exactly one task
- [ ] Every `security-review.md` mitigation appears as an acceptance criterion or task
- [ ] No task is sized L; each fits one fresh implement session
- [ ] Blocking edges are real, and the graph has no cycles
- [ ] Every task has the Jira fields above and `Status: pending`
