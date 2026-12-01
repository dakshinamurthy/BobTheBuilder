---
name: bob-pr-create
description: Opens the byte-sized pull requests produced by Phase 8a (PR Plan) using the configured GitHub MCP. Each slice becomes an independent sub-branch off the target branch with a focused diff, all PRs target main, Jira keys are cited in titles. Use after Phase 9 (Jira Sync) approval as the final delivery step. Use when creating PRs, opening pull requests, executing a PR plan, or syncing feature work to GitHub.
---

# Pull Request Creation

The final delivery phase of the SDLC pipeline (Phase 9a). Reads the approved `pr-plan.md`, executes git operations to materialize each slice as an independent sub-branch, then opens one PR per slice via the configured GitHub MCP.

This skill is **orchestrator-driven, not sandbox-delegated**. The orchestrator runs `git` directly via its `Shell` tool, calls the GitHub MCP via `CallMcpTool`, and writes `pr-sync.md` itself. There is no autonomous LLM step here — every operation is mechanical and idempotent.

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

Below, `pr_config` means the `pr:` block from `.sdlc/config.yaml` with defaults applied.

- `pr-plan.md` (approved in Phase 8a) and `jira-sync.md` (Phase 9: the Jira key for every `T-NNN`)
- From `progress.yaml`: `pr_plan.prs[]`, `jira-sync` task map, `source_control.branch` and `source_control.repos`
- `.sdlc/config.yaml` `pr:` block with `provider: github`, `mcp_server` and `target_branch` (the orchestrator validates these before this phase)
- Network access to the GitHub MCP server and each repo's `origin`; write `pr-sync.md` in `<artifact_dir>/<feature-slug>/`

## Steps

### Step 1: Pre-flight (hard gates)

Before touching any repo, run every check in [references/preflight.md](references/preflight.md): the GitHub MCP is reachable, authenticated and exposes the four required tools (or their `pr.mcp_tool_overrides`); every repo's `origin` is a GitHub remote; working trees are clean; feature branches exist; the target branch fetches; and no planned sub-branch already exists on the remote (the user decides Overwrite, Rename, Skip or Abort; default Abort).

**Done when** every check passed. Any failure stops the phase with no PRs created; write `pr-sync.md` with `status: failed` and the failing check's output.

### Step 2: Order the PRs

Build the graph from each slice's `depends_on` and sort it topologically; create PRs in that order so each can link the PRs it depends on. A cycle (Phase 8a should have broken it) stops the phase.

**Done when** there is one creation order covering every slice.

### Step 3: Render and confirm each PR

For each slice in order, render its title from `pr_config.title_template` (Jira keys in place of `T-NNN` where known) and its body from [templates/pr-body.md](templates/pr-body.md), then show them and ask: Approve all remaining, Confirm this one, Edit, Skip, or Stop. Details in [references/pr-prompt.md](references/pr-prompt.md).

**Done when** the user made a choice for this slice; a skipped slice is recorded as `state: skipped`, and Stop persists state and ends the phase.

### Step 4: Build and push the slice branch

Cut `P.sub_branch` fresh from `origin/<target_branch>`, bring over only the slice's files (checkout-restore by default; cherry-pick when `pr_config.commit_strategy: cherry-pick`), check for conflicts, and push, per [references/branching.md](references/branching.md).

**Done when** the pushed branch's diff against the target contains exactly the slice's files, or the slice is marked `blocked_conflict` or `push_failed` with the error and the phase moves to the next slice.

### Step 5: Open the PR via MCP

Once the push succeeds:

1. Resolve `(owner, repo)` from Step 1.
2. Call the GitHub MCP `create_pull_request` tool (or the override from `pr_config.mcp_tool_overrides.create_pr`) with:
   - `owner`, `repo` — from Step 1
   - `base` — `pr_config.target_branch`
   - `head` — `P.sub_branch`
   - `title` — the (possibly user-edited) title from Step 3
   - `body` — the (possibly user-edited) body from Step 3
   - `draft` — `pr_config.draft_by_default`
3. On success, record `progress.yaml.pr_sync.prs[<P.id>]`:

   ```yaml
   id: PR-01
   url: https://github.com/<owner>/<repo>/pull/<number>
   number: 42
   state: open                       # or 'draft' if pr_config.draft_by_default
   sub_branch: feature/PROJ-1234-some-feature/pr-01
   target_branch: main
   repo: /abs/path/to/repo
   commit_strategy: checkout-restore
   created_at: <iso>
   jira_keys_cited: [PROJ-456, PROJ-457]
   jira_comment_posted: false
   ```

4. On failure, capture the MCP error message under `progress.yaml.pr_sync.prs[<P.id>].error` and set `state: create_failed`. Continue to the next slice; the user can re-run Phase 9a, which idempotently skips slices whose `state` is `open | draft | merged`.

**Done when** the PR is open (its URL, number and state recorded in `progress.yaml.pr_sync.prs[]`), or the slice is `create_failed` with the MCP error and the phase moves on.

### Step 6: Auto-link to Jira (optional)

If `pr_config.auto_link_jira: true`:

1. For every Jira key in `jira_keys_cited`, the Jira → GitHub integration (configured by the Jira admin, NOT this skill) will pick up the key from the PR body and auto-link.
2. As a belt-and-suspenders fallback, call the configured **Jira MCP**'s `add_comment` tool (separate from the GitHub MCP — this is the Jira MCP already used by Phase 9) on each Jira issue with the body:

   ```
   [AI-SDLC] Pull request opened: <PR url> (slice <P.id>)
   ```

3. Mark `progress.yaml.pr_sync.prs[<P.id>].jira_comment_posted: true` on success.

This step is best-effort — failure to post the Jira comment does NOT fail the PR. The PR is already open; the link is decorative.

**Done when** each cited Jira issue has the comment, or the failure is noted; it never fails the PR.

### Step 7: Write `pr-sync.md`

After every slice has been processed (created, skipped, or failed), write `pr-sync.md` using [templates/pr-sync.md](templates/pr-sync.md). The file has three sections:

1. **Summary table** — total PRs, opened count, skipped count, failed count, total LOC, total files.
2. **PR registry** — one row per slice with `PR ID | Jira keys | URL | State | Sub-branch | Files | LOC | Created at`.
3. **Failures & follow-ups** — itemized list of any `blocked_conflict`, `push_failed`, or `create_failed` slice with the underlying error and recommended remediation.

**Done when** `pr-sync.md` has the summary, the registry row for every slice, and a remediation for every failed slice.

### Step 8: Final summary

Tell the user:

- How many PRs are open and ready for review.
- The recommended landing order (topological from Step 2).
- Any blocked slices and how to recover (typical recovery: resolve conflicts on the feature branch, re-run Phase 9a — idempotent).
- The path to `pr-sync.md` for the canonical registry.

If every slice is `open` or `draft`, mark `progress.yaml.phases.pr-create.status: completed`. Otherwise, mark it `completed_with_failures` and surface the count.

**Done when** the user knows how many PRs are open, the landing order, how to recover blocked slices, and where `pr-sync.md` is; the phase is `completed` when every slice is open or draft, otherwise `completed_with_failures`.

## Idempotency

Phase 9a is safe to re-run. On every invocation, before Step 3, the orchestrator:

1. Re-reads `progress.yaml.pr_sync.prs[]`.
2. For every slice whose `state` is `open | draft | merged | skipped`, it skips Steps 3–6 entirely — the PR is already in its desired state.
3. For every slice whose `state` is `blocked_conflict | push_failed | create_failed` or `null`, it re-runs Steps 3–6.

This makes Phase 9a a self-healing recovery step: fix the underlying issue (resolve conflicts, retry network, re-auth MCP), re-enter Phase 9a, and only the broken slices retry.

## Safety rules

- **Never** push to `pr_config.target_branch` directly. Sub-branches only.
- **Never** force-push without explicit user `[O]` consent in pre-flight (`references/preflight.md`, check 8).
- **Never** create more than one PR per slice. If `state: open` for a slice, never re-create.
- **Never** commit the orchestrator's working files (`.sdlc/<feature>/*.md`) into a slice branch. The slice-diff check in `references/branching.md` catches this; if you find yourself wanting to suppress that check, stop — the bug is in Phase 8a's planning.
