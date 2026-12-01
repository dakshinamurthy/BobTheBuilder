# Jira Integration & EPIC-Driven Workflow

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

The SDLC pipeline can start from any source — a loose idea, a local spec, a conversation. Jira linking is NOT required to begin work. However, **SDLC completion requires that all deliverables (tasks, test cases) are synced to Jira under an EPIC.**

### EPIC Key — When to Ask

The orchestrator prompts the user for a Jira EPIC key at two natural moments:

1. **After Phase 5 (Task Breakdown) approval** — Offer: *"Tasks and test cases are ready. Would you like to provide a Jira EPIC key to sync them now, or continue and sync later?"*
2. **After Phase 8 (Review Code) approval** — If no EPIC has been set yet, require it: *"All phases are complete. To mark SDLC as done, please provide the Jira EPIC key to link all deliverables."*

The user can also provide the EPIC key at any time by saying "link to EPIC" or "set EPIC KEY-123". If `jira.epic_key` is already set in `.sdlc/config.yaml`, use it without prompting.

### Phase 9: Jira Sync

This phase runs after the user provides an EPIC key (either mid-pipeline or at the end). It is orchestrator-driven — no separate skill file is needed.

**Step 1: Validate EPIC**
- Use `get_issue` MCP tool to read the EPIC and verify it exists and is of type "Epic"
- Extract the EPIC's project key, summary, and status
- Store `jira.epic_key` in `progress.yaml`

**Step 2: Create Implementation Tasks**
- For each task in `tasks.md`, use `create_issue` to create a Jira issue:
  - `project`: from `jira.project_key` (or extracted from EPIC key)
  - `issueType`: from `jira.issue_defaults.task_type` (default: `"Task"`)
  - `summary`: `"[TASK-<id>] <task title>"`
  - `description`: Structured content including:
    - Acceptance criteria (from tasks.md)
    - Complexity estimate
    - Dependencies
    - Referenced test cases
    - File paths to modify/create
    - Link to EPIC: `"Part of EPIC: <epic_key>"`
    - **PR plan reference** (when `progress.yaml.pr_plan.prs` is non-empty): for every `pr_plan.prs[]` entry whose `related_tasks` includes this task, append a line `"Delivered in <PR.id> of <total> (see pr-plan.md)"`. Phase 9a (PR Create) later posts a follow-up comment on each Jira task with the actual PR URL once the PR is open.
- Use `add_comment` on each created issue: `"[AI-SDLC] Task created by <user> during task breakdown phase for feature: <feature-slug>"`
- Use `add_comment` on the EPIC: `"[AI-SDLC] <user> linked <N> implementation tasks from SDLC pipeline for feature: <feature-slug>"`
- **Populate `progress.yaml.jira-sync.tasks`** with a `T-NNN → Jira-key` map so Phase 9a can interpolate Jira keys into PR titles without re-querying Jira.

**Step 3: Create Zephyr Test Cases (when `e2e.zephyr.enabled`)**
- For each ZTC-<NNN> in `test-plan.md`, use `create_issue`:
  - `project`: from `e2e.zephyr.project_key` (falls back to `jira.project_key`)
  - `issueType`: from `jira.issue_defaults.test_type` (default: `"Test"`)
  - `summary`: `"[ZTC-<NNN>] <Test Case Title>"`
  - `description`: Zephyr-formatted content (objective, preconditions, steps, postconditions, traceability) — see test-plan SKILL.md Step 9a for the exact format
  - Include EPIC reference in traceability section
- Use `add_comment` on each created test issue: `"[AI-SDLC] Zephyr test case created by <user> during test plan phase for feature: <feature-slug>"`
- Use `add_comment` on the EPIC: `"[AI-SDLC] <user> linked <N> Zephyr test cases from SDLC pipeline for feature: <feature-slug>"`

**Step 4: Write Jira Sync Registry**
- Write `jira-sync.md` to the feature artifact directory with full traceability:

```markdown
# Jira Sync Registry — <Feature Name>

| Field | Value |
|:------|:------|
| **EPIC** | <epic_key> — <epic_summary> |
| **Synced At** | <timestamp> |
| **Synced By** | <user> |

## Implementation Tasks

| Local ID | Jira Key | Title | Complexity | Status |
|----------|----------|-------|-----------|--------|
| TASK-001 | PROJ-456 | ... | M | Open |

## Zephyr Test Cases

| ZTC ID | Jira Key | Title | Priority | Automation | Playwright File |
|--------|----------|-------|----------|-----------|-----------------|
| ZTC-001 | QA-789 | ... | P0 | Automated — Playwright | e2e/tests/... |

## Traceability

| Requirement | Tasks | Test Cases | Zephyr Tests |
|-------------|-------|-----------|--------------|
| R-001 | PROJ-456 | TC-001 | QA-789 |
```

**Step 5: Update Progress**
- Update `progress.yaml` with `jira-sync` phase details (epic_key, tasks_created, tests_created, synced_at)
- Update the Zephyr Test Case Registry in `test-plan.md` with the actual Jira keys

**Step 6: PR-URL back-reference (deferred to Phase 9a)**
- Phase 9 does NOT post PR URLs onto Jira tasks — the PRs do not exist yet. Phase 9a (PR Create) reads `progress.yaml.jira-sync.tasks` (the T-NNN → Jira-key map) and uses the Jira MCP's `add_comment` tool to append `"[AI-SDLC] Pull request opened: <PR url> (slice <PR.id>)"` to each task whose `T-NNN` appears in that PR's `related_tasks`. See `bob-pr-create/SKILL.md` Step 6.
- If Phase 9a is skipped or fails, the Jira tasks retain only the "Delivered in PR-XX of N" forward reference written in Step 2; the back-reference comment is best-effort and never blocks the pipeline.

### Pull Request Integration

The pipeline ends with two PR-focused sub-phases, both optional but recommended:

- **Phase 8a (PR Plan)** — runs *before* Jira Sync. Produces `pr-plan.md`: a byte-sized split of the feature's diff into independent PR slices. Phase 9 (Jira Sync) uses the plan to add `"Delivered in <PR-id> of <N>"` references to each Jira task (Step 2 above).
- **Phase 9a (PR Create)** — runs *after* Jira Sync, as the final delivery step. Reads `pr-plan.md` + `progress.yaml.jira-sync.tasks`, creates one sub-branch per slice off `pr.target_branch`, pushes, and opens one PR per slice via the configured GitHub MCP. Records URLs in `pr-sync.md` and back-posts each URL onto its related Jira tasks (Step 6 above).

See `bob-pr-plan/SKILL.md` and `bob-pr-create/SKILL.md` for the per-phase mechanics. Configuration lives under the `pr:` block in `.sdlc/config.yaml` (see `resources/config-schema.md`).

### Zephyr / Playwright Integration

When `e2e.zephyr.enabled: true` in config, the orchestrator handles additional steps within the existing phases:

**During Phase 4 (Test Plan):**
- The test plan sandbox creates Zephyr-formatted E2E test cases (ZTC-XXX) in the test plan artifact
- Jira creation is deferred to Phase 9 (Jira Sync) — NOT done immediately after test plan approval

**During Phase 7 (Implement):**
- Each task's sandbox writes Playwright tests at `<e2e.test_dir>/<feature-slug>/` for the `ZTC-` cases linked to that task, as the outermost seam of its red-green loop

**During Phase 8 (Review Code):**
- Playwright test files are reviewed alongside unit and integration tests
- The reviewer verifies that each ZTC has a corresponding Playwright `test()` block

