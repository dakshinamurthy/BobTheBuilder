# Pull Request Plan — <Feature Name>

> Follows `templates/doc-standard.md` in BoB: readable in 15–20 minutes, TL;DR first.

## TL;DR

- *Number of PRs and merge order.*
- *The riskiest PR and why.*
- *Anything that doesn't fit the size budget.*

> Feature: *<feature-slug>*
> Feature branch: *<source_control.branch>*
> Base / target branch: *<pr_config.target_branch>*
> Size budget per PR: *<= <pr_config.max_loc_per_pr> LOC AND <= <pr_config.max_files_per_pr> files*
> Generated at: *<ISO timestamp>*

## Summary

| Metric | Value |
|:-------|:------|
| **Total PRs** | *<count>* |
| **Total changed files** | *<count>* |
| **Total LOC delta** | *<count>* |
| **Repos covered** | *<count>* |
| **Tasks covered** | *<list>* |

### Per-Repo Breakdown

| Repository | PRs | Files | LOC |
|------------|-----|-------|-----|
| *`/abs/path/to/repo-a`* | *<count>* | *<count>* | *<count>* |

### Per-Task Breakdown

| Task | PRs | Files | LOC |
|--------|-----|-------|-----|
| *A* | *<count>* | *<count>* | *<count>* |

### Warnings

*One bullet per warning surfaced by the planner; empty section if there are no warnings. Categories: oversized-file (a single file exceeds the LOC cap and gets a one-file PR), unscoped-file (a file did not match any stack in `stacks_in_scope`), cycle-broken (a dependency cycle was detected and the planner removed an edge), reviewer-hint-rejected (the review-code.md hand-off suggested a grouping the planner did not honor).*

- *e.g., `oversized-file`: `api/db/migrate/2026_create_recommendations.rb` is 612 LOC — exceeds the 400 LOC cap. Emitted as a one-file PR (PR-04).*

---

## Merge Order

```mermaid
graph LR
    PR01[PR-01 title] --> PR02[PR-02 title]
    PR01 --> PR03[PR-03 title]
```

*Caption: an arrow means "merge after".*

## PR Slices

*The PRs below are listed in the order the planner produced them. The Depends-On column flags inter-PR ordering constraints; reviewers and the orchestrator's Ship Step 3 use this to determine a safe landing order. The order in this document is NOT the merge order.*

### PR-01: *<suggested title>*

| Field | Value |
|:------|:------|
| **Repository** | *`/abs/path/to/repo-a`* |
| **Target branch** | *`main`* |
| **Sub-branch** | *`feature/12-some-feature/pr-01`* |
| **Task** | *`T-001`* |
| **Stack** | *`api`* (single stack) |
| **Files** | *6* |
| **Estimated LOC** | *312* |
| **Related tasks** | *T-001, T-003* |
| **Related test cases** | *TC-001, TC-002, TC-003, TC-008* |
| **Depends on** | *(none)* |
| **Suggested title** | *`Add recommendations model + migration (T-001, T-003)`* |
| **Body template** | *`templates/pr-body.md`* |

**Files in this slice:**

- *`api/app/models/recommendation.rb`*
- *`api/db/migrate/2026_03_01_create_recommendations.rb`*
- *`api/spec/models/recommendation_spec.rb`*
- *…*

### PR-02: *<suggested title>*

| Field | Value |
|:------|:------|
| **Repository** | *`/abs/path/to/repo-a`* |
| **Target branch** | *`main`* |
| **Sub-branch** | *`feature/12-some-feature/pr-02`* |
| **Task** | *`T-001`* |
| **Stack** | *`api`* |
| **Files** | *4* |
| **Estimated LOC** | *198* |
| **Related tasks** | *T-002* |
| **Related test cases** | *TC-004, TC-005* |
| **Depends on** | *PR-01* |
| **Suggested title** | *`Wire /recommendations endpoint (T-002)`* |
| **Body template** | *`templates/pr-body.md`* |

**Files in this slice:**

- *`api/app/controllers/recommendations_controller.rb`*
- *…*

---

## Next Steps

1. **Review this plan.** Edit titles, re-assign files between PRs, or merge two slices manually if you disagree with the split. The orchestrator re-reads the file when it proceeds, so your edits are honored.
2. **Ship Step 2 (issues)** is optional; when it runs, each task issue references this plan ("Delivered in PR-XX of N") and each PR closes its task issues.
3. **Ship Step 3 (open PRs)** is the actual delivery step. It reads this plan, creates the sub-branches off `origin/<target_branch>`, pushes them, and opens one PR per slice via the configured GitHub MCP server.

> **Editing rules** if you modify this file before approval:
> - Keep PR IDs unique and sequential.
> - Keep sub-branch names unique within their repo.
> - If you re-order files between slices, update both `Files` and `Estimated LOC` so the budget assertions in Ship Step 3 still hold.
> - Do NOT delete PR slices — every file under `git diff --name-only origin/<target>...<feature-branch>` must appear in some slice.
