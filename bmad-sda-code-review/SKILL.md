---
name: bmad-sda-code-review
description: Reviews generated test files and/or source code against SDLC artifacts using a configurable model. Use when reviewing TDD templates or scaffolded code.
---

# Code Review

Reviews generated code against the SDLC artifacts (feature spec, technical design, test plan, task breakdown). Runs with a user-specified model to provide an independent review perspective.

## Prerequisites

- `.sdlc/config.yaml` with `models.review` configured (the review model, NOT the thinking or generation model)
- Completed prior phases depending on scope:
  - **tdd** scope: `feature-spec.md`, `technical-design.md`, `user-flows.md`, `test-plan.md`, `tasks.md`, generated test files
  - **scaffold** scope: all of the above plus generated source files

## Inputs

The orchestrator passes two parameters when invoking this skill:

1. **scope**: `tdd` or `scaffold`
2. **files**: list of file paths to review (test files for tdd, source + test files for scaffold)

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **code_review** phase. This is the phase where KB knowledge has the highest impact — the reviewer uses it as an expert-level checklist.

- **Style guide**: The primary reference for all code quality checks. Verify every file against:
  - Import ordering (`simple-import-sort` rules: side-effect → external → internal absolute → relative, no blank lines between groups)
  - TypeScript vs JavaScript conventions (don't convert `.js` to `.ts` in bug fixes)
  - React patterns (functional components + hooks, named exports, `use*` prefix)
  - Redux patterns (JS: object syntax `extraReducers`; TS: builder callback syntax)
  - Naming conventions (files, folders, variables — PascalCase, camelCase, UPPER_SNAKE_CASE)
  - i18n (`Intl.t('key', 'Default')` — never hardcoded English strings)
  - Logging (`@highspot/logger` — never `console.log`)
  - The "DO NOT" rules (10 critical rules for AI-generated fixes)
- **All pattern files**: Use as an expert-level anti-pattern detector:
  - **Backend**: Verify correct validation approach (P035: `raise` vs Dry contract selection). Check nil-safety on `.empty?` calls (P033). Verify `Hspt::Intl.t` for all user-facing messages.
  - **Frontend**: Verify correct validation system used (P036: Formik+Yup vs Valibot vs getPropertyErrors — must not mix). Check Valibot schemas have defaults for optional fields (P038). Check error path mapping (P037: `FORM_*_PATHS` and `ERROR_SUMMARY_CONFIG`).
  - **Accessibility**: Check for custom `role="button"` without keyboard support (P028), `role="switch"` without Enter handler (P029), dialog controls with `tabIndex={-1}` (P030).
  - **Testing**: Flag `useValidation` mocks that hide error display bugs (P039). Check for ticket IDs in regression test names.
- **Bug pattern index**: For each file under review, look up its code area in `kb_index.json → by_code_area`. If the file matches known patterns, verify the reviewed code doesn't reintroduce the root cause. Use `by_category` for thematic review (e.g., all `accessibility` patterns when reviewing UI components).
- **Validation limits** (`patterns_validation_complete.md`): Reference the KEY CONSTANTS table as a mandatory review checklist. For every hardcoded limit in reviewed code, verify it matches the documented value (title 200, description 2000, upload 20GB/50MB, share 50k/1k, search 512). Flag any deviations. Reference the "Gotchas & Traps" section (7 items) as a mandatory review checklist — each gotcha is a known source of production bugs:
  1. Empty Yup schemas with `validate()` prop
  2. Dirty guard and save button coupling
  3. Dead anchor links in Lexical content
  4. Assessment validation mocked away
  5. `useValidationProps` vs `useValidation` hook confusion
  6. `CopilotModal.validationSchema = () => true` oddity
  7. Backend `validate_required` nil short-circuit
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): When reviewing code that touches analytics or Magma:
  - Verify Magma calls go through `MagmaRequestHandler`, not direct HTTP
  - Check `schemaVersion` / `minDatasetVersion` references match Magma documentation comments
  - Verify pipeline status handling covers all states (WAITING, PROCESSING, COMPLETE, ERROR)
  - Verify analytics frontend uses TS types for blueprint structures, not loose objects
  - Flag any code that attempts to modify Magma internals from within Nutella
- **Blueprint/DataView patterns** (from style guide): When reviewing scorecard, drilldown, or data view code:
  - Verify Blueprint folders follow the `v1.0.0/` versioning convention
  - Check `DATA_VIEW_IDS` usage and metadata exports
  - Verify drilldown configs include `sort` shape (P003)
  - Verify `numericSymbols` includes `B` for billions abbreviation (P011)

### Step 1: Read Configuration

1. Read `.sdlc/config.yaml` -- extract `models.review`
2. If `models.review` is not set, ask the user which model they want to use for the review
3. Read all prior SDLC artifacts for the feature:
   - `feature-spec.md` -- requirements, acceptance criteria
   - `technical-design.md` -- architecture, API contracts, implementation details
   - `test-plan.md` -- test cases with Given/When/Then
   - `tasks.md` -- file paths, acceptance criteria per task

### Step 2: Collect Files to Review

**For `tdd` scope:**
- Read all test files generated in Phase 6 (paths from `progress.yaml` or `tasks.md`)
- These are the spec files written to the project's test directories

**For `scaffold` scope:**
- Read all source files modified/created in Phase 7 (paths from `tasks.md`)
- Also re-read the test files from Phase 6 to check alignment

### Step 3: Launch Review with Review Model

Use the Task tool to launch a review subagent with the model specified in `models.review`. This MUST be a different model than the one that generated the code (`models.thinking` or `models.generation`), to ensure an independent perspective. Pass the subagent a detailed prompt containing:

1. The full content of the files to review
2. The relevant SDLC artifacts for context
3. The review checklist (from Step 4 or Step 5 below, depending on scope)
4. Instructions to produce a structured review report

The subagent should be launched in **readonly mode** to ensure it only analyzes and does not modify files.

### Step 4: TDD Review Checklist

When `scope = tdd`, the reviewer evaluates the generated test files against these criteria:

#### 4a: Test Coverage Completeness

- [ ] Every P0 test case from `test-plan.md` has a corresponding `it` block
- [ ] Every P1 test case has a corresponding `it` block
- [ ] P2 test cases are present where specified in the plan
- [ ] Test case IDs (TC-XXX) are referenced as comments for traceability
- [ ] No test cases from the plan are missing without justification

#### 4b: Assertion Quality

- [ ] Assertions are specific and meaningful (not `expect(true).to eq(true)`)
- [ ] Given/When/Then structure is reflected in each test body
- [ ] Expected values match the acceptance criteria in the feature spec
- [ ] Error cases assert specific error types/messages (not just "raises error")
- [ ] Edge cases test boundary values, not just happy paths

#### 4c: Test Structure and Conventions

- [ ] File naming follows project conventions (e.g., `*_spec.rb` for RSpec)
- [ ] `describe`/`context`/`it` nesting matches existing test patterns
- [ ] `let` blocks and `before` hooks follow project style
- [ ] Mocking/stubbing patterns match existing tests (doubles vs instance_doubles, allow vs expect)
- [ ] Require/import statements are correct

#### 4d: Test Independence

- [ ] Tests do not depend on execution order
- [ ] Shared state is properly isolated (no leaking between examples)
- [ ] Mocks/stubs are scoped appropriately (not global)

#### 4e: Gaps and Risks

- [ ] Identify any requirements from feature-spec.md not covered by tests
- [ ] Identify any user flows from user-flows.md not covered by tests
- [ ] Flag any tests that are trivially passing (testing nothing meaningful)
- [ ] Flag any tests that are overly coupled to implementation details

#### 4f: Knowledge Base Compliance (when KB is loaded)

- [ ] Test naming follows KB style guide conventions (RSpec: `describe '#method'`, `context 'when...'`, `it 'verb...'`; Jest: `describe('<Component>')`)
- [ ] Mocking patterns match KB conventions (`allow/receive` not `stub` in RSpec; `jest.mock()` at top in Jest)
- [ ] `useValidation` is NOT stubbed to `{ errors: {} }` in tests that should verify error display (KB P039 anti-pattern)
- [ ] Regression tests include ticket IDs in names (e.g., `[HS-90244]`)
- [ ] KB regression test cases from the test plan are present and correctly assert the fix behavior

### Step 5: Scaffold Review Checklist

When `scope = scaffold`, the reviewer evaluates the source code against these criteria:

#### 5a: Correctness

- [ ] Source code implements the behavior described in the technical design
- [ ] Feature flag gating is correctly implemented (flag OFF = zero behavior change)
- [ ] All branches in the dispatcher/router are reachable and correct
- [ ] Method signatures match what the tests expect
- [ ] Return types and data shapes match API contracts in technical-design.md

#### 5b: Security

- [ ] No SQL/NoSQL injection vulnerabilities (user input properly sanitized)
- [ ] No authorization bypass (ACL filters preserved, not weakened)
- [ ] No sensitive data exposure in logs or error messages
- [ ] Feature flag checks cannot be circumvented
- [ ] Dynamic configuration values are validated/bounded

#### 5c: Performance

- [ ] No N+1 query patterns introduced
- [ ] No unbounded loops or collections (limits applied where needed)
- [ ] No blocking external calls in the request path without timeout
- [ ] Cache-friendly patterns used where applicable
- [ ] Query complexity is bounded (e.g., group count capped)

#### 5d: Code Quality

- [ ] Follows existing codebase conventions and patterns
- [ ] No dead code or unreachable branches
- [ ] Method/variable names are clear and consistent with the codebase
- [ ] No unnecessary code duplication
- [ ] Error handling follows existing patterns

#### 5e: Backward Compatibility

- [ ] API response shape is unchanged (or changes are documented)
- [ ] Existing functionality works identically when feature flag is OFF
- [ ] No unintended side effects on existing features
- [ ] Existing tests still pass (no regressions)

#### 5f: Test Alignment

- [ ] Every source code method/branch has at least one test covering it
- [ ] Test assertions match the actual implementation behavior
- [ ] No source code paths exist without corresponding test coverage

#### 5g: Highspot Verbiage Compliance

- [ ] Code comments use correct Highspot terminology (spot not folder, item not document, group not team, role not permission level)
- [ ] User-facing strings (error messages, log messages, API response messages) use Highspot terminology
- [ ] Variable/method names follow Highspot domain conventions (check against existing codebase patterns)
- [ ] README/documentation changes use correct product language

| Flag if found | Should be |
|--------------|-----------|
| folder, directory | spot |
| document, file, asset | item |
| user group, team | group |
| permission level, access level | role |
| category, tag | list, list group |

#### 5h: Knowledge Base Pattern Compliance (when KB is loaded)

- [ ] Code follows the style guide import ordering, naming conventions, and formatting rules
- [ ] Correct validation system is used per KB P036 (Formik+Yup for modals, Valibot for block settings, getPropertyErrors for designer)
- [ ] Backend validation uses correct approach per KB P035 (raise for single-point, Dry for multi-field)
- [ ] All `.empty?` calls are nil-safe (`.to_s.strip.empty?`) per KB P033
- [ ] All user-facing strings use `Intl.t`/`Hspt::Intl.t` (never hardcoded English)
- [ ] Valibot schemas use `optional(type, default)` for new fields per KB P038
- [ ] New `getPropertyErrors` paths are added to `FORM_*_PATHS` and `FORM_*_ERROR_SUMMARY_CONFIG` per KB P037
- [ ] Custom `role="button"` elements have `tabIndex={0}` + `onKeyDown` per KB P028
- [ ] `role="switch"` elements handle Enter key per KB P029
- [ ] Dialog interactive controls are not hidden from keyboard per KB P030
- [ ] No `console.log` — use `@highspot/logger` per style guide
- [ ] No file extension changes (`.js` → `.ts`) as part of the fix per style guide DO NOT rules
- [ ] Code area cross-referenced against `kb_index.json → by_code_area` for known fragile patterns

#### 5i: Observability Completeness

- [ ] Every New Relic event defined in the technical design is instrumented in the source code
- [ ] Every Amplitude event defined in the feature spec is tracked in the source code
- [ ] Event properties match the spec (correct names, types, no missing fields)
- [ ] No observability instrumentation is missing compared to the design

### Step 5b: Meta-Review — LLM Reviewing the Review

After the initial review is complete, perform a meta-review to catch blind spots in the review itself:

1. **Review the review prompt**: Re-read the prompt that was sent to the review subagent. Ask: "Did the prompt give the reviewer enough context? Were the checklist items specific enough? Could the reviewer have missed something because the prompt was too vague?"
2. **Check for false negatives**: For each checklist item marked as passing, ask: "Is there a scenario where this could still be wrong despite passing the check?" Look specifically for:
   - Security checks that only tested one attack vector (e.g., checked SQL injection but not NoSQL injection)
   - Authorization checks that tested role-based access but not item-level or group-level access
   - Performance checks that only considered average load, not peak or spike scenarios
3. **Check for false positives**: For each finding raised, ask: "Is this actually a problem, or is the reviewer being overly cautious? Does the codebase convention support the reviewer's suggestion?"
4. **Identify review gaps**: Compare the list of files reviewed against the full set of changes. Ask: "Are there any files or code paths that were NOT reviewed? Are there cross-file interactions that the review missed?"

Add any additional findings from the meta-review to the report with the prefix `[META]` in the finding description.

### Step 6: Compile Review Report

Compile the subagent's findings into a structured report.

**Report structure:**

```markdown
# Code Review: <Feature Name> - <Scope>

## Verdict: Approve | Request Changes | Block

## Summary
<2-3 sentence summary of overall quality and key findings>

## Findings

| # | Severity | Category | File | Line | Finding | Suggestion |
|---|----------|----------|------|------|---------|------------|
| 1 | Critical/Major/Minor/Nit | Category | file.rb | 42 | Description | Fix suggestion |

### Severity Definitions
- **Critical**: Must fix before merging. Security issue, data loss risk, or broken functionality.
- **Major**: Should fix. Significant quality concern, missing test coverage, or performance risk.
- **Minor**: Nice to fix. Style issue, minor improvement, or documentation gap.
- **Nit**: Optional. Cosmetic or preference-based suggestion.

## Coverage Assessment

### Requirements Coverage
| Requirement | Covered by Tests | Covered by Code | Gap |
|-------------|:----------------:|:---------------:|-----|
| R-001 | Yes/No | Yes/No | Description if gap |

### Test Plan Coverage
| Test Case | Has Test | Test Passes | Notes |
|-----------|:--------:|:-----------:|-------|
| TC-001 | Yes/No | Yes/No/N/A | Notes |

## Verdict Rationale
<Explanation of why Approve / Request Changes / Block was chosen>
```

**Verdict criteria:**
- **Approve**: No critical or major findings. Minor/nit findings only.
- **Request Changes**: One or more major findings that should be addressed. No critical findings.
- **Block**: One or more critical findings that must be fixed before proceeding.

### Step 7: Write the Report

Write the review report to:
- `<artifact_dir>/<feature-slug>/review-tdd.md` (for tdd scope)
- `<artifact_dir>/<feature-slug>/review-code.md` (for scaffold scope)

### Step 8: Present to User

Present a summary of the review to the user:
1. The verdict (Approve / Request Changes / Block)
2. Count of findings by severity
3. Key findings (critical and major only)
4. Where the full report was written

The human review gate then applies:
- **If Approve**: Mark phase as completed, proceed to next phase
- **If Request Changes**: User reviews findings, may ask to re-run the reviewed phase (TDD or Scaffold) with fixes, then re-review
- **If Block**: User must address critical findings before proceeding
