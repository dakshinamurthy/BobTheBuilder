# <Feature Name> - Test Plan

## Overview

| Field | Value |
|:------|:------|
| **Feature** | *<feature name>* |
| **Date** | *<date>* |
| **Test Frameworks** | *<from config: e.g., RSpec (backend), Jest (frontend)>* |
| **Total Test Cases** | *<count>* |
| **Item/Spot Involvement** | *Creates new items / Modifies existing items / Reads items / None* |

---

## Test Summary

| Priority | Unit | Integration | E2E | Manual | Total |
|----------|------|-------------|-----|--------|-------|
| P0 - Smoke | 0 | 0 | 0 | 0 | 0 |
| P1 - Regression | 0 | 0 | 0 | 0 | 0 |
| P2 - Edge Case | 0 | 0 | 0 | 0 | 0 |
| **Total** | **0** | **0** | **0** | **0** | **0** |

### Automation Summary

| Automation Level | Count | % of Total | Framework / Tool |
|-----------------|-------|-----------|-----------------|
| Automated — Playwright | 0 | 0% | Playwright |
| Automated — API | 0 | 0% | RSpec / supertest |
| Automated — Unit | 0 | 0% | RSpec / Jest + RTL |
| Automated — Performance | 0 | 0% | k6 / Artillery |
| Automated — Accessibility | 0 | 0% | axe-core |
| Semi-automated | 0 | 0% | Mixed |
| Manual — Visual/UX | 0 | 0% | Human tester |
| Manual — Exploratory | 0 | 0% | Human tester |
| Manual — Cross-browser | 0 | 0% | BrowserStack |
| Manual — External dependency | 0 | 0% | Human + staging |
| **Total** | **0** | **100%** | |
| **Automation Rate** | | **0%** | *(Automated + Semi) / Total* |

---

## Spot & Item Policy Test Matrix

*This section applies when the feature creates, modifies, or reads items within spots.*

### Feature Classification

| Question | Answer |
|----------|--------|
| Does this feature create new items? | Yes / No |
| Does this feature modify existing items? | Yes / No |
| Does this feature delete or archive items? | Yes / No |
| Does this feature read/display items? | Yes / No |
| Which operations does the feature perform? | *create, update, delete, view, move, copy, share, archive, restore, respot* |

### Authorization by Role

| TC | Role | Operation | Item Ownership | Expected | Status |
|----|------|-----------|---------------|----------|--------|
| TC-P01 | Owner | *operation* | N/A | Allowed | |
| TC-P02 | Manager | *operation* | N/A | Allowed | |
| TC-P03 | Editor | *operation* | N/A | Allowed | |
| TC-P04 | Contributor | *operation* | Own item | Allowed | |
| TC-P05 | Contributor | *operation* | Other's item | Denied (403) | |
| TC-P06 | Viewer | *operation* | N/A | Denied (403) | |
| TC-P07 | Non-member | *operation* | N/A | Denied (403) | |
| TC-P08 | Domain super admin | *operation* | N/A | Allowed | |
| TC-P09 | Contributor (no content_and_links flag) | create gated type | N/A | Denied (403) | |

### Spot Policy Rule Validation

| TC | Rule | Enabled | Item State | Expected |
|----|------|---------|------------|----------|
| TC-SP01 | internal_description | Yes | Description present | Pass, no violations |
| TC-SP02 | internal_description | Yes | Description missing | Violation recorded |
| TC-SP03 | external_description | Yes | Ext description present | Pass |
| TC-SP04 | external_description | Yes | Ext description missing | Violation recorded |
| TC-SP05 | author | Yes | Author set | Pass |
| TC-SP06 | author | Yes | Author missing | Violation recorded |
| TC-SP07 | external_title | Yes | Ext title set | Pass |
| TC-SP08 | external_title | Yes | Ext title missing | Violation recorded |
| TC-SP09 | feedback_owner | Yes | Feedback owner set | Pass |
| TC-SP10 | feedback_owner | Yes | Feedback owner missing | Violation recorded |
| TC-SP11 | list_membership | Yes | In required list group | Pass |
| TC-SP12 | list_membership | Yes | Not in required group | Violation recorded |
| TC-SP13 | expiration | Yes | Expiration set | Pass |
| TC-SP14 | expiration | Yes | Expiration missing | Violation recorded |
| TC-SP15 | auto_author | Yes | Author blank | Auto-populated |
| TC-SP16 | auto_feedback_owner | Yes | Feedback owner blank | Auto-populated |
| TC-SP17 | internal_description_auto_generate | Yes | Description blank | Auto-generated |
| TC-SP18 | external_description_auto_generate | Yes | Ext description blank | Auto-generated |

### Rule Enforcement Behavior

| TC | Enforcement | Violations | Expected |
|----|-------------|-----------|----------|
| TC-RE01 | OFF | Present | Item created normally, violations stored in `spot_policy.violations` |
| TC-RE02 | ON | Present | Item created as `staged: true` (hidden) |
| TC-RE03 | ON | None | Item created normally |
| TC-RE04 | ON + Content approval also ON | N/A | 400 "Rule enforcement cannot be enabled when content approval is enabled" |

### Content Approval Workflow

| TC | Scenario | Expected |
|----|----------|----------|
| TC-CA01 | Item created in approval-enabled spot | `staged: true`, workflow started |
| TC-CA02 | Staged item updated | Staged copy updated, live item unchanged |
| TC-CA03 | No staged item exists, item updated | New staged copy created |
| TC-CA04 | Reviewer approves staged item | Item goes live |
| TC-CA05 | Reviewer declines staged item | Item remains staged |
| TC-CA06 | Author discards staged item | Staged item removed |

### Item State Matrix

| TC | Item State | Operation | Expected |
|----|-----------|-----------|----------|
| TC-IS01 | Normal (visible) | Update | Allowed |
| TC-IS02 | Archived | Update | 400 "Item is archived" |
| TC-IS03 | Archived | View | Allowed |
| TC-IS04 | Archived | Archive | N/A (already archived) |
| TC-IS05 | Deleted (soft) | Any operation | 404 |
| TC-IS06 | Cleaned (hard-deleted) | Any operation | 404 |
| TC-IS07 | Staged (pending approval) | Update | Staged copy updated |
| TC-IS08 | Staged | Bookmark | 400 "Cannot bookmark staged item(s)" |
| TC-IS09 | Processing (WAITING/PROCESSING) | View | Allowed (may show incomplete) |
| TC-IS10 | Processing | Update | Depends on processing stage |
| TC-IS11 | Content infected | View | Blocked/Warning |
| TC-IS12 | Content missing | View | Error state shown |
| TC-IS13 | Content protected | View | Limited access |

### Spot State Matrix

| TC | Spot State | Operation | Expected |
|----|-----------|-----------|----------|
| TC-SS01 | Active | Any | Normal behavior |
| TC-SS02 | Deleted | Any | 410 "This spot has been deleted" |
| TC-SS03 | Not found (invalid ID) | Any | 404 "This spot does not exist" |
| TC-SS04 | Mirroring consumer | Update item | Denied (403) |
| TC-SS05 | Mirroring consumer | Update including mirrored | Allowed |
| TC-SS06 | Public (anyone_can_view) | View by non-member | Allowed |
| TC-SS07 | Public | Edit by non-member | Denied (403) |
| TC-SS08 | Has viewer groups | View by user not in group | Denied (403) |

---

## Failure Test Cases

### Permission Failures

| TC | Scenario | Expected | Automation |
|----|----------|----------|------------|
| TC-F01 | User not authenticated | 401 Unauthorized | Automated — API |
| TC-F02 | User not a spot member | 403 Forbidden | Automated — API |
| TC-F03 | Viewer attempts write operation | 403 "Not authorized to perform {operation}" | Automated — API |
| TC-F04 | Contributor modifies another user's item | 403 (spot_contributor check) | Automated — API |
| TC-F05 | Required feature flag disabled | 403 AuthorizationError | Automated — API |
| TC-F06 | Missing domain-level right | 403 | Automated — API |
| TC-F07 | Item-level viewer group restriction | 403 | Automated — API |
| TC-F08 | Service not enabled for account | 403 "The {service} service is not enabled" | Automated — API |

### Not Found / Gone

| TC | Scenario | Expected | Automation |
|----|----------|----------|------------|
| TC-F10 | Item ID does not exist | 404 | Automated — API |
| TC-F11 | Item soft-deleted | 404 | Automated — API |
| TC-F12 | Item cleaned (hard-deleted) | 404 | Automated — API |
| TC-F13 | Spot ID does not exist | 404 | Automated — API |
| TC-F14 | Spot deleted | 410 "This spot has been deleted" | Automated — API |
| TC-F15 | Referenced related entity missing | 404 | Automated — API |
| TC-F16 | Content version not found | 404 "Version not found" | Automated — API |

### Validation Failures

| TC | Scenario | Expected | Automation |
|----|----------|----------|------------|
| TC-F20 | Missing required field | 400 with field error | Automated — API |
| TC-F21 | Invalid field type | 400 | Automated — API |
| TC-F22 | Invalid content type | 400 "Invalid content type: {type}" | Automated — API |
| TC-F23 | Invalid item kind for operation | 400 "Unsupported item kind" | Automated — API |
| TC-F24 | Add item to folder/query | 400 "Cannot add item to a folder" | Automated — API |
| TC-F25 | Bookmark archived item | 400 "Cannot bookmark archived item(s)" | Automated — API |
| TC-F26 | Bookmark staged item | 400 "Cannot bookmark staged item(s)" | Automated — API |
| TC-F27 | List not in spot | 400 "List does not belong in Spot" | Automated — API |
| TC-F28 | Expiration interval out of range | 400 "must be between 0 and 99" | Automated — API |

### Conflict / State Errors

| TC | Scenario | Expected | Automation |
|----|----------|----------|------------|
| TC-F30 | Content processing not complete | 409 | Automated — API |
| TC-F31 | Concurrent modification (if applicable) | Conflict handled gracefully | Semi-automated |

### External Service Failures

| TC | Scenario | Expected | Automation |
|----|----------|----------|------------|
| TC-F40 | S3/blob storage access error | Graceful error, logged | Manual — External dependency |
| TC-F41 | S3 object not found | 404 or fallback | Automated — Unit (mock S3 client) |
| TC-F42 | LLM/AI service failure | Error message returned, no crash | Automated — Unit (mock LLM) |
| TC-F43 | LLM returns invalid response format | Handled gracefully | Automated — Unit (mock response) |
| TC-F44 | Network timeout to external service | Timeout handling | Automated — Unit (mock timeout) |
| TC-F45 | External API error (YouTube, etc.) | Logged, user-facing message | Automated — Unit (mock API) |

### Feature Flag Variations

| TC | Flag | State | Expected | Automation |
|----|------|-------|----------|------------|
| TC-F50 | *<primary flag>* | Enabled | Feature works normally | Automated — Playwright |
| TC-F51 | *<primary flag>* | Disabled | 403 or feature hidden | Automated — Playwright |
| TC-F52 | spot_contributor | Enabled | Contributor role checks apply | Automated — API |
| TC-F53 | spot_contributor | Disabled | Spot-level checks only | Automated — API |

### Rate Limiting

| TC | Scenario | Expected | Automation |
|----|----------|----------|------------|
| TC-F60 | Under rate limit | Normal response | Automated — Performance |
| TC-F61 | Exceeds rate limit | 429 RateLimitExceeded | Automated — Performance |

### Data Integrity Edge Cases

| TC | Scenario | Expected | Automation |
|----|----------|----------|------------|
| TC-F70 | Empty string for required field | 400 validation error | Automated — API |
| TC-F71 | Null value for required field | 400 validation error | Automated — API |
| TC-F72 | Maximum length text input | Accepted or truncated | Automated — API |
| TC-F73 | Unicode / emoji in text fields | Handled correctly | Automated — API |
| TC-F74 | HTML / script tags in text fields | Sanitized, no XSS | Automated — API |
| TC-F75 | Duplicate submission (idempotency) | No duplicate created | Automated — API |
| TC-F76 | Very large payload | 400 or 413 | Automated — API |
| TC-F77 | Empty array where items expected | 400 or empty result | Automated — API |

---

## E2E Test Cases — Zephyr Format

*This section is generated when `e2e.zephyr.enabled: true` in config. Each E2E test case is structured for Zephyr test management and Playwright automation.*

### ZTC-001: <Test Case Title>

| Field | Value |
|:------|:------|
| **Zephyr ID** | *ZTC-001* |
| **Jira Key** | *<assigned after creation, e.g., QA-1234>* |
| **Priority** | *P0 / P1 / P2* |
| **Component** | *<feature area>* |
| **Labels** | *automated, e2e, <feature-specific>* |
| **Preconditions** | *<specific setup state for Playwright beforeEach>* |
| **Linked Requirement** | *R-001* |
| **Linked User Flow** | *UF-001* |
| **Linked TC** | *TC-001* |
| **Automation Target** | *Playwright* |
| **Automation File** | *e2e/tests/<feature>/<test-name>.spec.ts* |

**Objective:** *<What this test proves in one sentence>*

**Test Steps:**

| # | Action | Test Data | Expected Result |
|---|--------|-----------|-----------------|
| 1 | Navigate to *<URL/page>* | `<base_url>/<path>` | Page loads, *<element>* is visible |
| 2 | Click *<element>* | `[data-testid="..."]` or `role=button, name="..."` | *<result: modal opens, navigation occurs, etc.>* |
| 3 | Fill *<field>* with value | `"test value"` | Field shows entered value |
| 4 | Click *<submit/action button>* | `role=button, name="..."` | *<success state: toast, redirect, element appears>* |

**Postconditions:** *<verifiable end state>*

---

## Test Cases

*Standard feature-specific test cases (unit, integration, manual) follow.*

### TC-001: <Test Case Name>

| Field | Value |
|:------|:------|
| **Priority** | *P0 / P1 / P2* |
| **Type** | *Unit / Integration / E2E / Manual* |
| **Layer** | *Backend / Frontend / Full-stack* |
| **Automation** | *Automated — Playwright / Automated — API / Automated — Unit / Automated — Performance / Automated — Accessibility / Semi-automated / Manual — Visual/UX / Manual — Exploratory / Manual — Cross-browser / Manual — External dependency* |
| **Automation Rationale** | *Why this level was chosen (one sentence)* |
| **Requirement** | *R-001* |
| **User Flow** | *UF-001* |

**Given** *precondition*
**When** *action*
**Then** *expected outcome*

**Test Data:**
- *Input: description*
- *Expected: description*

---

## Traceability Matrix

### Requirement Coverage

| Requirement | Test Cases | Coverage |
|-------------|-----------|----------|
| R-001 | TC-001, TC-002 | Full |
| R-002 | TC-003 | Partial - *gap description* |

### User Flow Coverage

| User Flow | Test Cases | Coverage |
|-----------|-----------|----------|
| UF-001 | TC-001, TC-002, TC-003 | Full |
| UF-002 | TC-004 | Partial |

### Policy Rule Coverage

| Policy Rule | Pass Test | Violation Test | Enforcement Test | Coverage |
|-------------|-----------|---------------|-----------------|----------|
| internal_description | TC-SP01 | TC-SP02 | TC-RE01, TC-RE02 | Full |
| author | TC-SP05 | TC-SP06 | TC-RE01, TC-RE02 | Full |

### Failure Category Coverage

| Category | Test Cases | Count |
|----------|-----------|-------|
| Permission (403) | TC-F01 through TC-F08 | 8 |
| Not Found (404/410) | TC-F10 through TC-F16 | 7 |
| Validation (400) | TC-F20 through TC-F28 | 9 |
| Conflict (409) | TC-F30, TC-F31 | 2 |
| External Services | TC-F40 through TC-F45 | 6 |
| Feature Flags | TC-F50 through TC-F53 | 4 |
| Rate Limiting | TC-F60, TC-F61 | 2 |
| Data Integrity | TC-F70 through TC-F77 | 8 |
| **Total Failure Tests** | | **46** |

## Automation Strategy

### Automation ROI Assessment

*For each Manual category with more than 0 test cases, assess whether automation investment is worthwhile.*

| Manual Category | Count | Automation Feasible? | Recommended Tool | ROI Assessment |
|----------------|-------|---------------------|-----------------|----------------|
| Visual/UX | 0 | *Yes — visual regression / No* | *Percy, Chromatic, Playwright screenshots* | *High if area changes frequently; Low for one-time features* |
| Exploratory | 0 | *Partially — after patterns emerge* | *Convert to Playwright after stabilization* | *Low initially; revisit after 2 sprints* |
| Cross-browser | 0 | *Yes — expand Playwright matrix* | *Playwright chromium/firefox/webkit + BrowserStack* | *High if cross-browser bugs reported* |
| External dependency | 0 | *Yes — contract tests / recorded cassettes* | *Pact, VCR (Ruby), Polly.js* | *High if integration is critical path* |

### Automation Priority Roadmap

*Recommended order of automation investment:*

| Priority | What to Automate | When | Why |
|----------|-----------------|------|-----|
| 1 | P0 Playwright E2E | Immediately (implement phase) | Highest user-facing risk, catches regressions in critical flows |
| 2 | P0 API tests | Immediately (implement phase) | Fast feedback, high confidence, no browser overhead |
| 3 | P1 Unit tests | During sprint | Prevent logic regressions, fast CI feedback |
| 4 | Accessibility scans | During sprint | Low effort with axe-core, high compliance value |
| 5 | P2 Performance tests | After feature stabilizes | Meaningful only with realistic data and load |
| 6 | Visual regression | After design approval | Requires stable UI as baseline |
| 7 | Contract tests | When external deps change | Replace manual external dependency tests |

---

## Zephyr Test Case Registry

*Populated when `e2e.zephyr.enabled: true`. Maps local ZTC IDs to Jira issue keys after Phase 9 (Jira Sync).*
*EPIC: `<pending — set during Jira Sync>`*

| ZTC ID | Jira Key | Title | Priority | Automation | User Flow | Automation Status | Playwright File |
|--------|----------|-------|----------|-----------|-----------|-------------------|-----------------|
| ZTC-001 | *pending* | *<title>* | P0 | Automated — Playwright | UF-001 | Pending | `e2e/tests/<feature>/<name>.spec.ts` |

---

## Coverage Gaps

*Test cases that should exist but are not yet defined, or requirements/flows without test coverage.*

| Gap | Reason | Recommendation |
|-----|--------|----------------|
| *Description* | *Why it's missing* | *What to do* |
