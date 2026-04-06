# <Feature Name> - Task Breakdown

## Summary

| Metric | Value |
|--------|-------|
| **Total Tasks** | *<count>* |
| **Implementation Phases** | *<count>* |
| **Estimated Total Complexity** | *S: X, M: Y, L: Z* |
| **Parallelizable Streams** | *<count>* |

---

## Dependency Graph

```mermaid
graph LR
    T001[T-001] --> T003[T-003]
    T002[T-002] --> T003
    T003 --> T004[T-004]
```

---

## Implementation Phases

### Phase 1: Foundation

*Data model, core abstractions, and configuration.*

| ID | Title | Complexity | Dependencies | Stream |
|----|-------|-----------|-------------|--------|
| T-001 | *Task title* | S/M/L | None | A |

### Phase 2: Backend

*API endpoints, services, and business logic.*

| ID | Title | Complexity | Dependencies | Stream |
|----|-------|-----------|-------------|--------|
| T-010 | *Task title* | S/M/L | T-001 | A |

### Phase 3: Frontend

*UI components, hooks, and integration.*

| ID | Title | Complexity | Dependencies | Stream |
|----|-------|-----------|-------------|--------|
| T-020 | *Task title* | S/M/L | T-010 | B |

### Phase 4: Integration & Polish

*End-to-end wiring, feature flags, monitoring.*

| ID | Title | Complexity | Dependencies | Stream |
|----|-------|-----------|-------------|--------|
| T-030 | *Task title* | S/M/L | T-020, T-010 | A |

---

## Task Details

### T-001: <Task Title>

| Field | Value |
|:------|:------|
| **Phase** | *1 - Foundation* |
| **Complexity** | *S / M / L* |
| **Stream** | *A* |
| **Dependencies** | *None / T-XXX* |
| **Test Cases** | *TC-001, TC-002* |
| **Requirements** | *R-001* |

**Description:**
*What needs to be done, specifically.*

**Acceptance Criteria:**
- [ ] *Criterion 1*
- [ ] *Criterion 2*

**Files to Modify/Create:**
- `path/to/file.rb` - *what change*
- `path/to/component.tsx` - *what change*

---

## Parallel Work Streams

| Stream | Tasks | Can Start After |
|--------|-------|----------------|
| A (Backend) | T-001, T-010, T-011 | Immediately |
| B (Frontend) | T-020, T-021 | T-001 complete |
| C (Testing) | T-030, T-031 | T-010, T-020 complete |
