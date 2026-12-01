# Pre-Flight Checks

Part of `bob-pr-create`; steps named here without a file are in `../SKILL.md`.

## Required GitHub MCP tools

The orchestrator MUST verify, before any PR is created, that the MCP server identified by `pr.mcp_server` exposes **all four** of these tools. If any is missing, abort Phase 9a immediately with a clear remediation message — do NOT half-create PRs.

| Tool name | Purpose | Required arguments |
|-----------|---------|--------------------|
| `create_pull_request` | Open a PR | `owner`, `repo`, `base`, `head`, `title`, `body`, `draft` |
| `get_pull_request` | Verify a PR was opened correctly | `owner`, `repo`, `pull_number` |
| `update_pull_request` | Toggle draft / ready, edit body | `owner`, `repo`, `pull_number`, + edit fields |
| `add_issue_comment` | Post the PR URL back onto each Jira-linked GitHub issue (when applicable) and the auto-link comment | `owner`, `repo`, `issue_number`, `body` |

Naming is intentionally aligned with the GitHub MCP server's standard tool names. If your MCP exposes different names, set `pr.mcp_tool_overrides` in `.sdlc/config.yaml` (an optional map: `{ create_pr: "...", get_pr: "...", update_pr: "...", add_comment: "..." }`).

## Checks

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
