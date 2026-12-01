# Security Review — <Feature Name>

## TL;DR

- *Verdict and the one finding that matters most.*
- *Counts by severity.*
- *What must change before the next phase.*

## Verdict: Approve | Request Changes | Block

## Executive Summary
<2–4 sentences: scope, AI surface, top risks, headline mitigations>

## Attack Surface
| Surface | Entry Point | Reachable By | Affects |
|---------|-------------|-------------|---------|
| ... | ... | ... | ... |

## Asset & Trust-Boundary Inventory

```mermaid
flowchart LR
    subgraph Untrusted
        U[User input / external content]
    end
    subgraph Service
        API[Endpoint] --> SVC[Service]
    end
    U --> API
```

*Caption: trust zones and every crossing; each crossing has a finding or a mitigation.*
| Asset | Classification | Crosses Boundary | Persisted | Logged | Used in Prompts / Training |
|-------|----------------|------------------|-----------|--------|-----------------------------|
| ... | ... | ... | ... | ... | ... |

## Findings
| # | Severity | Category | Reference (CWE / OWASP / LLM-Top-10) | Location (spec/design line) | Finding | Mitigation |
|---|----------|----------|--------------------------------------|------------------------------|---------|------------|
| 1 | Critical / High / Medium / Low / Info | AuthZ / Injection / LLM01 / ... | CWE-XXX or LLM01 | technical-design.md §3.2 | ... | ... |

## Groom Callout Resolution

*Every `SC-NNN` callout from `feature-spec.md` §11c MUST appear here. Status is one of: **Resolved** (linked to a finding), **Waived** (with rationale), or **Carried Forward** (to a later phase, with rationale).*

| Groom Callout | Category | Severity Hint (groom) | Resolution | Linked Finding | Rationale |
|---------------|----------|-----------------------|:----------:|:--------------:|-----------|
| SC-001 | LLM01b — Indirect Injection | High | Resolved | F-3 | Mitigation enforces `<UNTRUSTED_CONTENT>` wrapping in `llmGateway.invoke`. |

## AI / LLM Risk Assessment
<Summary of Step 5; mark each LLM01..LLM10 as N/A, Pass, Gap, or Risk with one-line rationale.>

## Mitigation Plan
<Numbered list of concrete actions tied to design locations; each action references the test that will verify it.>

## Hand-Off Notes
- **User Flows**: ...
- **Test Plan (TC-SEC-XXX)**: ...
- **TDD fixtures**: ...
- **Implementation constraints**: ...
- **Code Review additions**: ...
- **Prompt edits (`prompt.md`)** *(if `ai_driven`)*: concrete edits the design / implementation MUST apply (e.g., "tighten system-prompt refusal clause", "add `<UNTRUSTED_CONTENT>` wrapper around `{{retrieved_context}}`", "remove tool `execute_sql`; replace with `query_orders(filters)` schema-validated wrapper", "add per-tenant token cap of 50K/day in `llmGateway.invoke`").
- **Golden Dataset (`golden-data.{md,json}`)** *(if `ai_driven`)*: list of new / augmented `GD-NNN` cases produced by Step 6b — `<GD-NNN> | <category> | <originating finding ID> | <one-line description>`. Flag explicitly if the dataset was missing entirely.

## Verdict Rationale
<Why Approve / Request Changes / Block.>
