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
