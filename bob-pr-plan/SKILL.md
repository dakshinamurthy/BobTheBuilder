---
name: bob-pr-plan
description: Splits an approved feature's diff into byte-sized pull requests (~30 min review each) grouped by repository and parallel stream, with cross-PR dependency annotations. Use after Phase 8 (Review Code) approval, before Phase 9 (Jira Sync). Use when planning PRs, splitting a large change, or preparing a stack of reviewable slices.
---

# Pull Request Planning

Produces `pr-plan.md` — a deterministic split of the feature branch's changes into reviewable PR slices that each fit a 30-minute review window. The plan is the input to Phase 9a (PR Create); it does NOT open any PRs itself.

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Document Standard

Write the document per `templates/doc-standard.md` in BoB: TL;DR first, readable in 15–20 minutes by a junior engineer, every decision written down, MVP scope only. It outranks any step below that asks for more length.

## Prerequisites

- Approved `review-code.md` (Phase 8 verdict is `Approve`, or `Request Changes` with the user's explicit confirmation that follow-up will happen after PRs are open). A `Block` verdict refuses to enter Phase 8a.
- `progress.yaml` with:
  - `source_control.branch` (the feature branch from Phase 2 Stage 1)
  - `source_control.repos` populated (Phase 7 pre-flight ran; each `action != skipped` entry will be planned)
  - `stacks_in_scope` (from Phase 2 Step 4f)
- `tasks.md` (Phase 5 output) — provides the parallel-stream grouping (A/B/C) and per-task `Files to Modify/Create` lists used to tag each diffed file.
- `.sdlc/config.yaml` with the optional `pr:` block:
  - `pr.max_loc_per_pr` (default 400)
  - `pr.max_files_per_pr` (default 8)
  - `pr.target_branch` (defaults to `conventions.base_branch`, which defaults to `main`)
  - `pr.title_template` (default `"[{epic}][{task_ids}] {summary}"`)
  - `pr.draft_by_default` (default `false`)
- Read access to every repo listed in `source_control.repos` (this skill runs `git` in readonly mode — `git diff`, `git rev-parse` — never `git push` or `git checkout -b`).

## When this skill runs

The orchestrator launches this skill as Phase 8a immediately after Phase 8 (Review Code) approval. It is sandboxed and read-only with respect to the repos. PR creation is a separate, orchestrator-driven phase (9a) that follows Jira Sync (Phase 9). See `bob-orchestrate/SKILL.md` → "Phases" and `bob-pr-create/SKILL.md`.

## Inputs (passed by the orchestrator)

1. **`pr_config`** — the resolved `pr:` block from `.sdlc/config.yaml` after defaults have been applied.
2. **`repos`** — the filtered `source_control.repos` map (only entries with `action != skipped`).
3. **`stacks_in_scope`** + the normalized `stacks` lists (so each file can be tagged with its stack name).
4. **`tasks_md`** — the full content of `tasks.md`.
5. **`review_code_md`** — the full content of `review-code.md` (the "Hand-off to PR Plan" section, if present, is treated as a hint set — not authoritative).
6. **`feature_slug`** — used in branch naming.
7. **`epic_key`** — from `progress.yaml.jira.epic_key` if set; used in title interpolation.

## Instructions

### Step 1: Read Context

1. Load all six inputs listed above.
2. For each repo `R` in `repos`:
   - Compute the diff scope: `git -C <R> diff --name-only origin/<pr_config.target_branch>...<source_control.repos[R].branch>` — this yields the changed-file list for that repo.
   - Compute per-file LOC delta: `git -C <R> diff --numstat origin/<pr_config.target_branch>...<branch>` — record `additions + deletions` as the file's LOC weight.
   - **Never** run a mutating git command. Read-only operations only.
3. If a repo has zero changed files, log it and skip — it produces no PR rows.

### Step 2: Tag Each File

Walk the diffed file list per repo. For each file path, assign two tags:

1. **`stream`** — derived from `tasks.md`. Look through `Task Details` → `Files to Modify/Create` for every task; when a path matches, use that task's `Stream` field. When a file matches multiple tasks with different streams, pick the alphabetically lowest stream (deterministic). When no task references the file, tag it `misc`.
2. **`stack`** — match the file path against each stack's `source_dirs` and `test_dir` in `stacks_in_scope`. Use the matching stack's `name`. If multiple stacks match (overlapping `source_dirs`), pick the longest-prefix match. If none match, tag it `unscoped` and surface a warning in Step 6.

Also record per file:

- `task_ids: [T-...]` — every task whose Files list references this path.
- `test_case_ids: [TC-...]` — derived from the task's `Test Cases` field for those task IDs (union, de-duplicated).
- `loc` — the numstat-derived weight from Step 1.

### Step 3: Group Files by Repo + Stream

Produce a two-level map:

```
groups[repo][stream] -> [file_entry, ...]
```

`misc` is a valid stream value and gets its own bin. Cross-stream packing is forbidden in the default planner — a single PR contains files from exactly one stream within exactly one repo. (If the size budget forces a stream to overflow, it splits into multiple PRs **within the same stream**; the planner never merges two streams.)

### Step 4: Greedy Bin-Pack by Size

For each `(repo, stream)` group, run a deterministic greedy bin-packer:

1. Sort files within the group by **descending LOC** (largest first). Stable sort by filename for ties.
2. Initialize an empty PR slice.
3. For each file, in order:
   - If the slice already contains `pr_config.max_files_per_pr` files, OR adding this file would push the slice past `pr_config.max_loc_per_pr` LOC, finalize the current slice and start a new one.
   - Append the file to the slice.
4. Finalize the last slice.

**Oversize single-file rule**: if a single file's LOC weight is greater than `pr_config.max_loc_per_pr`, emit it as a one-file PR with a `oversized_file: <path>` warning in the plan. Do not split the file itself.

Each slice gets a sequential PR ID across the whole plan, numbered `PR-01`, `PR-02`, ... in this iteration order:

1. Repos in alphabetical order of their absolute path.
2. Streams within a repo in alphabetical order (with `misc` last).
3. Slices within a stream in the order produced by the packer (largest files first).

### Step 5: Annotate Cross-PR Dependencies

For each PR slice `P`, attempt to identify whether files in `P` import/require symbols defined in another slice `Q`:

1. For every file in `P`, parse its imports/requires using language-appropriate regex (best-effort):
   - Ruby: `require_relative '...'`, `require '...'`, `class Foo::Bar < ...`
   - TypeScript / JavaScript: `import ... from '...'`, `import('...')`, `require('...')`
   - Python: `from ... import ...`, `import ...`
   - Go: `import "..."` inside an import block.
2. Resolve each import to a file path within the same repo. If the resolved path is in a slice `Q` and `Q != P`, record `P depends_on Q`.
3. Imports that resolve to paths NOT in this PR plan (already-merged code or external libraries) are ignored.

Dependencies are recorded as `depends_on: [PR-NN, ...]`. The planner does NOT reorder slices to satisfy dependencies — it merely annotates them. Reviewers and the user decide the actual landing order.

If a cycle is detected (e.g., PR-03 depends on PR-05 and PR-05 depends on PR-03), surface it as a warning in Step 6 and break the cycle by removing the edge that points to the later-numbered PR. The user is expected to manually re-split in `pr-plan.md` if this happens.

### Step 6: Write `pr-plan.md`

Use the template at [templates/pr-plan.md](templates/pr-plan.md). Substitute the placeholders with the computed slices.

Each PR row MUST include:

- **PR ID**: `PR-01`, `PR-02`, ... (globally numbered across all repos)
- **Repository**: absolute repo path from `source_control.repos`
- **Target branch**: `pr_config.target_branch`
- **Sub-branch name**: `<source_control.repos[repo].branch>/pr-<NN>` (e.g., `feature/PROJ-1234-some-feature/pr-01`)
- **Files** (count) and **Estimated LOC** (total numstat weight)
- **Stream** (single value: `A`, `B`, `C`, ..., or `misc`)
- **Stack** (the stack name if every file in the slice shares a stack; otherwise `mixed`)
- **Related tasks**: union of `task_ids` across all files in the slice, comma-separated
- **Related test cases**: union of `test_case_ids`, comma-separated
- **Depends on**: list of PR IDs from Step 5, or `(none)`
- **Suggested title**: render `pr_config.title_template` with:
  - `{epic}` → `epic_key` (omit `[]` brackets entirely if no EPIC is set)
  - `{task_ids}` → comma-joined `Related tasks`
  - `{summary}` → a short summary derived from the dominant task title in the slice (use the title of the first task in `Related tasks`; fall back to "Changes in <stream> stream" if the slice is `misc`-tagged with no tasks)
- **Body template**: literal string `templates/pr-body.md` — Phase 9a renders the actual body from the template at PR-creation time
- **Files in this slice**: bulleted list of file paths, sorted alphabetically

Also write a top-level summary table covering:

- Total PRs
- Total files
- Total LOC
- Per-repo PR count
- Per-stream PR count
- Warnings (oversized files, unscoped files, cycle-broken edges)

### Step 7: Self-Review

Before presenting:

- [ ] The Merge Order diagram matches each slice's dependencies
- [ ] Every changed file across every non-skipped repo appears in exactly one PR slice (no duplicates, no omissions). Verify by intersecting the union of `Files in this slice` with the per-repo `git diff --name-only` output from Step 1.
- [ ] Every PR's LOC and file count are at or below `pr_config.max_loc_per_pr` / `pr_config.max_files_per_pr`, **except** explicit oversized-file PRs (which carry the `oversized_file:` warning).
- [ ] PR IDs are globally unique, sequentially numbered from `PR-01`, with no gaps.
- [ ] Sub-branch names are unique. If `pr_config.target_branch` differs per repo (rare), each repo's sub-branches use the corresponding feature branch from `source_control.repos[repo].branch`.
- [ ] `depends_on` cycle warnings (if any) are surfaced at the top of the document, not hidden inside individual PR rows.
- [ ] If `review-code.md` includes a "Hand-off to PR Plan" section, every grouping the reviewer suggested is reflected in the plan — either accepted, or explicitly rejected with a one-line rationale in the warnings section.
- [ ] The output file ends with a `## Next Steps` section telling the user that Phase 9 (Jira Sync) will reference this plan, and Phase 9a (PR Create) will use it to open PRs.

Present a summary to the orchestrator:

- Number of PRs, total LOC, total files
- Repos covered + repos skipped (with reason)
- Streams covered
- Top three concerns (oversized files, unscoped files, cycle warnings) if any
