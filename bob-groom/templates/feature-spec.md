# <Feature Name>

> Follows `templates/doc-standard.md` in BoB: readable in 15–20 minutes, TL;DR first.

## TL;DR

- *The problem, in one line.*
- *Who it's for.*
- *MVP: the smallest version that solves it.*
- *Deferred: what waits.*
- *Open questions that block design.*

## Feature Specification

| Field | Value |
|:------|:------|
| **Author** | *<author>* |
| **Date** | *<date>* |
| **Status** | *Draft / Review / Approved* |
| **Work Type** | *New Feature / Enhancement / Bug Fix / Tech Debt / Engineering Refactoring* |
| **Issue** | *<GitHub issue or N/A>* |
| **Feature Flag(s)** | *<flags or N/A>* |
| **AI-Driven** | *Yes / No* |
| **AI Surface** | *chat-assistant / RAG / agent / classification / summarization / generation / embeddings / fine-tune / multi-modal / consumer-of-AI-output / N/A* |
| **Security Callouts** | *N total — N traditional, N AI/LLM. See §11.* |

---

## 1. Problem Statement

*What problem does this feature solve? Who is affected? Why does it matter now?*

### User journey (MVP)

```mermaid
flowchart LR
    A[User does X] --> B{Condition?}
    B -- yes --> C[Feature does Y]
    B -- no --> D[Error the user sees]
```

*Caption: the MVP journey, including the main error path.*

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

### 7b. Content Rules Impact

*Does this feature change how existing rules on records apply (required fields, metadata, expiry, categories)?*

| Rule | Current Behavior | Impact | Action Needed |
|------|-----------------|--------|--------------|
| *rule* | *How it works today* | *No change / Changed / New rule needed* | *None / Update / Add* |

*If no impact: "No content rules are affected by this feature."*

### 7c. Authorization / Permission Impact

*Does this feature add new operations or change who can do what?*

| Operation | Current Authorization | Proposed Change | Roles Affected |
|-----------|----------------------|-----------------|----------------|
| *operation* | *Current role requirements* | *No change / Changed* | *Which roles* |

**Restricted-role considerations:**
- Do limited roles (e.g. contributors) need this feature? *Yes / No*
- If yes, only for their own records? *Yes / No / N/A*
- Does a role-related flag or setting gate any part of it? *Yes / No / N/A*

*If no impact: "No authorization changes. Existing role permissions apply as-is."*

### 7d. Approval Workflow Impact

- Does this feature introduce content that goes through approval? *Yes / No*
- Does it change what triggers the approval workflow? *Yes / No*
- Does it affect records pending approval? *Yes / No*

*Detail any impacts.*

### 7e. API Contract Impact

| Endpoint | Change Type | Backward Compatible? | Consumers Affected |
|----------|------------|:--------------------:|-------------------|
| *endpoint* | *New / Modified / Removed* | Yes / No | *List of consumers* |

*If no API changes: "No existing API contracts are affected."*

### 7f. Shared / Synced Copies Impact

- Do new or changed properties propagate to shared or synced copies? *Yes / No / N/A*
- Does this feature work on a shared copy? *Yes / No / N/A*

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

## 10. AI-Driven Feature Profile

### Verdict: *Yes / No*

*If No: "No LLM, agent, retrieval, or AI-generated content surface in this feature." Skip the rest of §10.*

### AI Surface Profile

| Field | Value |
|-------|-------|
| **AI Surface Kind** | *chat-assistant / RAG / agent / classification / summarization / generation / embeddings / fine-tune / multi-modal / consumer-of-AI-output* |
| **Provider** | *openai / anthropic / google / azure / bedrock / vertex / internal-gateway / unknown* |
| **Model (planned)** | *e.g., gpt-4o-mini, claude-3-5-sonnet, text-embedding-3-large; or `TBD — design phase`* |
| **Mode** | *streaming / single-shot / batch* |
| **Token / cost class** | *e.g., ~2K in / ~500 out per call* |
| **Untrusted-content sources** | *RAG docs / file uploads / web fetch / tool output / prior conversation / none* |
| **Tool calling** | *Yes / No — list tools if Yes* |
| **Destructive actions allowed** | *Yes / No — must be human-gated; list actions* |
| **Data classification in prompts** | *public / internal / confidential / restricted* |

### Prompt Artifact

- File: `<artifact_dir>/<feature-slug>/prompt.md`
- Status: *Draft (groom) — refined in Phase 2 (design) and hardened in Phase 2b (security review).*

## 11. Security Challenge & Callouts

> **Non-blocking.** This section surfaces concerns early. The formal verdict (Approve / Request Changes / Block) belongs to Phase 2b (Security Review).

### 11a. Traditional Security Categories

| Category | Status | Notes |
|----------|--------|-------|
| Sensitive data (PII / PHI / PCI / secrets) | *N/A / No Concern / Callout* | *one line* |
| New attack surface | *N/A / No Concern / Callout* | |
| AuthN / AuthZ | *N/A / No Concern / Callout* | |
| External dependencies | *N/A / No Concern / Callout* | |
| Compliance / regulated data | *N/A / No Concern / Callout* | |
| Operational / abuse | *N/A / No Concern / Callout* | |

### 11b. AI / LLM Categories *(only if §10 verdict = Yes)*

| Category | Status | Notes |
|----------|--------|-------|
| LLM01a — Direct prompt injection | *N/A / No Concern / Callout* | |
| LLM01b — Indirect prompt injection | *N/A / No Concern / Callout* | |
| LLM02 — Insecure output handling | *N/A / No Concern / Callout* | |
| LLM06 — Sensitive data in prompts | *N/A / No Concern / Callout* | |
| LLM08 — Excessive agency | *N/A / No Concern / Callout* | |
| LLM07 — Insecure tool / plugin design | *N/A / No Concern / Callout* | |
| LLM04 — Token / cost amplification | *N/A / No Concern / Callout* | |
| LLM05 — Supply chain / slopsquatting | *N/A / No Concern / Callout* | |
| LLM09 — Hallucination / overreliance | *N/A / No Concern / Callout* | |
| LLM10 — Model / prompt theft | *N/A / No Concern / Callout* | |

### 11c. Callouts Table

*If there are zero callouts: "No security callouts surfaced during grooming. Phase 2b Security Review still runs."*

| # | Category | Severity Hint | Concern | Why | Suggested Direction | For Phase 2b |
|---|----------|---------------|---------|-----|---------------------|:------------:|
| SC-001 | *e.g., LLM01b — Indirect Injection* | *Info / Low / Med / High* | *one-line concern* | *one-line rationale* | *suggested mitigation direction* | *Yes / No (Info only)* |

## 12. Open Questions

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
| AI-Driven Profile | /10 | *Score `10` if §10 verdict is set (Yes-with-profile or explicit No). `0` if missing.* |
| Security Callouts | /10 | *Score `10` if §11 categories are all triaged and callouts have IDs / categories / severity hints / "For Phase 2b" flags. Quality of triage, NOT presence of zero callouts.* |
| **Overall** | **/110** | |
