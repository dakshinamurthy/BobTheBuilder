# <Feature Name>

## Technical Specification

| Field | Value |
|:------|:------|
| **Document Author** | *<author>* |
| **Reviewers** | *<reviewers>* |
| **Stakeholders** | *<stakeholders>* |
| **Jira** | *<ticket>* |
| **Document Status** | *Work in Progress / Review / Ready* |
| **Feature Flag(s)** | *<flags or N/A>* |

---

## Introduction

*1-2 paragraphs describing the problem and what this design solves. Reference the feature spec.*

## Out-of-Scope

*Explicit exclusions to set expectations for reviewers.*

- *Item 1*

## Architecture Overview

*High-level architecture diagram showing how this feature fits into the existing system.*

```mermaid
graph TD
    A[Component] --> B[Component]
```

## Considered Solutions

### Option 1: <Name>

*Description of approach.*

| Pros | Cons |
|------|------|
| *Pro 1* | *Con 1* |

### Option 2: <Name>

*Description of approach.*

| Pros | Cons |
|------|------|
| *Pro 1* | *Con 1* |

## Chosen Solution

*Which option was selected and why. Reference the pros/cons above.*

## Implementation

### Data Model

*Schema changes, new collections/tables, field definitions with types.*

```
field_name: type        # description
```

### API Contracts

*New or modified endpoints with request/response schemas.*

**Endpoint: `METHOD /path`**

Request:
```json
{}
```

Response:
```json
{}
```

### Backend Changes

*Detailed description of backend code changes. Reference specific files/modules.*

### Frontend Changes

*Detailed description of frontend code changes. Reference specific components/hooks.*

### Sequence Diagram

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    participant Database
```

## Testing Strategy

*How each layer will be tested.*

| Layer | Type | Coverage |
|-------|------|----------|
| *Backend models* | *Unit (RSpec)* | *All validations and business logic* |
| *API endpoints* | *Integration* | *Happy path + error cases* |
| *Frontend components* | *Unit (Jest)* | *Rendering and interactions* |
| *End-to-end* | *Manual / E2E* | *Critical user flows* |

## Deployment Plan

*How to safely deploy this feature. Feature flags, migration steps, rollback plan.*

### Rollout Strategy

1. *Step 1*
2. *Step 2*

### Rollback Plan

*What to do if something goes wrong.*

## Stakeholders

| # | Stakeholder | Point-of-Contact | Action |
|---|-------------|-------------------|--------|
| 1 | *Team/Function* | *Contact* | *Action needed* |

## Non-Functional Requirements

### Security

*Auth changes, sensitive data handling, security review needs.*

### Performance

*Expected impact on latency, throughput. Benchmarks or targets.*

### Observability

*Monitoring, alerting, logging additions.*

### Accessibility

*WCAG compliance considerations for UI changes.*

### Portability

*Mobile/desktop considerations.*
