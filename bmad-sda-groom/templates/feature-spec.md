# <Feature Name>

## Feature Specification

| Field | Value |
|:------|:------|
| **Author** | *<author>* |
| **Date** | *<date>* |
| **Status** | *Draft / Review / Approved* |
| **Jira** | *<ticket or N/A>* |
| **Feature Flag(s)** | *<flags or N/A>* |

---

## 1. Problem Statement

*What problem does this feature solve? Who is affected? Why does it matter now?*

## 2. Business Justification

### Verdict: *Strong / Adequate / Weak*

| Criterion | Evidence | Score |
|-----------|----------|-------|
| **Problem validity** | *Specific user scenario where someone is blocked or frustrated* | /5 |
| **Why now** | *Business trigger: customer commitment, competitive gap, compliance, etc.* | /5 |
| **Impact breadth** | *Number of affected users/customers, frequency of the problem* | /5 |
| **Alternatives considered** | *Workarounds, config changes, or existing features evaluated* | /5 |
| **Measurable outcome** | *Specific metric, target value, and timeframe* | /5 |
| **Total** | | **/25** |

**Scoring guide:** Strong >= 20, Adequate = 13-19, Weak <= 12

*If Weak: this spec should not proceed to technical design until the justification is strengthened. Recommendation: [specific guidance on what to clarify]*

## 3. Target Users / Personas

| Persona | Role | Need | Frequency |
|---------|------|------|-----------|
| *Persona 1* | *Role* | *What they need* | *Daily/Weekly/etc* |

## 4. Requirements

### P0 - Must Have

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| R-001 | *Requirement* | *Given/When/Then* |

### P1 - Should Have

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| R-100 | *Requirement* | *Given/When/Then* |

### P2 - Nice to Have

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| R-200 | *Requirement* | *Given/When/Then* |

## 5. Scope

### In-Scope

- *Item 1*

### Out-of-Scope

- *Item 1*

## 6. Success Metrics

| Metric | Target | Timeframe | How Measured |
|--------|--------|-----------|--------------|
| *Metric* | *Target value* | *e.g., 30 days post-launch* | *Measurement method* |

## 7. Impact Analysis

### 7a. Existing Behavior Changes

*Does this feature change how anything currently works? List every behavioral change, even minor ones.*

| # | Existing Behavior | Proposed Change | Intentional? | Migration Plan |
|---|-------------------|-----------------|:------------:|----------------|
| 1 | *How it works today (with file path)* | *How it will work after* | Yes / No | *Plan for existing users/data, or N/A* |

*If no changes: "This feature is purely additive and does not modify existing behavior."*

### 7b. Spot Policy Impact

*Does this feature affect how spot policies apply to items?*

| Policy Rule | Current Behavior | Impact | Action Needed |
|-------------|-----------------|--------|--------------|
| internal_description | *How it works today* | *No change / Changed / New rule needed* | *None / Update rule / Add rule* |
| external_description | | | |
| author | | | |
| external_title | | | |
| feedback_owner | | | |
| list_membership | | | |
| expiration | | | |
| Rule enforcement | | | |

*If no impact: "No spot policy rules are affected by this feature."*

### 7c. Authorization / Permission Impact

*Does this feature add new operations or change who can do what?*

| Operation | Current Authorization | Proposed Change | Roles Affected |
|-----------|----------------------|-----------------|----------------|
| *operation* | *Current role requirements* | *No change / Changed* | *Which roles* |

**Contributor role considerations:**
- Does the contributor need access to this feature? *Yes / No*
- If yes, is it limited to own items? *Yes / No / N/A*
- Does `spot_contributor_content_and_links` gate any part of this? *Yes / No / N/A*

*If no impact: "No authorization changes. Existing role permissions apply as-is."*

### 7d. Content Approval Impact

- Does this feature introduce content that goes through approval? *Yes / No*
- Does it change what triggers the approval workflow? *Yes / No*
- Does it affect staged item behavior? *Yes / No*

*Detail any impacts.*

### 7e. API Contract Impact

| Endpoint | Change Type | Backward Compatible? | Consumers Affected |
|----------|------------|:--------------------:|-------------------|
| *endpoint* | *New / Modified / Removed* | Yes / No | *List of consumers* |

*If no API changes: "No existing API contracts are affected."*

### 7f. Mirroring Impact

- Do new/changed properties propagate through mirroring? *Yes / No / N/A*
- Does this feature work in mirroring consumer spots? *Yes / No / N/A*

### 7g. Feature Flag Interactions

| This Feature's Flag | Interacts With | Behavior When Other Flag Is Off |
|---------------------|---------------|-------------------------------|
| *flag_name* | *other_flag* | *What happens* |

*If no interactions: "This feature's flag is independent of existing flags."*

## 8. Dependencies

| Dependency | Type | Owner | Risk |
|------------|------|-------|------|
| *Dependency* | *Technical/Team/External* | *Owner* | *Low/Medium/High* |

## 9. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| *Risk* | *Low/Med/High* | *Low/Med/High* | *Strategy* |

## 10. Open Questions

### Blocking (must resolve before technical design)

- [ ] *Question about unintentional behavioral change*
- [ ] *Question about unclear business justification*

### Non-blocking (can resolve during implementation)

- [ ] *Question 1*

---

## Completeness Scorecard

| Category | Score | Assessment |
|----------|-------|------------|
| Problem & Context | /10 | |
| Business Justification | /10 | |
| Users & Personas | /10 | |
| Requirements Clarity | /10 | |
| Scope Definition | /10 | |
| Success Criteria | /10 | |
| Impact Analysis | /10 | |
| Dependencies | /10 | |
| Risks | /10 | |
| **Overall** | **/90** | |
