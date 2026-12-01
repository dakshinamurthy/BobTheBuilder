# Prepare Zephyr Test Cases for Jira Sync

Part of `bob-test-plan`; steps named here without a file are in `../SKILL.md`.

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

## Zephyr test case format

Every E2E case in Step 4 takes this form when `e2e.zephyr.enabled: true`:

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
**Naming:** `ZTC-<NNN>`, from 001, each mapped to its `TC-<XXX>` ID for traceability.
