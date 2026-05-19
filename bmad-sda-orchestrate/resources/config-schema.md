# SDLC Config Schema Reference

The `.sdlc/config.yaml` file configures the SDLC automation pipeline for a specific project.

## Schema

```yaml
project:
  name: string              # Project name (used in artifact headers)
  artifact_dir: string      # Root directory for SDLC artifacts (default: .sdlc)

sda:
  module_path: string       # Absolute or relative path to the bmad-sdlc-module directory.
                            # Required when the SDA module is NOT installed inside the target project.
                            # All skill and template paths are resolved relative to this path.
                            # Examples:
                            #   - /Users/me/tools/bmad-sdlc-module   (absolute)
                            #   - ../bmad-sdlc-module                (relative to project root)
                            #   - ./_bmad                            (if installed locally via copy)
                            # If omitted, the orchestrator looks for skills in the current working directory.

stack:
  # ──────────────────────────────────────────────────────────────────────
  # Single-stack shorthand (still supported for simple projects).
  # Use this when the project has exactly one backend service and one frontend.
  # ──────────────────────────────────────────────────────────────────────
  backend:
    language: string        # e.g., ruby, python, go, java
    framework: string       # e.g., padrino, rails, django, express
    test_framework: string  # e.g., rspec, pytest, jest, junit
    source_dirs: string[]   # Directories containing backend source code
    test_dir: string        # Directory for backend test files
  frontend:
    language: string        # e.g., typescript, javascript
    framework: string       # e.g., react, vue, angular
    test_framework: string  # e.g., jest, vitest, cypress
    source_dirs: string[]   # Directories containing frontend source code
    test_dir: string        # Directory for frontend test files

  # ──────────────────────────────────────────────────────────────────────
  # Multi-stack form (use this for monorepos / Highspot-style workspaces
  # with several backend services and/or frontend apps, each with their
  # own language and test framework).
  #
  # Rules:
  #   * A config MUST use either the single-stack shorthand above OR the
  #     list form below for each role — never both `stack.backend` and
  #     `stack.backends`, and never both `stack.frontend` and
  #     `stack.frontends`. You MAY mix: single backend + multiple
  #     frontends, or vice versa.
  #   * Every entry in `backends:` / `frontends:` MUST have a unique
  #     `name` within its role. The name is used as the stack identifier
  #     in `progress.yaml.stacks_in_scope`, in the Source Control table
  #     of `technical-design.md`, and in artifact paths derived per stack.
  #   * The orchestrator normalizes the single-stack shorthand into a
  #     one-element list internally (name: "backend" / "frontend").
  #     Downstream skills always see a list, never a scalar.
  # ──────────────────────────────────────────────────────────────────────
  backends:                 # Optional list of backend stacks
    - name: string          # REQUIRED. Unique identifier (e.g., api, jobs, search)
      language: string
      framework: string
      test_framework: string
      source_dirs: string[]
      test_dir: string
  frontends:                # Optional list of frontend stacks
    - name: string          # REQUIRED. Unique identifier (e.g., web, mobile, admin)
      language: string
      framework: string
      test_framework: string
      source_dirs: string[]
      test_dir: string

templates:
  design: string            # Design template style token (COG, ADR, RFC) or path relative to sda.module_path (e.g. templates/cog-technical-design.md)
  spec_evaluation: boolean  # Whether to run spec completeness scoring

ui_mock:
  default_wireframe_source: string   # (Optional) Default source for the Phase 1a wireframe.
                                     # One of: "generate" | "html" | "figma" | "skip".
                                     # When set, the orchestrator uses this value without asking
                                     # at Setup. The user can still override after Phase 1
                                     # (Groom) via the re-prompt.
                                     # When omitted, the orchestrator asks at Setup.
  default_hifi_source: string        # (Optional) Default source for the Phase 2a high-fidelity mock.
                                     # Same enum as above. When omitted, the orchestrator asks
                                     # the user immediately before Phase 2a (independent of the
                                     # wireframe choice).
  import_mode: string                # (Optional) How user-provided HTML is ingested:
                                     #   "copy" (default) — orchestrator copies the file to
                                     #     <artifact_dir>/<feature-slug>/ui-mock.html
                                     #   "link" — orchestrator stores the absolute path in
                                     #     progress.yaml.ui_mock.html_path; readers open it
                                     #     in place
                                     # Use "link" only when the mock is a large directory
                                     # bundle that cannot be reduced to a single file.

conversation_capture:
  enabled: boolean          # Whether to capture per-phase conversation logs as `conversation-<phase>.md`
                            # in the feature directory. Default: true.
                            #
                            # When true:
                            #   - The orchestrator initializes one `conversation-<phase>.md` per phase
                            #     during Setup, using `templates/conversation.md` as the header.
                            #   - The orchestrator writes orchestrator-owned event types (phase_start,
                            #     plan_mode, user_input, approval, change_request, back_prop_decision,
                            #     back_prop_edit, drift_note, phase_end).
                            #   - Every sandbox prompt is prefixed with the conversation-capture
                            #     directive so the in-sandbox subagent writes its own event types
                            #     (subagent_question, user_answer, subagent_summary).
                            #   - `progress.yaml` includes a `conversation_artifact:` key per phase.
                            #
                            # When false:
                            #   - No `conversation-<phase>.md` files are created.
                            #   - The subagent-side directive is NOT injected into sandbox prompts.
                            #   - `progress.yaml` omits the `conversation_artifact:` keys entirely.
                            #
                            # See `bmad-sda-orchestrate/SKILL.md` § Conversation Capture and
                            # `templates/conversation-protocol.md` for the full format spec.

jira:
  project_key: string       # Jira project key (e.g., HCL, PROJ). Used for creating tasks and test cases.
  epic_key: string          # (Optional at config time) Jira EPIC key to link all work to (e.g., HCL-1234).
                            # Can be set later via the Jira Sync step. The orchestrator will prompt for it
                            # when the user is ready to commit to delivery.
  issue_defaults:
    task_type: string       # Issue type for implementation tasks (default: "Task")
    subtask_type: string    # Issue type for subtasks (default: "Sub-task")
    test_type: string       # Issue type for Zephyr test cases (default: "Test")
    labels: string[]        # Default labels added to all created issues (e.g., [ai-generated, sdlc])

e2e:
  framework: string         # E2E test framework: playwright, cypress, none (default: none)
  test_dir: string          # Directory for E2E test files (e.g., e2e/tests/)
  base_url: string          # Application base URL for E2E tests (e.g., http://localhost:3000)
  zephyr:
    enabled: boolean        # Whether to create Zephyr test cases in Jira (default: false)
    project_key: string     # Jira project key for Zephyr test cases. Falls back to jira.project_key if not set.
    folder: string          # Zephyr test case folder path (e.g., /Automated/Features)
    labels: string[]        # Default labels for created test cases (e.g., [automated, e2e])

conventions:
  feature_flags: string     # Feature flag system: launchdarkly, flipper, env, none
  ci: string                # CI system: buildkite, github-actions, circleci, jenkins
  branching: string         # Branching model: feature-branch, trunk-based, gitflow
  base_branch: string       # Base branch to cut feature branches from. Default: "main".
                            # The orchestrator runs `git fetch origin <base_branch>` and resets
                            # the local base to `origin/<base_branch>` before creating the
                            # feature branch. Override to "master", "develop", "trunk", etc.
  repos:                    # (Optional) Additional git repository roots to create the feature
                            # branch in, on top of the ones auto-discovered from
                            # `stack.*.source_dirs`, `stack.*.test_dir`, and `e2e.test_dir`.
                            # Useful when the implementation will also touch a shared infra
                            # or docs repo not referenced by stack/* paths.
    - string                # Each entry is an absolute path, or a path relative to the project
                            # root (the directory containing `.sdlc/config.yaml`).

pr:
  # Controls Phase 8a (PR Plan) and Phase 9a (PR Create). When this block is
  # omitted, both phases auto-skip — the pipeline ends at Phase 9 (Jira Sync).
  provider: github          # Currently only "github" is supported. Other values fail-fast at
                            # Phase 9a pre-flight. GitLab / Bitbucket are reserved for v2.
  mcp_server: string        # The MCP server identifier the orchestrator will use for PR-level
                            # operations (e.g., "github-mcp", "github"). MUST already be configured
                            # in the user's MCP environment. The orchestrator verifies reachability
                            # and required tool surface (`create_pull_request`, `get_pull_request`,
                            # `update_pull_request`, `add_issue_comment`) before Phase 9a runs.
  mcp_tool_overrides:       # (Optional) Map of canonical tool names to the names exposed by
                            # the configured MCP, if they differ. Example:
                            #   mcp_tool_overrides:
                            #     create_pr: "createPullRequest"
                            #     get_pr: "getPullRequest"
                            #     update_pr: "updatePullRequest"
                            #     add_comment: "addIssueComment"
    create_pr: string
    get_pr: string
    update_pr: string
    add_comment: string
  max_loc_per_pr: integer   # Hard upper bound for a single PR's total LOC delta (additions +
                            # deletions, from `git diff --numstat`). Default: 400.
                            # The planner emits a one-file warning PR if any single file exceeds
                            # this cap; otherwise no PR exceeds it.
  max_files_per_pr: integer # Hard upper bound for files per PR. Default: 8. Combined with
                            # max_loc_per_pr to target ~30-minute review windows.
  title_template: string    # PR title interpolation. Tokens: {epic}, {task_ids}, {summary}.
                            # The {epic} token's surrounding brackets `[]` are dropped entirely
                            # when no EPIC key is set. Default:
                            #   "[{epic}][{task_ids}] {summary}"
  draft_by_default: boolean # When true, every PR is opened as a draft. Default: false.
  target_branch: string     # The branch every PR slice targets. Default: value of
                            # `conventions.base_branch` (which itself defaults to "main").
                            # Each PR slice is a fresh sub-branch cut off `origin/<target_branch>`
                            # — not off the feature branch. This makes slices independently
                            # mergeable (fan-out model).
  auto_link_jira: boolean   # When true, the PR body cites Jira keys verbatim so Jira's GitHub
                            # integration auto-links them; Phase 9a also belt-and-suspenders
                            # posts a comment on each linked Jira issue with the PR URL.
                            # Default: true. Set false to suppress the Jira comment back-post.
  commit_strategy: string   # How to materialize a slice's commits onto its sub-branch.
                            # "checkout-restore" (default) — one consolidated commit per PR.
                            # "cherry-pick" — replay each touching commit from the feature branch.

models:
  thinking: string          # Model for analysis & planning phases (groom, design, user-flows,
                            # test-plan, task-breakdown, pr-plan). If not set, uses the default model.
  generation: string        # Model for code & documentation generation phases (TDD, scaffold).
                            # If not set, falls back to thinking model.
  review: string            # Model for review phases (review-tdd, review-code, meta-review).
                            # If not set, the orchestrator will ask the user at review time.

artifacts:
  enabled: boolean          # Master switch for the artifacts ledger. Default: false (no behavior change).
                            # When true, the orchestrator offers to push artifacts to a separate GitHub repo
                            # after each phase, the SDLC Sync helper provides list/fetch commands, and a
                            # GitHub Action in the artifacts repo cuts vMAJOR.MINOR.PATCH tags on merge.
  mode: string              # org_wide | per_project | per_team
                            #   org_wide   — single artifacts repo, paths use <project_slug>/<feature-slug>/
                            #   per_project— one artifacts repo per source project, paths skip the project prefix
                            #   per_team   — single artifacts repo per team, paths use <team_slug>/<project_slug>/
                            # Default: org_wide
  repo: string              # Artifacts repo URL (ssh or https). Required when artifacts.enabled is true.
                            # Default (org-wide): git@github.com:highspot/bmad-sdlc-artifacts.git
                            # Example (https):    https://github.com/highspot/bmad-sdlc-artifacts.git
  default_branch: string    # Canonical branch in the artifacts repo (default: main)
  project_slug: string      # Used as path/branch prefix; defaults to project.name kebab-cased
  team_slug: string         # Required only when mode: per_team
  branch_strategy: string   # mirror_source | per_feature_slug
                            #   mirror_source — artifact branch name = "<project_slug>/<source_branch>"
                            #   per_feature_slug — artifact branch name = "<project_slug>/<feature-slug>"
                            # Default: mirror_source
  prompt_after_each_phase: boolean
                            # When true, orchestrator prompts Y/n/later/never after each phase.
                            # When false, falls back to fully automatic push on approve (use for CI).
                            # Default: true
  default_answer: string    # What Enter selects when prompted: Y | n | later | never. Default: Y
  push_on:                  # Used when prompt_after_each_phase is false
    approve: boolean        # Default: true
    request_changes: boolean # Default: true (commits with "wip:" prefix)
    skip: boolean           # Default: true (writes only .meta/approvals/<phase>.yaml)
    stop: boolean           # Default: true
  pr_on_complete: boolean   # Open a PR feature -> default_branch after Phase 9. Default: true.
                            # Always asks Y/n unless prompt_after_each_phase is false.
  auth:
    method: string          # ssh_deploy_key | github_app | pat_env. Default: ssh_deploy_key
    pat_env_var: string     # Env var name holding the PAT (used when method: pat_env). Default: BMAD_ARTIFACTS_TOKEN
    github_app_id_env: string  # Env var name for GitHub App ID (used when method: github_app)
    github_app_key_env: string # Env var name for GitHub App private key path (used when method: github_app)
  approver_identity: string # env | git_config | prompt — how the helper resolves the human approver name/email
                            # for commit attribution. Default: git_config
  attribution:
    bot_name: string        # Co-author name on commits. Default: bmad-sdlc-bot
    bot_email: string       # Co-author email. Default: bmad-sdlc-bot@users.noreply.github.com
  cache_dir: string         # Local cache clone path. Default: ~/.bmad/artifacts-cache

knowledge_base:
  dir: string               # Root directory containing KB files (e.g., knowledge_base/)
  index: string             # Path to the KB index file (e.g., knowledge_base/kb_index.json)
  style_guide: string       # Coding standards and conventions (e.g., knowledge_base/nutella_style_guide.md)
  repo_structure: string    # Repository tree / file map (e.g., knowledge_base/nutella_repo_tree.md)
  patterns:                 # Domain-specific pattern files
    - string                # Each entry is a path to a pattern file (e.g., knowledge_base/patterns_backend_ruby.md)
  phase_mapping:            # Controls which KB files load per phase (optional — defaults below apply if omitted)
    groom:                  # Files loaded during grooming
      - string              # e.g., knowledge_base/fix_knowledge_base.md
    design:
      - string
    user_flows:
      - string
    test_plan:
      - string
    task_breakdown:
      - string
    tdd:
      - string
    code_review:
      - string
    scaffold:
      - string
```

### Knowledge Base Defaults

When `knowledge_base` is configured but `phase_mapping` is omitted, the orchestrator applies these defaults:

| Phase | Default KB Context |
|-------|-------------------|
| **groom** | `style_guide`, `repo_structure`, `index`, `patterns_validation_complete`, `patterns_magma_analytics` |
| **design** | `style_guide`, `repo_structure`, all `patterns` files, `index` |
| **user_flows** | `style_guide`, `repo_structure`, all `patterns` files, `index` |
| **test_plan** | All `patterns` files, `index`, `repo_structure` |
| **task_breakdown** | `style_guide`, `repo_structure`, all `patterns` files, `index` |
| **tdd** | `style_guide`, all `patterns` files, `index` |
| **code_review** | `style_guide`, all `patterns` files, `index` |
| **scaffold** | `style_guide`, `repo_structure`, all `patterns` files, `index` |

Teams can override any of these by providing explicit `phase_mapping` entries.

## Feature Artifact Directory Structure

Each feature gets its own subdirectory under `artifact_dir`:

```
<artifact_dir>/<feature-slug>/
  progress.yaml                        # Phase completion tracking
  feature-spec.md                      # Phase 1 output
  technical-design.md                  # Phase 2 output (canonical, comprehensive)
  design-brief.md                      # Phase 2 output (3–5 page reviewer-friendly summary)
  user-flows.md                        # Phase 3 output
  test-plan.md                         # Phase 4 output
  tasks.md                             # Phase 5 output
  review-tdd.md                        # Phase 6a output (TDD review report)
  review-code.md                       # Phase 8 output (code review report)
  pr-plan.md                           # Phase 8a output (byte-sized PR split plan)
  jira-sync.md                         # Jira sync registry (EPIC, tasks, test cases)
  pr-sync.md                           # Phase 9a output (opened-PR registry)
  manual-test-checklist.md             # Manual test cases (from TDD phase)

  # Per-phase conversation logs (when conversation_capture.enabled: true)
  conversation-groom.md                # Phase 1 conversation
  conversation-ui-mock-wireframe.md    # Phase 1a conversation
  conversation-design.md               # Phase 2 conversation
  conversation-ui-mock-hifi.md         # Phase 2a conversation
  conversation-security-review.md      # Phase 2b conversation
  conversation-user-flows.md           # Phase 3 conversation
  conversation-test-plan.md            # Phase 4 conversation
  conversation-task-breakdown.md       # Phase 5 conversation
  conversation-tdd.md                  # Phase 6 conversation
  conversation-review-tdd.md           # Phase 6a conversation
  conversation-scaffold.md             # Phase 7 conversation
  conversation-review-code.md          # Phase 8 conversation
  conversation-pr-plan.md              # Phase 8a conversation
  conversation-jira-sync.md            # Phase 9 conversation
  conversation-pr-create.md            # Phase 9a conversation
```

Test files (Phase 6) and source files (Phase 7) are written to the project's
actual test and source directories as defined in `stack`.

## Progress Tracking (`progress.yaml`)

```yaml
feature: feature-slug
created: 2026-02-24T00:00:00Z

ui_mock:                         # User-selected sources for the two UI mock phases.
                                 # Set at Setup (and possibly re-confirmed after Groom for
                                 # the wireframe; asked again before Phase 2a for hi-fi).
  wireframe_source: generate     # generate | html | figma | skip
  hifi_source: generate          # generate | html | figma | skip
  html_path: null                # Absolute path when *_source == html (and import_mode == link),
                                 # or relative path under the feature dir when import_mode == copy.
  figma_url: null                # Figma URL when *_source == figma. Stored as-is; no MCP fetch
                                 # required in v1 (downstream phases use whatever Figma MCP is
                                 # installed locally, if any).

stacks:                          # Normalized stack list (orchestrator-populated at Setup).
                                 # Always present even when the config uses the single-stack
                                 # shorthand — that case yields a one-element backends list
                                 # and a one-element frontends list.
  backends:
    - name: api
      language: ruby
      framework: rails
      test_framework: rspec
      source_dirs: [app/]
      test_dir: spec/
  frontends:
    - name: web
      language: typescript
      framework: react
      test_framework: jest
      source_dirs: [web/src/]
      test_dir: web/src/__tests__/

stacks_in_scope:                 # Set by Phase 2 (Design) — the subset of `stacks.*` names
                                 # that this feature actually touches. Downstream phases
                                 # (TDD, Scaffold, Code Review) only iterate over stacks
                                 # listed here. When unset, downstream phases treat every
                                 # configured stack as in-scope.
  - api
  - web

source_control:                  # Populated by the orchestrator (see
                                 # bmad-sda-orchestrate/SKILL.md → "Source Control —
                                 # Branch Determination & Creation").
  branch: feature/HCL-1234-some-feature   # Determined at the start of Phase 2 (design)
  base_branch: main                        # From conventions.base_branch (default: main)
  determined_at: 2026-02-24T00:05:00Z     # When the name was computed
  created_at: null                         # Set during pre-TDD branch creation
  repos:                                   # One entry per git repo touched
    /abs/path/to/repo:
      action: created                      # created | checked_out | renamed | skipped
      branch: feature/HCL-1234-some-feature  # Actual branch checked out (may differ if
                                             # the user picked [R]ename for this repo)
      base_ref: main@a1b2c3d                 # The commit the branch points at
      created_at: 2026-02-24T00:30:00Z
      stacks: [api]                         # Which normalized stacks live in this repo

pr:                              # Resolved `pr:` block from `.sdlc/config.yaml`, populated by
                                 # the Phase 8a pre-flight. Absent when the config has no
                                 # `pr:` block — both Phase 8a and 9a auto-skip in that case.
  resolved_config:               # The fully-defaulted pr: block.
    provider: github
    mcp_server: github-mcp
    max_loc_per_pr: 400
    max_files_per_pr: 8
    title_template: "[{epic}][{task_ids}] {summary}"
    draft_by_default: false
    target_branch: main
    auto_link_jira: true
    commit_strategy: checkout-restore

pr_plan:                         # Phase 8a output (mirrors `pr-plan.md`).
  artifact: pr-plan.md           # Relative to <artifact_dir>/<feature-slug>/
  generated_at: 2026-02-24T05:00:00Z
  prs:                           # Globally numbered list of PR slices.
    - id: PR-01                  # Stable string ID; matches `pr_sync.prs[].id`.
      repo: /abs/path/to/repo    # Absolute repo path (key into source_control.repos)
      target_branch: main        # From pr.resolved_config.target_branch
      sub_branch: feature/HCL-1234-some-feature/pr-01
      stream: A                  # A/B/C/.../misc (from tasks.md grouping)
      stack: api                 # Stack name, or "mixed" if the slice spans stacks
      files:                     # Files in this slice (relative to repo root).
        - app/models/recommendation.rb
        - db/migrate/2026_03_01_create_recommendations.rb
      loc: 312                   # Sum of additions + deletions across `files`.
      related_tasks: [T-001, T-003]
      related_test_cases: [TC-001, TC-002]
      depends_on: []             # List of other PR IDs this slice depends on.
      suggested_title: "[HCL-1234][T-001,T-003] Add recommendations model + migration"
      warnings: []               # e.g., ["oversized-file: db/migrate/2026_..."]

pr_sync:                         # Phase 9a output (mirrors `pr-sync.md`).
  status: pending                # pending | in_progress | completed |
                                 # completed_with_failures | failed | skipped
  started_at: null
  completed_at: null
  prs:                           # One entry per slice from pr_plan.prs. `id` MUST match
                                 # pr_plan.prs[].id 1:1 so the two files stay in lockstep.
    - id: PR-01
      url: null                  # https://github.com/<owner>/<repo>/pull/<n> when opened
      number: null               # PR number from GitHub
      state: null                # null (not attempted) | open | draft | merged | closed
                                 # | skipped (user [S]) | blocked_conflict | push_failed
                                 # | create_failed
      sub_branch: feature/HCL-1234-some-feature/pr-01
      target_branch: main
      repo: /abs/path/to/repo
      commit_strategy: checkout-restore
      created_at: null
      jira_keys_cited: []        # The Jira keys that appear in the PR body/title.
      jira_comment_posted: false # True after Phase 9a Step 6 succeeds.
      error: null                # Non-null when state is *_failed or blocked_conflict.

artifacts:                          # Present only when artifacts.enabled is true
  repo: git@github.com:highspot/bmad-sdlc-artifacts.git
  branch: nutella/feat/feature-slug    # Mirrors source branch by default
  last_pushed_phase: design
  last_pushed_sha: 9e3a1b2
  pending_push_queue:                # Phases the user said "later" for; flushed on next Y
    - user-flows
  session_prompt_disabled: false     # Set true when the user picks "never" for the session
  pr_url: null                       # Populated when sync-artifacts complete opens the PR

phases:
  groom:
    status: completed | in_progress | pending | skipped
    artifact: feature-spec.md
    conversation_artifact: conversation-groom.md   # Omitted when conversation_capture.enabled: false
    completed_at: 2026-02-24T00:00:00Z
    tokens:
      input: 2400
      output: 8500
      model: claude-4-opus        # which model ran this phase
      estimated_cost: "$0.12"
    artifact_commit: 9e3a1b2          # Per-phase pin in artifacts repo (null until pushed)
    push_decision: Y                  # Y | n | later | never | auto (when prompts are off)
    push_decision_at: 2026-02-24T00:01:00Z
  design:
    status: pending
    artifact: technical-design.md        # Canonical engineering spec
    brief_artifact: design-brief.md      # 3–5 page reviewer-friendly distillation (Step 4g)
    conversation_artifact: conversation-design.md
  user-flows:
    status: pending
    artifact: user-flows.md
    conversation_artifact: conversation-user-flows.md
  test-plan:
    status: pending
    artifact: test-plan.md
    conversation_artifact: conversation-test-plan.md
  task-breakdown:
    status: pending
    artifact: tasks.md
    conversation_artifact: conversation-task-breakdown.md
  tdd:
    status: pending
    artifact: null  # files written to project test dirs
    conversation_artifact: conversation-tdd.md
  review-tdd:
    status: pending
    artifact: review-tdd.md
    conversation_artifact: conversation-review-tdd.md
  scaffold:
    status: pending
    artifact: null  # files written to project source dirs
    conversation_artifact: conversation-scaffold.md
  review-code:
    status: pending
    artifact: review-code.md
    conversation_artifact: conversation-review-code.md
  pr-plan:
    status: pending         # pending | completed | skipped
    artifact: pr-plan.md
    conversation_artifact: conversation-pr-plan.md
    pr_count: 0              # Number of slices in pr_plan.prs
  jira-sync:
    status: pending         # pending | completed | skipped
    artifact: jira-sync.md
    conversation_artifact: conversation-jira-sync.md
    epic_key: null           # Set when user provides the EPIC key
    tasks_created: 0         # Count of Jira tasks created
    tests_created: 0         # Count of Zephyr test cases created
    synced_at: null           # Timestamp of last sync
    tasks:                   # T-NNN → Jira-key map (used by Phase 9a for title interpolation).
      T-001: PROJ-456
      T-002: PROJ-457
  pr-create:
    status: pending         # pending | completed | completed_with_failures | skipped | failed
    artifact: pr-sync.md
    conversation_artifact: conversation-pr-create.md
    opened: 0                # PRs in state `open` or `draft`
    skipped: 0               # PRs the user chose [S] for
    failed: 0                # PRs in any failed state (blocked_conflict|push_failed|create_failed)
    completed_at: null
```

> **Note**: When `conversation_capture.enabled: false`, the `conversation_artifact:` keys are omitted entirely from `progress.yaml` (do not initialize them to `null` — the absence of the key is the signal).
