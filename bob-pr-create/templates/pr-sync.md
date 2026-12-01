# Pull Request Sync Registry — <Feature Name>

> Feature: *<feature-slug>*
> Feature branch: *<source_control.branch>*
> Target branch: *<pr_config.target_branch>*
> Plan: [pr-plan.md](pr-plan.md)
> Jira EPIC: *<jira.epic_key>*
> Generated at: *<ISO timestamp>*

## Summary

| Metric | Value |
|:-------|:------|
| **Total PRs in plan** | *<count>* |
| **Opened** | *<count>* (`open` or `draft`) |
| **Skipped (user `[S]`)** | *<count>* |
| **Failed** | *<count>* (`blocked_conflict` + `push_failed` + `create_failed`) |
| **Total files delivered** | *<count>* |
| **Total LOC delivered** | *<count>* |

## Recommended Landing Order

*The order below is the topological sort from `depends_on`. PRs at the same depth can land in parallel. Reviewers and merge-train automation MUST honor cross-PR dependencies — PR-NN cannot land until every PR in its Depends-On list is merged.*

| Depth | PRs (can land in parallel) |
|:-----:|---------------------------|
| 1 | *PR-01* |
| 2 | *PR-02, PR-03* |
| 3 | *PR-04* |

## PR Registry

| PR ID | Jira Keys | URL | State | Sub-branch | Files | LOC | Repo | Created At |
|-------|-----------|-----|-------|------------|-------|-----|------|------------|
| PR-01 | *PROJ-456, PROJ-457* | *<url>* | *open* | *`feature/PROJ-1234-.../pr-01`* | *6* | *312* | *`/abs/path/repo-a`* | *<iso>* |

## Failures & Follow-ups

*One subsection per slice with non-success state. Empty section if every slice is `open` / `draft` / `merged` / `skipped`.*

### PR-NN — `<state>`

- **Repo:** *`/abs/path/repo`*
- **Sub-branch:** *`feature/PROJ-1234-.../pr-NN`*
- **Underlying error:**

  ```
  <verbatim error from git or MCP>
  ```

- **Recommended remediation:**
  - *`blocked_conflict`* — Resolve conflicts on the feature branch against `origin/<target>`, then re-run Phase 9a. Phase 9a is idempotent and will only retry blocked slices.
  - *`push_failed`* — Check branch protection rules and your push permissions. Re-run Phase 9a after fixing.
  - *`create_failed`* — Inspect the MCP error. Most common causes: expired auth (run `mcp_auth` on the configured `pr.mcp_server`), missing labels/templates referenced in the PR body, or repo-specific PR rules. Re-run Phase 9a.

## Traceability

| Jira Issue | Implementing PRs |
|------------|------------------|
| *PROJ-456* | *PR-01, PR-02* |
| *PROJ-457* | *PR-01* |
