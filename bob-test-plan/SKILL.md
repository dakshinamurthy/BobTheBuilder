---
name: bob-test-plan
description: Creates a comprehensive test plan with Given/When/Then test cases, priority levels, and traceability to requirements and user flows. Applies access and content-policy checks when the feature works on stored records. Use when writing a test plan, defining test cases, or planning QA strategy.
---

# Test Plan Generation

Produces a complete test plan with prioritized test cases mapped to requirements and user flows. Detects whether the feature works on records inside containers (workspaces, projects, folders) and, if so, applies the access, content-rule and state matrix.

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Document Standard

Write the document per `templates/doc-standard.md` in BoB: TL;DR first, readable in 15–20 minutes by a junior engineer, every decision written down, MVP scope only. It outranks any step below that asks for more length.

## Prerequisites

- Approved `feature-spec.md` (requirements with acceptance criteria)
- Approved `technical-design.md` (architecture, APIs, data model)
- Approved `security-review.md` (security findings, AI / LLM risk assessment, hand-off list of security test cases)
- Approved `user-flows.md` (all flows with steps and exit points)
- `golden-data.md` and `golden-data.json` — **EXPECTED if `ai_driven: true`** (drafted by groom §3c.5, refined by design §4d, hardened by security review §6b). Every TC for an AI-driven feature MUST cite at least one `GD-NNN`. If missing, the test plan warns at the top and proceeds with reduced traceability — not a blocker.
- **Normalized stack list and `stacks_in_scope`** passed in by the orchestrator (see `bob-orchestrate/resources/stacks.md`).

## Multi-Stack Iteration (read before Step 0)

When the feature touches multiple backend or frontend stacks, the test plan MUST cover each in-scope stack with its own layered set of test cases (unit / integration / E2E). Tag every test case with the stack it belongs to so Phase 7 (Implement) can route each test to the right stack.

Procedure:

1. Read `progress.yaml.stacks_in_scope`. Filter the orchestrator-supplied `stacks` lists to those names.
2. For each in-scope stack, generate the per-layer test cases using that stack's `test_framework` and `test_dir` (these drive the Automation column values — e.g., `Automated — Unit (rspec)` vs `Automated — Unit (pytest)`).
3. Add a `Stack` column to every test-case table, populated with the stack `name`. Cross-stack test cases (e.g., contract tests between a backend stack and a frontend stack) use `<backend-name> ↔ <frontend-name>` and live in an integration section.
4. The coverage summary at the end of the test plan MUST be per-stack AND total — readers must be able to see at-a-glance that every in-scope stack has a reasonable share of P0 + P1 cases.
5. If `stacks_in_scope` is unset or empty, default to every configured stack (single-stack backward compatibility).

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **test_plan** phase and apply them per [references/kb-guidance.md](references/kb-guidance.md).

### Step 1: Read All Prior Artifacts

1. Read `feature-spec.md` -- extract all requirements and their acceptance criteria
2. Read `technical-design.md` -- extract API contracts, data model, and testing strategy section
3. Read `security-review.md` -- extract:
   - The full **Findings** table (every Critical / High / Medium finding MUST be covered by at least one test case)
   - The **AI / LLM Risk Assessment** section (every LLM01–LLM10 marked Pass / Gap / Risk MUST be reflected in TC-SEC-AI-XXX cases below; an entry marked N/A still requires a one-line negative test asserting the surface really is absent)
   - The **Hand-Off Notes → Test Plan (TC-SEC-XXX)** list (these are pre-enumerated security test IDs the test plan MUST adopt)
   - The **Mitigation Plan** (every mitigation has a verifying test)
4. Read `user-flows.md` -- extract all flows, decision points, and exit points
5. Read `golden-data.md` and `golden-data.json` -- **only when `feature-spec.md` has `ai_driven: true`**. The dataset is the source of truth for expected inputs/outputs. Every TC for an AI-driven feature MUST cite at least one `GD-NNN` in its **Golden Reference** column (see Step 4-gold). If the files are missing, emit a warning banner at the top of the generated `test-plan.md` ("Golden dataset missing — coverage by ID is unavailable; expect higher rate of post-merge AI-output drift") and proceed without `GD-NNN` citations.
6. Read `.sdlc/config.yaml` -- note the test frameworks (e.g., RSpec, Jest)
7. Read the template at [templates/test-plan.md](templates/test-plan.md)

### Step 2: Classify the Feature's Relationship to Records and Containers

Determine which category applies:

| Category | Criteria | Policy Testing |
|----------|----------|---------------|
| **Creates records in a container** | Feature adds records via the UI, the API or generation | Full access, content-rule and creation checks |
| **Modifies existing records** | Feature updates a record's properties, content or metadata | Full authorization and content-rule revalidation |
| **Reads or displays records** | Feature renders or queries records | View authorization and visibility checks |
| **No records or containers** | Feature does not touch stored records | Skip the policy section |

If the feature involves records or containers, proceed to Step 3. Otherwise, skip to Step 4.

### Step 3: Generate Access & Content Policy Test Cases

When Step 2 found that the feature creates, modifies or reads records, generate the authorization, content-rule, approval-workflow and state cases in [references/access-and-content-policy.md](references/access-and-content-policy.md). Otherwise skip this step.

### Step 4: Generate ATDD Scenario Tests (E2E First)

**IMPORTANT: Follow Acceptance Test-Driven Development (ATDD) ordering.** Generate tests in this strict order:
1. **E2E / Scenario tests first** — these validate the feature works end-to-end from the user's perspective
2. **Integration tests second** — these validate component interactions
3. **Unit tests last** — these validate individual functions/methods in isolation

This ensures the most valuable tests (proving the feature works for the user) are defined before lower-level implementation details.

#### 4a: E2E Scenario Tests (from User Flows)

For EACH user flow in `user-flows.md`, create a scenario test that exercises the full path:

- Each primary flow becomes a **P0 E2E scenario test** covering the entire happy path end-to-end
- Each alternative flow becomes an **E2E scenario test**
- Each error flow becomes an **E2E scenario test** verifying the correct error is surfaced
- Each edge case flow becomes an **E2E scenario test**

Format: Use Given/When/Then that describes the full user journey, not isolated function calls.

#### 4a-zephyr: Structure E2E Tests as Zephyr Test Cases (when `e2e.zephyr.enabled`)

When `.sdlc/config.yaml` has `e2e.zephyr.enabled: true`, every E2E test case from Step 4a MUST be structured in Zephyr test case format. These structured test cases serve as the bridge between the test plan and Playwright automation.

**For each E2E test case, produce the Zephyr format:**

```markdown
### ZTC-<NNN>: <Test Case Title>

| Field | Value |
|:------|:------|
| **Zephyr ID** | *ZTC-<NNN>* (local ID, Jira key assigned on creation) |
| **Priority** | *P0 / P1 / P2* |
| **Component** | *<feature area / component name>* |
| **Labels** | *<from e2e.zephyr.labels + feature-specific>* |
| **Preconditions** | *<state that must exist before test starts>* |
| **Linked Requirement** | *R-<NNN>* |
| **Linked User Flow** | *UF-<NNN>* |
| **Automation Target** | *Playwright* |

**Objective:** *<What this test proves in one sentence>*

**Test Steps:**

| # | Action | Test Data | Expected Result |
|---|--------|-----------|-----------------|
| 1 | *<user action or system setup>* | *<specific data values>* | *<observable result>* |
| 2 | ... | ... | ... |
| 3 | ... | ... | ... |

**Postconditions:** *<state after successful execution>*
```

**Zephyr formatting rules:**
- **Preconditions** must be specific enough for Playwright `beforeEach` setup (e.g., "User logged in as Editor role in workspace 'Test Workspace' with feature flag `my_feature` enabled")
- **Test Steps** must describe user-visible actions (click, navigate, type, select) and observable results (element visible, text displayed, URL changed, toast shown) — these map directly to Playwright `page.click()`, `page.fill()`, `expect(locator).toBeVisible()` calls
- **Test Data** column must include specific values, selectors, or URLs — not abstract descriptions
- **Expected Result** must be verifiable by Playwright assertions (element state, text content, URL, network response)
- Each test case should be self-contained — no dependencies on other test cases' side effects

**Naming convention:** `ZTC-<NNN>` where NNN starts at 001 and increments. Map each to its corresponding `TC-<XXX>` ID from the general test plan for traceability.

#### 4b: Integration Tests (from Technical Design)

- Each API endpoint gets: valid request, invalid request, auth failure, not found
- Each service-to-service interaction gets: success, failure, timeout
- Each data pipeline gets: happy path, malformed input, empty input

#### 4c: Unit Tests (from Requirements)

- Each P0 requirement's Given/When/Then becomes at least one unit test case
- Each P1 requirement gets at least one unit test case
- P2 requirements get unit test cases if straightforward
- Each data model validation rule gets a unit test case
- Each frontend component gets: render, interaction, error state

### Step 4-gold: Map Golden Cases to Test Cases (only if `ai_driven: true` and `golden-data.{md,json}` exists)

Only when `ai_driven: true` and `golden-data.{md,json}` exist: map every `GD-NNN` to test cases and build the Golden Coverage Matrix per [references/golden-mapping.md](references/golden-mapping.md).

### Step 5: Generate Failure Test Cases (risk-based, MVP scope)

For each MVP flow, add the failure cases that carry real risk, working through the categories in [references/failure-cases.md](references/failure-cases.md) (permissions, not found, validation, conflicts, dependency failure, flags, rate limits, data edge cases, observability, NFRs, KB regressions, combinations). Security cases (5j) are always required: every `security-review.md` finding gets a `TC-SEC-` or `TC-SEC-AI-` case. Skip categories the MVP doesn't touch and say so in one line.

### Step 6: Classify Each Test Case

Give every test case an automation classification (Playwright E2E, API, unit, performance, accessibility, semi-automated or manual) with its reason, using the rules in [references/automation-classification.md](references/automation-classification.md).

### Step 6a: Automation Strategy Summary

Summarise counts and execution order per [references/automation-classification.md](references/automation-classification.md) (§ Automation Strategy Summary).

### Step 7: Build Traceability

Create three matrices:

1. **Requirement -> Test Cases**: Every requirement should map to at least one test case. Flag gaps.
2. **User Flow -> Test Cases**: Every flow should have at least one test covering its happy path. Flag gaps.
3. **Policy Rule -> Test Cases**: Every applicable content rule should have pass + fail test cases.

**Plus, when `ai_driven: true` and `golden-data.{md,json}` exists:**

4. **Golden Coverage Matrix**: Every `GD-NNN` MUST be cited by at least one TC, with category-appropriate routing per Step 4-gold. Format:

   | GD ID | Category | Test Cases Citing | Status |
   |-------|----------|-------------------|--------|
   | GD-001 | happy | TC-001, TC-013 | Covered |
   | GD-013 | adversarial | TC-SEC-AI-005 | Covered |
   | GD-020 | regression | (none) | **Gap** |

   Every `Gap` row MUST be either filled before the test plan completes, or accompanied by a one-line written justification (e.g., "no automatable assertion possible — covered by manual TC-MAN-007").

### Step 8: Identify Coverage Gaps

List any:
- Requirements without test cases
- User flows without test cases
- Error states from the technical design without test cases
- API endpoints without both success and failure test cases
- Content rules without both pass and violation test cases
- Roles without authorization test cases
- Item states without operation test cases
- External service failure modes without test cases

### Step 9: Write the Test Plan

Write to `<artifact_dir>/<feature-slug>/test-plan.md` using the template.

**Output requirements:**
- Every test case uses Given/When/Then format
- Test summary table has accurate counts by priority and type
- All traceability matrices are complete
- Access & content policy section is filled in (if applicable)
- Failure matrix is completely filled in
- Coverage gaps are explicitly listed
- P0 test cases should be sufficient to verify the feature works at a basic level
- **If Zephyr is enabled**: All E2E test cases use the Zephyr format from Step 4a-zephyr

### Step 9a: Prepare Zephyr Test Cases for Jira Sync (when `e2e.zephyr.enabled`)

When `e2e.zephyr.enabled`, prepare the Zephyr registry for Phase 9 per [references/zephyr.md](references/zephyr.md).

### Step 10: Self-Review

Verify before presenting:
- [ ] **ATDD ordering is respected**: E2E scenario tests appear before integration tests, which appear before unit tests
- [ ] Every P0 requirement has at least one P0 test case
- [ ] Every primary user flow has a corresponding E2E scenario test
- [ ] Every API endpoint has success + failure test cases
- [ ] **Every role has at least one authorization test case (if the feature involves records)**
- [ ] **Every applicable content rule has pass + violation test cases**
- [ ] **Item state matrix is covered (normal, archived, deleted, pending)**
- [ ] **Container state checks are covered (deleted, not found, read-only or shared, public)**
- [ ] **Every failure category in `references/failure-cases.md` that the MVP touches has at least one test case** (skipped categories named with a reason)
- [ ] **KB regression tests are included** for every matching bug pattern in the feature's code areas (if KB loaded)
- [ ] **Every MVP observability item from the design has fire / no-fire cases** (none for deferred items)
- [ ] **Security NFR tests are present** (injection, XSS, CSRF, authz bypass, IDOR, SSRF, open redirect, secret-in-logs, rate limit, ReDoS / zip-bomb)
- [ ] **Every Critical / High / Medium finding in `security-review.md` is covered by at least one `TC-SEC-` test case**, with the originating finding ID cited
- [ ] **Every LLM01–LLM10 entry from the AI / LLM Risk Assessment has at least one `TC-SEC-AI-` test** (or an explicit "no AI surface" justification carried forward from the security review)
- [ ] **Direct prompt-injection and indirect prompt-injection cases are present** for every LLM-facing input and every untrusted source the model reads (RAG docs, files, tool outputs)
- [ ] **System-prompt extraction probe** and **sensitive-data-in-prompt** assertions are present for every LLM-facing surface
- [ ] **Slopsquatting check** (dependency-manifest verification against the official registry) is present whenever AI-assisted code generation produces dependency changes
- [ ] **Reliability tests are present** for each dependency's failure and the flag toggle
- [ ] **Performance tests cover the MVP limits** in the design
- [ ] **The plan follows `templates/doc-standard.md`**: TL;DR first; automation-level chart filled in; test cases cover the MVP and its security, with deferred scope left out
- [ ] Test summary counts match the actual test cases listed
- [ ] Given/When/Then format is used consistently
- [ ] All traceability matrices are filled in
- [ ] Coverage gaps are documented
- [ ] Combinatorial explosion is addressed (full matrix or documented pairwise reduction)
- [ ] **Every test case has an Automation classification** (no unclassified test cases)
- [ ] **Automation Summary table** counts match actual test case classifications
- [ ] **Automation ROI assessment** is provided for every Manual category with > 0 test cases
- [ ] **Automation Priority Roadmap** is filled in with recommended order and timing
- [ ] **No test case is marked Manual without a rationale** explaining why it cannot be automated
- [ ] **Zephyr test cases** (if enabled): Every E2E test case uses the ZTC format with preconditions, numbered steps, test data, and expected results
- [ ] **Zephyr test steps are Playwright-actionable**: Steps describe user-visible actions and assertions (not abstract descriptions)
- [ ] **Zephyr traceability**: Each ZTC maps to a TC ID, requirement, and user flow
- [ ] **Golden dataset coverage (if `ai_driven: true` and `golden-data.{md,json}` exists)**: every `GD-NNN` in `golden-data.json` is cited by at least one TC; every `category: "adversarial"` GD is cited by at least one `TC-SEC-AI-NNN` (with LLM Top 10 reference and originating finding ID); every `category: "regression"` GD is cited by at least one §5k regression TC (with KB pattern ID); the **Golden Coverage Matrix** is complete with no `Gap` rows OR each Gap has a documented justification; the **Golden Reference** column is present on every TC that exercises a golden case
- [ ] **Golden dataset missing warning (if `ai_driven: true` and the dataset is missing)**: the warning banner from Step 1 / Step 4-gold is emitted at the top of the generated `test-plan.md`
