# Merge

Ship Step 4. Takes each open PR from `pr-sync.md` to the target branch, one at a time in the landing order from Ship Step 3, and ends only when the target branch is green after the last merge. A feature counts as shipped here, not when its PRs open.

Every check in this file is about the PR's **head**: the commit GitHub would merge right now. A green run, a review or an approval on any other commit says nothing about the head, so it does not count. (Why: on Commonplace, PR #12 was merged at its head while a later commit was still being pushed; that commit never reached `main`.)

## Inputs

- `progress.yaml.pr_sync.prs[]` (state `open`, `number`, `url`, `repo`) and the landing order from `pr-sync.md`
- The commit each PR was reviewed and verified at: `phases.review.reviewed_sha` and `phases.verify` (or the PR's own review record)
- `pr_config.target_branch`; GitHub through `pr.mcp_server` or `gh`

## Steps

Run Steps 1–5 for one PR, then the next. Merging one PR changes the target branch the next one merges into, so read each PR's state fresh.

### Step 1: Read the head

Read the PR's head commit, its mergeable state and its checks (`gh pr view <n> --json headRefOid,mergeable,mergeStateStatus,statusCheckRollup`).

- **Head moved since review**: the commits after the reviewed one have not been reviewed or verified. Show them to the user, then run `bob-review` (and `bob-verify` when they change behaviour) on the new head before going on.
- **Conflicts with the target**: stop this PR and send it back to the feature branch; never resolve a conflict during a merge.

**Done when** the head is the reviewed commit (or a later one that has now been reviewed) and the PR has no conflicts.

### Step 2: CI is green on the head

Wait for every check on the head to finish. **Green** means every check passed, the required ones and the rest.

When a check is **red**:

1. Read the failing job's log and quote the first real error.
2. If the same test passed on this head in another run, or the error is in code the PR does not touch, it may be flaky: re-run the failed job **once**. Record the re-run (below).
3. If the re-run is red, or it fails in a different test, the PR goes back to `build` with the error. A second re-run is not allowed.

**Done when** every check on the head is green, with at most one re-run recorded, or the PR is sent back with its error.

### Step 3: The user says merge

Merging leaves the machine, so it is a hard stop in the goal contract whatever the autonomy mode. Show the PR, its head, the green run and any re-run, and ask: Merge, Wait, or Send back. Use the repository's merge method (look at how earlier PRs were merged; a merge commit when unsure).

**Done when** the user said Merge and GitHub reports the PR `MERGED`, or the user chose Wait or Send back and that is recorded.

### Step 4: The target branch is green

Update the local target branch, then wait for CI on the merge commit. Two PRs that are each green can still break together.

- **Green**: go on.
- **Red**: this is a new defect on the target branch. Record it under `escaped_defects` with the run, tell the user, and stop merging further PRs until it is fixed.

**Done when** CI on the target branch's merge commit is green, or the failure is recorded and the user told.

### Step 5: Record it

Write the merge into the PR's `pr_sync.prs[]` entry and add a line to `pr-sync.md`'s registry:

```yaml
- id: PR-01
  state: merged
  merged_sha: ce57c4b              # the merge commit on the target branch
  head_sha: 5d6cee0                # the head that was merged; must be the green one
  merged_at: 2026-12-03T06:21:07Z
  ci: {head_run: 47050966814, target_run: 47051120001}
  reruns:                          # empty when none; one entry at most
    - {run: 47062072214, test: "E2E-016 delete all data in the demo build", error: "Execution context was destroyed", result: green}
  approved: {by: user, said: "Merge when green", at: 2026-12-03T06:20:40Z}
```

Log the merge as a gate in `autonomy_log` (`asked_at` and `at`), as `bob/resources/metrics.md` asks.

**Done when** the entry has `merged_sha`, `head_sha`, `merged_at` and both run ids, and the gate is logged.

## When every PR is merged

Set `feature.outcome: shipped` and `feature.merged_at` to the last PR's `merged_at`, mark `phases.ship` `completed`, and suggest the retro (`bob/resources/retro.md`). Each recorded re-run is retro material: a test that needed one is flaky until someone fixes it.

**Done when** every PR in `pr_sync.prs[]` is `merged`, `skipped` or sent back, and the feature's outcome is set accordingly.
