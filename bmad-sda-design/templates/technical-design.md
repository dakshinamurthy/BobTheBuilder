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

## Source Control

*Branch and repository plan for this feature. Populated by the orchestrator (see `bmad-sda-orchestrate/SKILL.md` → "Source Control — Branch Determination & Creation"). All downstream phases (TDD, Implement, Code Review, Jira Sync) MUST commit to the **Feature Branch** below in each of the listed **Repositories**.*

| Field | Value |
|:------|:------|
| **Feature Branch** | *`feature/<EPIC-KEY>-<feature-slug>`  or  `feature/<feature-slug>` if no EPIC* |
| **Base Branch** | *`main` (or as configured in `conventions.base_branch`)* |
| **Naming Source** | *`jira.epic_key` from `.sdlc/config.yaml` + feature slug* |
| **Created At (Phase 7 pre-flight)** | `pending — set by orchestrator` |

### Repositories Touched

*One row per git repository the implementation will modify. The orchestrator auto-discovers these by walking every normalized stack's `source_dirs` / `test_dir` and `e2e.test_dir`, then merges any explicit `conventions.repos` entries. The branch will be created in each repo listed here before Phase 6 (TDD).*

| # | Repository Root | Reason in scope | Pre-Implement Action |
|---|-----------------|-----------------|----------------|
| 1 | *`/path/to/repo`* | *e.g., backend source + tests* | `pending` *(orchestrator replaces with `created` \| `checked_out` \| `renamed` \| `skipped`)* |

### Stacks in Scope

*One row per configured stack that this feature touches. Names MUST match the `name:` field of each entry under `progress.yaml.stacks.backends[]` / `stacks.frontends[]` exactly — they are the keys that Phase 4 (Test Plan), Phase 6 (TDD), Phase 7 (Implement), and the Code Review phases use to scope their work. Filled in by the design subagent per `bmad-sda-design/SKILL.md` Step 4f.*

| Stack Name | Role | Language / Framework | Justification |
|------------|------|----------------------|---------------|
| *e.g., `api`* | *backend* | *ruby / rails* | *links to Implementation §Backend Changes — adds the `/recommendations` endpoint* |
| *e.g., `web`* | *frontend* | *typescript / react* | *links to Implementation §Frontend Changes — new `<RecommendationPanel />` component* |

> **Out of scope:** *list every configured stack NOT in the table above, separated by commas, with a one-line reason (e.g., "jobs — no async work; mobile — no mobile surface in this feature").*

> **Validation rules applied by the orchestrator:**
> - Branch name is lowercased and any character outside `[a-z0-9._/-]` is replaced with `-`.
> - The name MUST satisfy `git check-ref-format --branch <name>`.
> - If the branch already exists in any listed repo, or the working tree is dirty, the orchestrator prompts per-repo: `[C]heckout existing / [R]ename / [S]kip / [A]bort`.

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
