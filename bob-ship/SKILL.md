---
name: bob-ship
description: Delivers a reviewed feature to GitHub - splits the change into small PRs, optionally publishes the tasks as GitHub issues, opens the PRs so each closes its issues, then merges each once CI is green on its head. User-invoked, because it pushes, opens PRs and merges.
disable-model-invocation: true
---

# Ship

Takes a feature whose code review is approved and delivers it to the target branch on GitHub, in four stages. A feature is shipped when its PRs are merged and the target branch is green, not when the PRs open. Stages can run later from `progress.yaml`; nothing is pushed, opened or merged without the user's go-ahead.

```mermaid
flowchart LR
    R[Review approved] --> P[1 Plan PRs] --> I[2 Publish issues, optional] --> O[3 Open PRs] --> M[4 Merge when green]
    P -. skip .-> O
```

*Caption: the delivery stages; issues are optional, opening PRs needs a PR plan, and each PR merges only when CI is green on its head.*

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

- `review-code.md` (verdict `Approve`, or `Request Changes` the user agreed to follow up after PRs open; `Block` stops this skill)
- `tasks.md` (with each task's **Files changed**), `test-plan.md`, `feature-spec.md` TL;DR
- From `progress.yaml`: `source_control.branch` and `source_control.repos`, `stacks_in_scope`
- `.sdlc/config.yaml`: the `pr:` block (defaults applied) and the optional `github:` block
- GitHub access through the MCP in `pr.mcp_server`, or the `gh` CLI

Each stage file lists exactly what it reads.

## Steps

### Step 1: Plan the PRs

Follow [references/plan-prs.md](references/plan-prs.md) to split the feature branch's diff into small PRs, grouped by repo and task, and write `pr-plan.md`. Read-only on the repos.

**Done when** `pr-plan.md` is written and approved by the user, with every changed file in exactly one PR.

### Step 2: Publish the tasks as GitHub issues (optional)

Ask whether to publish the tasks as issues now, later or not at all. If now, follow [references/issues.md](references/issues.md) and write `issue-sync.md`.

**Done when** the user declined (recorded as `skipped`), or every task has an issue and `progress.yaml.phases.ship.issues.tasks` maps each `T-NNN` to its number.

### Step 3: Open the PRs

Follow [references/open-prs.md](references/open-prs.md): pre-flight checks, then for each PR in dependency order, render and confirm it with the user, push its branch and open it (with `Closes #N` for its task issues when Step 2 ran). Write `pr-sync.md`.

**Done when** every planned PR is open, skipped by the user, or recorded as failed with its error and recovery, and `pr-sync.md` matches GitHub.

### Step 4: Merge when green

Follow [references/merge.md](references/merge.md): for each open PR in landing order, check that its head is the reviewed commit, wait for CI to be green on that head (one recorded re-run at most), merge on the user's word, then wait for the target branch to be green. Record each merge in `pr_sync.prs[]` and `pr-sync.md`.

**Done when** every PR is merged, skipped or sent back, the target branch is green after the last merge, and `feature.outcome` and `feature.merged_at` are set.
