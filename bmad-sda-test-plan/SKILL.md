---
name: bmad-sda-test-plan
description: Creates a comprehensive test plan with Given/When/Then test cases, priority levels, and traceability to requirements and user flows. Applies spot and item policy checks when the feature involves items in spots. Use when writing a test plan, defining test cases, or planning QA strategy.
---

# Test Plan Generation

Produces a complete test plan with prioritized test cases mapped to requirements and user flows. Automatically detects whether the feature operates on items within spots, and if so, applies the full matrix of spot policies, item permissions, and failure modes.

## Prerequisites

- Approved `feature-spec.md` (requirements with acceptance criteria)
- Approved `technical-design.md` (architecture, APIs, data model)
- Approved `user-flows.md` (all flows with steps and exit points)

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **test_plan** phase. Use them as follows:

- **Testing patterns** (e.g., `patterns_testing.md`): Use as the authoritative reference for test structure, naming conventions, mocking patterns, and assertion styles. The test plan should specify tests that follow these exact conventions (RSpec `describe`/`context`/`it` structure, Jest RTL query patterns, etc.). Use the "checklist for new validation" (§5) to ensure every validation change has all required test layers.
- **Known test coverage gaps**: Reference the "Test Coverage Gaps" sections in the testing and validation KB files. If the feature touches an area with known gaps (e.g., `useValidation` hook untested, FormSlides stubs validation, DocuSign envelope validation untested), explicitly add test cases to close those gaps.
- **Bug pattern index** (`kb_index.json` / `fix_knowledge_base.md`): For each code area the feature touches, look up related bug patterns. For every pattern found, add a **regression test case** that verifies the fix still holds. Reference the pattern ID (e.g., "TC-XXX: Regression for P021 — stale closure in Formik validate callback"). This prevents known-fixed bugs from regressing when nearby code changes.
- **Repo structure**: Use to verify test file placement matches the project's actual directory conventions.
- **Validation limits** (`patterns_validation_complete.md`): Use the KEY CONSTANTS table to generate exact **boundary value test cases**. For every field with a documented limit, generate tests at: valid (limit - 1), boundary (exact limit), and invalid (limit + 1). Examples: title at 199/200/201 chars, description at 1999/2000/2001, upload at 49MB/50MB/51MB. Also use the GOTCHAS & TRAPS section (7 items) as explicit edge case test scenarios — each gotcha should map to at least one test case.
- **Backend validation patterns** (`patterns_backend_ruby.md`): Use to generate test cases that verify the correct validation mechanism is used. Tests should assert `ValidationError` raises (not ActiveRecord validity), correct `halt 400` error shapes, and proper `Hspt::Intl.t` message keys. Reference the decision tree (§9) to verify the test plan covers the right validation type for each scenario.
- **Frontend validation patterns** (`patterns_frontend_react.md`): Use to generate test cases per validation system. Formik+Yup tests need blur → waitFor → error visible patterns. Valibot tests need `safeParseWithDefaults` assertions. `getPropertyErrors` tests need ErrorSummary and `FORM_*_PATHS` verification. Generate test cases that verify the correct system is used (P036 anti-pattern: mixing systems).
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): When the feature involves analytics, generate test cases for: Magma HTTP error handling, GraphQL error responses, pipeline status states (`WAITING`, `PROCESSING`, `COMPLETE`, `ERROR`), `schemaVersion` compatibility, and `MAGMA_TEST_SERVICES_AVAILABLE` gating (some tests can only run in integration environments).

### Step 1: Read All Prior Artifacts

1. Read `feature-spec.md` -- extract all requirements and their acceptance criteria
2. Read `technical-design.md` -- extract API contracts, data model, and testing strategy section
3. Read `user-flows.md` -- extract all flows, decision points, and exit points
4. Read `.sdlc/config.yaml` -- note the test frameworks (e.g., RSpec, Jest)
5. Read the template at [templates/test-plan.md](templates/test-plan.md)

### Step 2: Classify the Feature's Relationship to Items and Spots

Determine which category applies:

| Category | Criteria | Policy Testing |
|----------|----------|---------------|
| **Creates new items in a spot** | Feature adds items via API or autogen (smart content, autodocs) | Full spot policy + item creation checks |
| **Modifies existing items** | Feature updates item properties, content, or metadata | Full item authorization + spot policy revalidation |
| **Reads/displays items** | Feature renders or queries items | View authorization + visibility checks |
| **No item/spot involvement** | Feature does not touch items or spots | Skip spot/item policy section |

If the feature involves items or spots, proceed to Step 3. Otherwise, skip to Step 4.

### Step 3: Generate Spot & Item Policy Test Cases

This step produces test cases for the full permission and policy matrix. Use the reference in [templates/test-plan.md](templates/test-plan.md) under "Spot & Item Policy Test Matrix".

#### 3a: Authorization by Role

For EACH operation the feature performs (create, update, delete, view, move, copy, share, archive, restore, respot), generate test cases for every role:

| Role | Expected for Create/Update | Expected for View | Notes |
|------|---------------------------|-------------------|-------|
| **Owner** | Allowed | Allowed | Full access |
| **Manager** | Allowed | Allowed | Full access |
| **Editor** | Allowed | Allowed | Can edit/delete items |
| **Contributor** | Conditional | Allowed | Can only edit OWN items when `spot_contributor` enabled |
| **Viewer** | Denied (403) | Allowed | Read-only |
| **Non-member** | Denied (403) | Denied (403) unless public spot | No access |
| **Domain super admin** | Allowed | Allowed | Overrides role |

**Contributor-specific cases** (when `spot_contributor` flag is relevant):
- Contributor creates item -> should succeed
- Contributor updates own item -> should succeed
- Contributor updates another user's item -> should be denied (403)
- Contributor deletes own item -> should succeed
- Contributor deletes another user's item -> should be denied (403)
- Contributor with `spot_contributor_content_and_links` creates webLink/pitchTemplate/smartpage/pageDesign/recording -> should succeed
- Contributor without `spot_contributor_content_and_links` creates gated content type -> should be denied

#### 3b: Spot Policy Rule Validation

For features that create or modify items, test each spot policy rule:

| Rule | Test When Enabled | Test When Violated |
|------|-------------------|-------------------|
| **internal_description** | Item with description passes | Item without description -> violation recorded |
| **external_description** | Item with ext description passes | Item without -> violation |
| **author** | Item with author passes | Item without author -> violation |
| **external_title** | Item with ext title passes | Item without -> violation |
| **feedback_owner** | Item with feedback owner passes | Item without -> violation |
| **list_membership** | Item in required list group passes | Item not in group -> violation |
| **expiration** | Item with expiration date passes | Item without -> violation |

**Auto-populate rules** (when enabled):
- `internal_description_auto_generate_enabled` -> description auto-generated
- `external_description_auto_generate_enabled` -> ext description auto-generated
- `auto_author` -> author auto-set
- `auto_feedback_owner` -> feedback owner auto-set

**Rule enforcement behavior:**
- Rule enforcement OFF + violations -> item created normally, violations stored in `spot_policy.violations`
- Rule enforcement ON + violations -> item created as `staged: true` (hidden until fixed)
- Rule enforcement ON + no violations -> item created normally
- Rule enforcement + content approval conflict -> `400 "Rule enforcement cannot be enabled when content approval is enabled"`

#### 3c: Content Approval / Workflow

When the spot has content approval enabled:

- Item created -> `staged: true`, workflow started
- Item updated when staged item exists -> staged item updated (not live)
- Item updated when no staged item -> new staged item created
- Content approval states: Staged -> In Review -> Approved / Declined / Discarded
- Reviewer approves -> item goes live
- Reviewer declines -> item remains staged, author notified

#### 3d: Item State Checks

Test operations against every item state:

| State | Create | Update | Delete | View | Archive |
|-------|--------|--------|--------|------|---------|
| **Normal (visible)** | N/A | Allowed | Allowed | Allowed | Allowed |
| **Archived** | N/A | 400 "Item is archived" | Allowed | Allowed | N/A |
| **Deleted** | N/A | 404 | 404 | 404 | 404 |
| **Staged (pending)** | N/A | Allowed (staged copy) | Allowed | Conditional | 400 |
| **Processing** | N/A | Depends on stage | N/A | Allowed (may be incomplete) | N/A |
| **Content infected** | N/A | Blocked | Allowed | Blocked/Warning | Allowed |
| **Content missing** | N/A | Allowed | Allowed | Error state | Allowed |
| **Content protected** | N/A | Limited | Allowed | Limited | Allowed |

#### 3e: Spot State Checks

Test operations when the spot itself is in a special state:

- Spot deleted -> 410 "This spot has been deleted"
- Spot not found -> 404 "This spot does not exist"
- Spot is mirroring consumer -> update denied, only `update_including_mirrored` works
- Spot is public (`anyone_can_view`) -> view allowed for non-members
- Spot with viewer groups -> item-level view checks apply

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
- **Preconditions** must be specific enough for Playwright `beforeEach` setup (e.g., "User logged in as Editor role in spot 'Test Spot' with feature flag `my_feature` enabled")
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

### Step 5: Generate Exhaustive Failure Test Cases

Go through EVERY failure category and generate test cases. Do not skip any.

#### 5a: Permission Failures (403)

- User not authenticated -> 401
- User authenticated but not a spot member -> 403
- User is a viewer attempting write operation -> 403
- User is a contributor attempting to modify another user's item -> 403
- Required feature flag disabled -> 403 AuthorizationError
- Domain-level right missing (e.g., `:social`, `:edit_spot`) -> 403
- Item-level viewer group restriction -> 403

#### 5b: Not Found / Gone (404, 410)

- Item ID does not exist -> 404
- Item has been soft-deleted -> 404
- Item has been cleaned (hard-deleted) -> 404
- Spot ID does not exist -> 404
- Spot has been deleted -> 410 "This spot has been deleted"
- Referenced parent/related entity not found -> 404

#### 5c: Validation Failures (400)

- Missing required fields -> 400 with field-specific error messages
- Invalid field types (string where number expected, etc.) -> 400
- Invalid content type for the operation -> 400
- Invalid item kind for the operation -> 400
- Attempting to add item to a folder or query -> 400
- Attempting to bookmark archived or staged item -> 400
- List does not belong to the spot -> 400
- Expiration interval out of range -> 400

#### 5d: Conflict / State Errors (409)

- Content processing not complete for requested version -> 409
- Concurrent modification (if applicable) -> conflict handling

#### 5e: External Service Failures

- S3/blob storage access error -> graceful error, logged
- S3 object not found -> 404 or fallback behavior
- LLM/AI service failure -> error message, no crash
- LLM returns invalid response format -> handled gracefully
- Network timeout to external service -> timeout handling
- YouTube/external API error -> logged, user-facing message

#### 5f: Feature Flag Failures

For each feature flag the feature depends on:
- Flag enabled -> feature works normally
- Flag disabled -> 403 or feature gracefully hidden
- Flag enabled for subset of users -> correct gating behavior

#### 5g: Rate Limiting

- If the feature's API endpoints have rate limits -> 429 when exceeded
- Verify rate limit resets after window

#### 5h: Data Integrity Edge Cases

- Empty input (empty string, empty array, null) for each field
- Maximum length input for each text field
- Special characters (unicode, emoji, HTML entities, script tags) in text fields
- Duplicate submissions (idempotency)
- Very large payloads
- Items with no content (content_missing state)
- Items with malicious content (content_infected state)

#### 5i: Observability Failures (Mandatory)

For EACH New Relic event defined in the feature spec / technical design:
- Event is emitted on the correct trigger -> verify event name and properties
- Event is NOT emitted when the feature flag is OFF -> verify no stale events
- Event properties contain the correct values (not null, not placeholder)
- Alert condition fires when threshold is breached -> verify alert routing

For EACH Amplitude event defined in the feature spec:
- Event is tracked on the correct user interaction -> verify event name and properties
- Event properties match the schema (correct types, no missing required fields)
- Event is NOT tracked for bot/automated traffic (if applicable)
- Event is NOT tracked when the feature flag is OFF

#### 5j: Non-Functional Requirement Tests (Mandatory)

**Security tests:**
- SQL/NoSQL/Solr injection attempt in every user-controllable input field
- XSS payload in every text field rendered in the UI
- CSRF token validation on every state-changing endpoint
- Authorization bypass attempt: access resource without required role
- Authorization bypass attempt: manipulate IDs to access another user's data
- Rate limiting enforcement on new endpoints

**Reliability tests:**
- External dependency (Solr, S3, LLM) is unavailable -> graceful degradation, no crash
- External dependency returns malformed response -> handled gracefully
- Feature flag toggled mid-request -> no inconsistent state
- Retry logic fires on transient failure -> eventual success
- Circuit breaker opens after threshold failures -> fast-fail for subsequent requests

**Performance tests:**
- Response time under normal load is within latency budget
- Response time under 10x load does not degrade beyond acceptable threshold
- No N+1 queries detected under load
- Memory usage does not grow unboundedly under sustained traffic

#### 5k: Knowledge Base Regression Tests (when KB is loaded)

For each bug pattern in the KB that touches a code area modified by this feature:

1. Look up the feature's code areas in `kb_index.json → by_code_area`
2. For each matching pattern ID, read the pattern's root cause and fix
3. Generate a regression test that verifies the fix still holds:
   - Name format: `Regression [P0XX]: <pattern name> [<original ticket>]`
   - Given: The condition that used to trigger the bug
   - When: The action that exposed the bug
   - Then: The correct behavior (from the fix pattern), NOT the original buggy behavior
4. Classify as P1 (Regression) priority

This ensures that new feature development in the same code area doesn't silently reintroduce previously fixed bugs.

#### 5l: Exhaustive Combinatorial Cases

For features with multiple independent variables (e.g., role × item state × spot type × feature flag), generate the FULL cross-product matrix, not just representative samples. Specifically:

1. Identify all independent dimensions (e.g., 7 roles × 7 item states × 5 spot states = 245 combinations)
2. If the full matrix exceeds 100 test cases, apply pairwise combinatorial testing to reduce while maintaining coverage
3. Document which combinations were pruned and why
4. Mark the pruned combinations as "covered by pairwise" in the traceability matrix

### Step 6: Classify Each Test Case

For every test case, assign:

**Priority:**
- **P0 (Smoke)**: Core functionality that must work. Happy path, basic auth checks, primary spot policy validation.
- **P1 (Regression)**: Important behavior. All role-based access tests, all spot policy rules, content approval flows, common error states.
- **P2 (Edge Case)**: Boundary conditions, rate limiting, external service failures, concurrent access, unusual inputs.

**Type:**
- **Unit**: Tests a single function/method/component in isolation with mocks
- **Integration**: Tests interaction between 2+ components (e.g., API endpoint hitting a service)
- **E2E**: Tests the full user flow from UI to database
- **Manual**: Cannot be automated or not worth automating (visual checks, complex setup)

**Layer:**
- **Backend**: Ruby/server-side test
- **Frontend**: TypeScript/React test
- **Full-stack**: Spans both layers

**Automation Feasibility** (MUST be assigned to every test case):
- **Automated — Playwright**: Full browser E2E test. Use when the test validates a user-visible flow through the UI (navigation, clicks, form fills, visual state assertions). Maps to a ZTC / Playwright spec.
- **Automated — API**: Request-level test without a browser. Use for API endpoint validation (status codes, response shapes, auth checks). Faster than Playwright, no UI dependency. Framework: RSpec request specs (backend) or supertest/fetch-based tests (frontend).
- **Automated — Unit**: Isolated function/component test. Use for business logic, validation rules, data transforms, component render/interaction. Framework: RSpec (Ruby), Jest + RTL (React).
- **Automated — Performance**: Load/stress test. Use for latency budgets, throughput, N+1 detection, memory bounds. Framework: k6, Artillery, or custom benchmark scripts.
- **Automated — Accessibility**: Automated a11y scan. Use for WCAG violations detectable by tooling (missing labels, color contrast, ARIA roles). Framework: axe-core (via Playwright `@axe-core/playwright` or Jest `jest-axe`).
- **Manual — Visual/UX**: Requires human eye. Use for design fidelity, animation smoothness, responsive layout feel, whitespace/alignment judgment, Figma match verification.
- **Manual — Exploratory**: Unscripted testing to find unexpected behavior. Use for new feature areas, complex multi-step workflows where edge cases are unknown.
- **Manual — Cross-browser**: Browser-specific rendering or behavior that requires testing on actual devices/browsers beyond what Playwright covers.
- **Manual — External dependency**: Test requires specific third-party service state (e.g., real S3 failure, real LLM response) that cannot be reliably mocked or simulated.
- **Semi-automated**: Can be partially automated (e.g., setup + teardown automated, but verification requires human judgment). Document which parts are automated and which are manual.

**Decision tree for choosing automation level:**

```
Does the test verify a user-visible browser flow?
  YES → Does it need human visual judgment (design fidelity, animation)?
    YES → Manual — Visual/UX
    NO  → Automated — Playwright
  NO  → Does it test an API endpoint (request/response)?
    YES → Does it need a real browser for auth/cookies?
      YES → Automated — Playwright
      NO  → Automated — API
    NO  → Does it test isolated logic (function, component, validation rule)?
      YES → Automated — Unit
      NO  → Does it test load/latency/throughput?
        YES → Automated — Performance
        NO  → Does it test accessibility?
          YES → Can a scanner detect it (missing labels, ARIA)?
            YES → Automated — Accessibility
            NO  → Manual — Visual/UX (screen reader behavior)
          NO  → Does it need a specific external service state?
            YES → Manual — External dependency
            NO  → Manual — Exploratory
```

### Step 6a: Automation Strategy Summary

After classifying all test cases, produce an **Automation Strategy Summary** that aggregates the counts and recommends the best approach:

**1. Automation counts by category:**

| Automation Level | Count | % of Total | Framework / Tool |
|-----------------|-------|-----------|-----------------|
| Automated — Playwright | N | X% | Playwright (`e2e.test_dir`) |
| Automated — API | N | X% | RSpec request specs / Jest supertest |
| Automated — Unit | N | X% | RSpec / Jest + RTL |
| Automated — Performance | N | X% | k6 / Artillery |
| Automated — Accessibility | N | X% | axe-core via Playwright or jest-axe |
| Semi-automated | N | X% | Mixed (document each) |
| Manual — Visual/UX | N | X% | Human tester |
| Manual — Exploratory | N | X% | Human tester |
| Manual — Cross-browser | N | X% | BrowserStack / real devices |
| Manual — External dependency | N | X% | Human + staging environment |
| **Total** | **N** | **100%** | |

**2. Automation ROI assessment:**
For each Manual category, briefly assess whether investment in automation would pay off:
- **Visual/UX**: "Consider visual regression with Playwright screenshots + Percy/Chromatic if this area changes frequently"
- **Cross-browser**: "Consider expanding Playwright browser matrix (chromium, firefox, webkit) if cross-browser bugs have been reported"
- **External dependency**: "Consider contract tests (Pact) or recorded HTTP cassettes (VCR/Polly) if this service interaction is critical"

**3. Automation priority recommendation:**
Recommend which test cases to automate first based on:
- P0 Playwright E2E tests → automate immediately (highest user-facing risk)
- P0 API tests → automate immediately (fast feedback, high value)
- P1 Unit tests → automate in sprint (prevent regressions)
- P2 Performance tests → automate after feature stabilizes
- Manual tests → schedule for QA sprint, revisit for automation quarterly

### Step 7: Build Traceability

Create three matrices:

1. **Requirement -> Test Cases**: Every requirement should map to at least one test case. Flag gaps.
2. **User Flow -> Test Cases**: Every flow should have at least one test covering its happy path. Flag gaps.
3. **Policy Rule -> Test Cases**: Every applicable spot policy rule should have pass + fail test cases.

### Step 8: Identify Coverage Gaps

List any:
- Requirements without test cases
- User flows without test cases
- Error states from the technical design without test cases
- API endpoints without both success and failure test cases
- Spot policy rules without both pass and violation test cases
- Roles without authorization test cases
- Item states without operation test cases
- External service failure modes without test cases

### Step 9: Write the Test Plan

Write to `<artifact_dir>/<feature-slug>/test-plan.md` using the template.

**Output requirements:**
- Every test case uses Given/When/Then format
- Test summary table has accurate counts by priority and type
- All traceability matrices are complete
- Spot/item policy section is filled in (if applicable)
- Failure matrix is completely filled in
- Coverage gaps are explicitly listed
- P0 test cases should be sufficient to verify the feature works at a basic level
- **If Zephyr is enabled**: All E2E test cases use the Zephyr format from Step 4a-zephyr

### Step 9a: Prepare Zephyr Test Cases for Jira Sync (when `e2e.zephyr.enabled`)

**Jira creation is deferred to Phase 9 (Jira Sync).** The test plan phase prepares the Zephyr content but does NOT create Jira issues directly. This allows the user to explore ideas without committing to Jira until ready.

**For each ZTC-<NNN> in the test plan, prepare the Jira description format:**

The orchestrator will use this format during Phase 9 Jira Sync to create each test case:

```
h2. Objective
<objective text>

h2. Preconditions
<preconditions>

h2. Test Steps
||#||Action||Test Data||Expected Result||
|1|<action>|<data>|<expected>|
|2|<action>|<data>|<expected>|

h2. Postconditions
<postconditions>

h2. Traceability
* EPIC: <epic_key> (linked during Jira Sync)
* Requirement: R-<NNN>
* User Flow: UF-<NNN>
* Test Plan TC: TC-<XXX>
* Automation: Playwright (e2e/<feature>/<test-file>.spec.ts)

h2. Labels
<labels from config + feature-specific>
```

Write a **Zephyr Test Case Registry** at the end of the test plan with Jira Key marked as "pending" (populated during Phase 9):

```markdown
## Zephyr Test Case Registry

| ZTC ID | Jira Key | Title | Priority | Automation | Automation Status |
|--------|----------|-------|----------|-----------|-------------------|
| ZTC-001 | *pending* | ... | P0 | Automated — Playwright | Pending |
| ZTC-002 | *pending* | ... | P0 | Automated — Playwright | Pending |
```

### Step 10: Self-Review

Verify before presenting:
- [ ] **ATDD ordering is respected**: E2E scenario tests appear before integration tests, which appear before unit tests
- [ ] Every P0 requirement has at least one P0 test case
- [ ] Every primary user flow has a corresponding E2E scenario test
- [ ] Every API endpoint has success + failure test cases
- [ ] **Every role has at least one authorization test case (if feature involves items/spots)**
- [ ] **Every applicable spot policy rule has pass + violation test cases**
- [ ] **Item state matrix is covered (normal, archived, deleted, staged)**
- [ ] **Spot state checks are covered (deleted, not found, mirroring, public)**
- [ ] **All failure categories from Step 5 (5a through 5l) have at least one test case**
- [ ] **KB regression tests are included** for every matching bug pattern in the feature's code areas (if KB loaded)
- [ ] **Every New Relic event has emit + no-emit test cases**
- [ ] **Every Amplitude event has tracking + property validation test cases**
- [ ] **Security NFR tests are present** (injection, XSS, CSRF, authz bypass)
- [ ] **Reliability NFR tests are present** (dependency failure, flag toggle, retry, circuit breaker)
- [ ] **Performance NFR tests are present** (latency budget, N+1, memory)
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
