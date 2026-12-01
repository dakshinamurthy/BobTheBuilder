---
name: bob-pr-create
description: Opens the byte-sized pull requests produced by Phase 8a (PR Plan) using the configured GitHub MCP. Each slice becomes an independent sub-branch off the target branch with a focused diff, all PRs target main, Jira keys are cited in titles. Use after Phase 9 (Jira Sync) approval as the final delivery step. Use when creating PRs, opening pull requests, executing a PR plan, or syncing feature work to GitHub.
---

# Pull Request Creation

The final delivery phase of the SDLC pipeline (Phase 9a). Reads the approved `pr-plan.md`, executes git operations to materialize each slice as an independent sub-branch, then opens one PR per slice via the configured GitHub MCP.

This skill is **orchestrator-driven, not sandbox-delegated**. The orchestrator runs `git` directly via its `Shell` tool, calls the GitHub MCP via `CallMcpTool`, and writes `pr-sync.md` itself. There is no autonomous LLM step here — every operation is mechanical and idempotent.

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Prerequisites

- Approved `pr-plan.md` (Phase 8a verdict was `Approve`).
- Approved `jira-sync.md` (Phase 9) — provides the Jira issue keys that will be cited in PR titles and bodies, and the PR-URL-comment targets after creation.
- `progress.yaml` with:
  - `pr_plan.prs[]` populated by Phase 8a (mirrors the table in `pr-plan.md`)
  - `source_control.branch` (the integration branch on each repo)
  - `source_control.repos` (per-repo branch state)
  - `jira.epic_key` and `jira-sync.md` task mapping (every `T-NNN` from `tasks.md` now has a corresponding Jira key)
- `.sdlc/config.yaml` `pr:` block (see config schema). Required keys: `pr.provider: github`, `pr.mcp_server: <server-id>`, `pr.target_branch`. The orchestrator validates these before this phase starts; this skill assumes they're present.
- Network access to the GitHub MCP server and to each repo's `origin` remote.

## Required GitHub MCP tool surface

The orchestrator MUST verify, before any PR is created, that the MCP server identified by `pr.mcp_server` exposes **all four** of these tools. If any is missing, abort Phase 9a immediately with a clear remediation message — do NOT half-create PRs.

| Tool name | Purpose | Required arguments |
|-----------|---------|--------------------|
| `create_pull_request` | Open a PR | `owner`, `repo`, `base`, `head`, `title`, `body`, `draft` |
| `get_pull_request` | Verify a PR was opened correctly | `owner`, `repo`, `pull_number` |
| `update_pull_request` | Toggle draft / ready, edit body | `owner`, `repo`, `pull_number`, + edit fields |
| `add_issue_comment` | Post the PR URL back onto each Jira-linked GitHub issue (when applicable) and the auto-link comment | `owner`, `repo`, `issue_number`, `body` |

Naming is intentionally aligned with the GitHub MCP server's standard tool names. If your MCP exposes different names, set `pr.mcp_tool_overrides` in `.sdlc/config.yaml` (an optional map: `{ create_pr: "...", get_pr: "...", update_pr: "...", add_comment: "..." }`).

## Inputs (from the orchestrator)

1. **`pr_plan`** — `progress.yaml.pr_plan` (the full list of slices).
2. **`jira_sync`** — `progress.yaml.jira-sync` (task → Jira-key map).
3. **`pr_config`** — the resolved `.sdlc/config.yaml` `pr:` block.
4. **`source_control`** — `progress.yaml.source_control` (feature branches per repo).
5. **`feature_dir`** — absolute path to `<artifact_dir>/<feature-slug>` so this skill can read `pr-plan.md` and write `pr-sync.md`.

## Instructions

### Step 1: Pre-flight validation (hard gates)

Before touching any repo, the orchestrator MUST verify all of the following. **Any failure aborts Phase 9a; no partial PR creation is acceptable.**

1. **MCP reachability** — call a no-op MCP tool (e.g., `get_pull_request` against a known sentinel, or the MCP server's own healthcheck if exposed) to verify the connection. If the call fails, abort.
2. **Tool surface** — confirm each of the four required tool names is discoverable on the MCP. List the descriptor files under the MCP's `tools/` folder and assert presence.
3. **Auth** — the MCP server's `mcp_auth` flow MUST have already been completed. If `get_pull_request` returns a 401 / auth error, abort and instruct the user to run `mcp_auth` on the configured server before retrying.
4. **`origin` remotes** — for every repo `R` in `pr_plan.prs[].repo` (deduplicated), run `git -C <R> remote get-url origin` and verify the URL parses as a GitHub repo (`https://github.com/<owner>/<repo>.git` or `git@github.com:<owner>/<repo>.git`). Extract `(owner, repo)` per `R` and store it.
5. **Working tree clean** — `git -C <R> status --porcelain` MUST be empty for every repo. Uncommitted changes here would contaminate the slice branches.
6. **Feature branch reachable** — `git -C <R> rev-parse --verify --quiet refs/heads/<source_control.repos[R].branch>` MUST succeed.
7. **Target branch fresh** — `git -C <R> fetch origin <pr_config.target_branch>` MUST succeed.
8. **No duplicate sub-branches on the remote** — for each `pr_plan.prs[].sub_branch`, `git -C <R> ls-remote --exit-code --heads origin <sub_branch>` MUST exit non-zero (i.e., the remote does NOT already have this branch). If a duplicate is found, prompt the user:

   ```
   Sub-branch <sub_branch> already exists on origin in <R>.

   Options:
     [O] Overwrite (force-push the new slice — destroys the existing remote branch's commits)
     [R] Rename — pick a different sub-branch name for this slice
     [S] Skip this PR — don't create a PR for this slice
     [A] Abort Phase 9a
   ```

   Honor the answer. Default is `[A]`.

If pre-flight fails at any step, write a `pr-sync.md` summary with `status: failed`, include the failing step's output, and stop.

### Step 2: Resolve PR landing order

Walk `pr_plan.prs[]` and build a directed graph from each PR's `depends_on` field. Topologically sort. If the graph has cycles (shouldn't happen — Phase 8a breaks them — but defend), surface the cycle and abort.

The topological sort gives the recommended creation order. The orchestrator MUST create PRs in this order so each PR's title can reference its dependency's URL.

### Step 3: Per-PR confirmation prompt

For each PR slice `P` in topological order:

1. Render the PR title from `pr_config.title_template`. Substitute:
   - `{epic}` → `progress.yaml.jira.epic_key` (drop the `[]` segment entirely if empty)
   - `{task_ids}` → comma-joined list of Jira issue keys (translated from `T-NNN` via `jira_sync.tasks`), falling back to the raw `T-NNN` IDs if a Jira key is missing
   - `{summary}` → `P.suggested_title`'s summary portion (everything after the bracketed prefix in `pr-plan.md`)
2. Render the body from [templates/pr-body.md](templates/pr-body.md). Substitute the template tokens listed in that file. Always include:
   - A "Related Jira tickets" section listing every Jira key in `Related tasks`, formatted so Jira's GitHub integration auto-links them (`PROJ-123` plain text is sufficient when `pr_config.auto_link_jira: true`).
   - A "Depends on PRs" section listing each `depends_on` PR with its URL (from `progress.yaml.pr_sync.prs[].url` — already populated for earlier slices because we're in topological order).
   - A "Review scope" section quoting the slice's `Stream`, `Stack`, file list, and estimated LOC.
3. Show the rendered title and body to the user with:

   ```
   PR <id> of <total>:
   <title>

   <body excerpt — first 30 lines>

   Options:
     [A] Approve all remaining — open this and every later PR without re-prompting
     [C] Confirm this one — open just this PR, prompt again for the next
     [E] Edit — edit the title or body before opening
     [S] Skip this PR — don't create it (its files stay on the feature branch only)
     [Stop] Stop the pipeline here; resume later from progress.yaml
   ```

4. If the user picks `[E]`, accept their edited title/body and re-render. If `[A]`, suppress the prompt for the rest of the loop. If `[S]`, mark the slice's `pr_sync.prs[<id>].state: skipped` and continue. If `[Stop]`, persist state and exit.

### Step 4: Create the sub-branch and push

For an approved slice `P` against repo `R = P.repo`:

1. **Cut a fresh sub-branch off the target**:

   ```bash
   git -C <R> checkout -B <P.sub_branch> origin/<pr_config.target_branch>
   ```

   This is the only place this skill uses `-B`. The sub-branch is a brand-new slice; if a stale local copy exists, blowing it away is correct (the pre-flight already confirmed no remote duplicate, or the user picked `[O]` to overwrite).

2. **Materialize the slice's files** from the feature branch. There are two valid strategies; pick **(a) checkout-restore** by default and **(b) cherry-pick** when commit history on the feature branch is structured enough to be useful:

   - **(a) checkout-restore (default — fan-out targeting main):**

     ```bash
     git -C <R> checkout <source_control.repos[R].branch> -- <file1> <file2> ...
     git -C <R> add <file1> <file2> ...
     git -C <R> commit -m "<P.suggested_title>"
     ```

     One commit per PR. Diff is exactly the slice's files. The feature branch is left untouched.

   - **(b) cherry-pick (opt-in via `pr_config.commit_strategy: cherry-pick`):**

     Walk every commit on `source_control.repos[R].branch` that exists since `origin/<target_branch>`. For each commit, if it touched at least one file in `P.files`, run `git -C <R> cherry-pick -n <sha>`, then unstage any files NOT in `P.files`, then commit. Multi-commit history is preserved. More fiddly; use only when the feature branch has clean, file-focused commits.

   Whichever strategy is used, the resulting sub-branch MUST contain only changes to files in `P.files`. The orchestrator verifies this with `git -C <R> diff --name-only origin/<target>...HEAD` and aborts if the diff includes any unexpected file.

3. **Dry-run merge-conflict check:** `git -C <R> merge-tree --merge-base origin/<target> origin/<target> HEAD` (or `git -C <R> diff --check`) MUST produce no conflicts. If it does, surface the conflict, mark the slice as `state: blocked_conflict`, do NOT push, and continue to the next slice. The user must resolve manually and re-run Phase 9a for the blocked slices.

4. **Push:** `git -C <R> push origin <P.sub_branch>`. If the remote rejects the push (branch protection, force-push required), surface the error and mark the slice as `state: push_failed`.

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

### Step 6: Auto-link to Jira (optional)

If `pr_config.auto_link_jira: true`:

1. For every Jira key in `jira_keys_cited`, the Jira → GitHub integration (configured by the Jira admin, NOT this skill) will pick up the key from the PR body and auto-link.
2. As a belt-and-suspenders fallback, call the configured **Jira MCP**'s `add_comment` tool (separate from the GitHub MCP — this is the Jira MCP already used by Phase 9) on each Jira issue with the body:

   ```
   [AI-SDLC] Pull request opened: <PR url> (slice <P.id>)
   ```

3. Mark `progress.yaml.pr_sync.prs[<P.id>].jira_comment_posted: true` on success.

This step is best-effort — failure to post the Jira comment does NOT fail the PR. The PR is already open; the link is decorative.

### Step 7: Write `pr-sync.md`

After every slice has been processed (created, skipped, or failed), write `pr-sync.md` using [templates/pr-sync.md](templates/pr-sync.md). The file has three sections:

1. **Summary table** — total PRs, opened count, skipped count, failed count, total LOC, total files.
2. **PR registry** — one row per slice with `PR ID | Jira keys | URL | State | Sub-branch | Files | LOC | Created at`.
3. **Failures & follow-ups** — itemized list of any `blocked_conflict`, `push_failed`, or `create_failed` slice with the underlying error and recommended remediation.

### Step 8: Final summary

Tell the user:

- How many PRs are open and ready for review.
- The recommended landing order (topological from Step 2).
- Any blocked slices and how to recover (typical recovery: resolve conflicts on the feature branch, re-run Phase 9a — idempotent).
- The path to `pr-sync.md` for the canonical registry.

If every slice is `open` or `draft`, mark `progress.yaml.phases.pr-create.status: completed`. Otherwise, mark it `completed_with_failures` and surface the count.

## Idempotency

Phase 9a is safe to re-run. On every invocation, before Step 3, the orchestrator:

1. Re-reads `progress.yaml.pr_sync.prs[]`.
2. For every slice whose `state` is `open | draft | merged | skipped`, it skips Steps 3–6 entirely — the PR is already in its desired state.
3. For every slice whose `state` is `blocked_conflict | push_failed | create_failed` or `null`, it re-runs Steps 3–6.

This makes Phase 9a a self-healing recovery step: fix the underlying issue (resolve conflicts, retry network, re-auth MCP), re-enter Phase 9a, and only the broken slices retry.

## Safety rules

- **Never** push to `pr_config.target_branch` directly. Sub-branches only.
- **Never** force-push without explicit user `[O]` consent in pre-flight Step 1.8.
- **Never** create more than one PR per slice. If `state: open` for a slice, never re-create.
- **Never** commit the orchestrator's working files (`.sdlc/<feature>/*.md`) into a slice branch. The Files-in-slice check in Step 4.2 catches this; if you find yourself wanting to suppress that check, stop — the bug is in Phase 8a's planning.
