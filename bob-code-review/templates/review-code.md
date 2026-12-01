# Code Review: <Feature Name>

## TL;DR

- *Verdict and the one finding that matters most.*
- *Counts by severity.*
- *What must change before the next phase.*

## Verdict: Approve | Request Changes | Block

## Summary
<2-3 sentence summary of overall quality and key findings>

## Findings

| # | Severity | Category | File | Line | Finding | Suggestion |
|---|----------|----------|------|------|---------|------------|
| 1 | Critical/Major/Minor/Nit | Category | file.rb | 42 | Description | Fix suggestion |

### Severity Definitions
- **Critical**: Must fix before merging. Security issue, data loss risk, or broken functionality.
- **Major**: Should fix. Significant quality concern, missing test coverage, or performance risk.
- **Minor**: Nice to fix. Style issue, minor improvement, or documentation gap.
- **Nit**: Optional. Cosmetic or preference-based suggestion.

## Coverage Assessment

### Requirements Coverage
| Requirement | Covered by Tests | Covered by Code | Gap |
|-------------|:----------------:|:---------------:|-----|
| R-001 | Yes/No | Yes/No | Description if gap |

### Test Plan Coverage
| Test Case | Has Test | Test Passes | Notes |
|-----------|:--------:|:-----------:|-------|
| TC-001 | Yes/No | Yes/No/N/A | Notes |

## Verdict Rationale
<Explanation of why Approve / Request Changes / Block was chosen>

## Hand-off to PR Plan


This section is a **non-binding hint** to Phase 8a (PR Plan). The PR planner reads `tasks.md` and the per-repo diff to do its own deterministic split; the suggestions below are read as recommendations the planner SHOULD honor if they don't conflict with the byte-size budget. If the planner rejects a suggestion, it records the rejection in the `pr-plan.md` warnings section.

### Suggested PR Groupings

| Suggested PR | Rationale | Files (representative) | Related Tasks | Notes for Reviewer |
|--------------|-----------|------------------------|---------------|--------------------|
| Group A: <one-line title> | <why these files belong together — shared abstraction, single concern, etc.> | `path/to/file_a.rb`, `path/to/file_b.rb` | T-001, T-003 | <e.g., "Land before Group B — defines symbols consumed by Group B."> |
| Group B: <one-line title> | <…> | `path/to/file_c.ts` | T-004 | <…> |

### Cross-PR Concerns

- **Migrations & data backfills**: <one-line note on which files must land first/last, e.g., "DB migrations in Group A must merge before any code in Group B reads the new column.">
- **API contracts**: <one-line note on cross-stack contracts and which PR owns the canonical schema, e.g., "Group A owns the OpenAPI delta; Group C's TS types are generated from it.">
- **Feature-flag staging**: <one-line note on which PR introduces the flag and which PR(s) gate behavior behind it.>

### Files Out of Scope for PRs

> List any changed files that should NOT be included in any PR — typically generated artifacts, lockfile-only changes that need rebuilding from source, or accidental diffs the reviewer caught and the author should remove before delivery.

- `path/to/file` — <reason>
