# <Feature Name> - User Flows

> Follows `templates/doc-standard.md` in BoB: readable in 15–20 minutes, TL;DR first.

## TL;DR

- *Primary flow in one line.*
- *Number of flows by type (primary / alternative / error / abuse).*
- *Flows that need a decision or are still open.*

## Flow Index

| ID | Flow Name | Type | Requirements |
|----|-----------|------|-------------|
| UF-001 | *Flow name* | *Primary / Alternative / Error / Edge Case* | *R-001, R-002* |

---

## UF-001: <Primary Flow Name>

**Type:** Primary
**Trigger:** *How the user initiates this flow*
**Preconditions:** *What must be true before the flow starts*
**Requirements:** R-001, R-002

### Steps

| # | Actor | Action | System Response | State Change |
|---|-------|--------|-----------------|-------------|
| 1 | User | *Action* | *Response* | *State before -> after* |
| 2 | System | *Action* | *Response* | *State before -> after* |

### Flow Diagram

```mermaid
flowchart TD
    Start([Start]) --> Step1[Step 1]
    Step1 --> Decision{Decision?}
    Decision -->|Yes| Step2[Step 2]
    Decision -->|No| Alt[Alternative]
    Step2 --> End([End])
```

### Decision Points

| # | Decision | Options | Criteria |
|---|----------|---------|----------|
| 1 | *Decision description* | *Option A / Option B* | *How to decide* |

### Exit Points

| Exit | Condition | Outcome |
|------|-----------|---------|
| Success | *Condition* | *What the user sees* |
| Cancel | *Condition* | *What happens on cancel* |
| Error | *Condition* | *Error handling* |

---

## Requirement Traceability

| Requirement | Flows | Coverage |
|-------------|-------|----------|
| R-001 | UF-001, UF-003 | Full |
| R-002 | UF-001 | Partial - *what's missing* |

## Uncovered Requirements

*Requirements that have no associated user flow -- these are gaps to resolve.*

- *R-XXX: reason it lacks a flow*
