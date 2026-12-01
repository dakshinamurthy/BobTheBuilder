# Phase Pre-Flight

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

Run before launching each phase (Phase Execution Loop step 3). Each bullet is orchestrator work, never delegated to the sandbox. Phases not listed have no pre-flight.

- **Before `design`**: pass `progress.yaml.stacks` (the normalized full stack list) into the sandbox so the design step can identify `stacks_in_scope`. Then run `source-control.md` → Stage 1 (Determination). Persist the resulting branch name, base branch, and repo list to `progress.yaml.source_control`. Add `proposed_branch_name`, `base_branch`, and `repositories[]` to the inputs the sandbox receives in loop step 4.
- **Before `build`**: run `source-control.md` → Stage 2 (Creation). This is a hard gate — the first task's sandbox MUST NOT launch until every repo is either branched or explicitly skipped. Update `progress.yaml.source_control.repos` and `technical-design.md` → `## Source Control` → `Repositories Touched` with the per-repo outcome. Also pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the TDD sandbox iterates per stack.
- **Before `eval-plan`**: when `progress.yaml.feature_profile.ai_driven` is not `true`, mark it `skipped` (no sandbox, no definition of done needed) and move on. Otherwise launch `bob-eval` in plan mode.
- **Before `plan`, `build` or `review`**: pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the sandbox iterates per stack.
- **Before `ship` step 1 (plan PRs)**:
  0. Offer any deferred phases, and stop unless the user confirms in words shipping without `security` or `review` (`deferrable-phases.md` §3–4).
  1. Verify `review` has been completed and `review-code.md` exists. If the `review` verdict was `Block`, refuse to start `ship` and report the blocker to the user. If it was `Request Changes`, prompt the user `[C]ontinue anyway (I'll fix the requested changes after PRs are open) / [A]bort` — `[A]` is the default.
  2. Resolve the `pr:` config block (apply defaults: `provider: github`, `max_loc_per_pr: 400`, `max_files_per_pr: 8`, `target_branch: <conventions.base_branch || "main">`, `title_template: "{summary} ({issues})"`, `draft_by_default: false`, `comment_on_issues: false`). Persist the resolved block to `progress.yaml.pr.resolved_config`.
  3. Pass the resolved config, the filtered `source_control.repos` (only `action != skipped`), `stacks_in_scope` + normalized `stacks`, `tasks.md` content, and `review-code.md` content to the `ship` (plan PRs) sandbox per the design skill's "Inputs (passed by the orchestrator)" list.
- **Before `ship` step 3 (open PRs)**:
  1. Verify ship step 1 (plan PRs) completed (not skipped). If it was skipped, opening PRs is skipped too and the orchestrator advances to pipeline completion.
  2. If `ship` (issues) ran, PR titles and bodies use the task issue numbers; if it was skipped, they use the `T-NNN` IDs. Either is fine; no prompt needed.
  3. Run the GitHub MCP pre-flight: verify `pr.mcp_server` is configured, the server is reachable, and all four required tools (`create_pull_request`, `get_pull_request`, `update_pull_request`, `add_issue_comment`) — or their `pr.mcp_tool_overrides` aliases — are discoverable. If any check fails, abort and tell the user which step failed.
  4. Verify every non-skipped repo's working tree is clean and the feature branch is reachable per checks 5–7 in `bob-ship/references/preflight.md`. If a repo is dirty, prompt the user to clean it; do NOT proceed.
  5. This phase is **orchestrator-driven**, not sandbox-delegated. The orchestrator executes `bob-ship/references/open-prs.md` step-by-step using its own shell and GitHub tools (see `platforms.md`). Do NOT spawn a subagent for it.
- For every other phase, this step is a no-op.
