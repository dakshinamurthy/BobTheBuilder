# Phase Pre-Flight

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

Run before launching each phase (Phase Execution Loop step 3). Each bullet is orchestrator work, never delegated to the sandbox. Phases not listed have no pre-flight.

- **If next phase is `ui-mock-wireframe` (Phase 1a)**:
  1. Re-confirm the wireframe source per `ui-mock-sources.md` → "Re-confirmation after Phase 1 (Groom)".
  2. Branch on `progress.yaml.ui_mock.wireframe_source`:
     - `generate` → launch the sandbox as usual (fidelity flag `wireframe`).
     - `html` → skip the sandbox launch (loop step 4); ensure the user's HTML is in place under `<feature-dir>/ui-mock.html` (copy now if needed); mark the phase `completed` with `source: user-html` in Step A; proceed to the end-of-phase protocol (`end-of-phase.md`).
     - `figma` → skip the sandbox launch; ensure `progress.yaml.ui_mock.figma_url` is set; mark the phase `completed` with `source: figma-url`; proceed to the end-of-phase protocol (`end-of-phase.md`).
     - `skip` → skip the sandbox launch; mark the phase `skipped`; proceed to the end-of-phase protocol (`end-of-phase.md`).
- **If next phase is `ui-mock-hifi` (Phase 2a)**:
  1. Ask the hi-fi source prompt per `ui-mock-sources.md` → Setup-time selection (the hi-fi choice is *always* re-asked here, even if it was set at Setup, because the design output may have changed user intent).
  2. Branch identically to Phase 1a but with fidelity flag `high-fidelity` when source is `generate`.
- **If next phase is `design` (Phase 2)**: pass `progress.yaml.stacks` (the normalized full stack list) into the sandbox so the design step can identify `stacks_in_scope`. Then run `source-control.md` → Stage 1 (Determination). Persist the resulting branch name, base branch, and repo list to `progress.yaml.source_control`. Add `proposed_branch_name`, `base_branch`, and `repositories[]` to the inputs the sandbox receives in loop step 4.
- **If next phase is `implement` (Phase 7)**: run `source-control.md` → Stage 2 (Creation). This is a hard gate — the first task's sandbox MUST NOT launch until every repo is either branched or explicitly skipped. Update `progress.yaml.source_control.repos` and `technical-design.md` → `## Source Control` → `Repositories Touched` with the per-repo outcome. Also pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the TDD sandbox iterates per stack.
- **If next phase is `eval-plan` (Phase 4a)**: when `progress.yaml.feature_profile.ai_driven` is not `true`, mark it `skipped` (no sandbox, no definition of done needed) and move on. Otherwise launch `bob-eval` in plan mode.
- **If next phase is `test-plan`, `task-breakdown`, `implement`, or `review-code`**: pass the in-scope stack list (`progress.yaml.stacks` filtered by `stacks_in_scope`) so the sandbox iterates per stack.
- **If next phase is `pr-plan` (Phase 8a)**:
  1. Verify Phase 8 (`review-code`) has been completed and `review-code.md` exists. If the Phase 8 verdict was `Block`, refuse to enter 8a and report the blocker to the user. If it was `Request Changes`, prompt the user `[C]ontinue anyway (I'll fix the requested changes after PRs are open) / [A]bort` — `[A]` is the default.
  2. Resolve the `pr:` config block (apply defaults: `provider: github`, `max_loc_per_pr: 400`, `max_files_per_pr: 8`, `target_branch: <conventions.base_branch || "main">`, `title_template: "[{epic}][{task_ids}] {summary}"`, `draft_by_default: false`, `auto_link_jira: true`). Persist the resolved block to `progress.yaml.pr.resolved_config`.
  3. Pass the resolved config, the filtered `source_control.repos` (only `action != skipped`), `stacks_in_scope` + normalized `stacks`, `tasks.md` content, and `review-code.md` content to the Phase 8a sandbox per the design skill's "Inputs (passed by the orchestrator)" list.
- **If next phase is `pr-create` (Phase 9a)**:
  1. Verify Phase 8a (`pr-plan`) completed with status `completed` (not `skipped`). If 8a was skipped, 9a auto-skips and the orchestrator advances to pipeline completion.
  2. Verify Phase 9 (`jira-sync`) completed with status `completed` (not `skipped`). If `jira-sync` was skipped, prompt the user `[C]ontinue with raw T-NNN IDs in PR titles / [A]bort` — default `[A]`.
  3. Run the GitHub MCP pre-flight: verify `pr.mcp_server` is configured, the server is reachable, and all four required tools (`create_pull_request`, `get_pull_request`, `update_pull_request`, `add_issue_comment`) — or their `pr.mcp_tool_overrides` aliases — are discoverable. If any check fails, abort and tell the user which step failed.
  4. Verify every non-skipped repo's working tree is clean and the feature branch is reachable per checks 5–7 in `bob-pr-create/references/preflight.md`. If a repo is dirty, prompt the user to clean it; do NOT proceed.
  5. This phase is **orchestrator-driven**, not sandbox-delegated. The orchestrator executes `bob-pr-create/SKILL.md` step-by-step using its own `Shell` and `CallMcpTool` tools. Do NOT spawn a Task subagent for 9a.
- For every other phase, this step is a no-op.
