# SDLC Config Schema Reference

The `.sdlc/config.yaml` file configures the SDLC automation pipeline for a specific project.

## Schema

```yaml
project:
  name: string              # Project name (used in artifact headers)
  artifact_dir: string      # Root directory for SDLC artifacts (default: .sdlc)

bob:
  module_path: string       # Absolute or relative path to the BoB folder (the one containing bob/).
                            # Older configs name this block `sda:`; it is read the same way.
                            # Required when BoB is NOT installed inside the target project.
                            # All skill and template paths are resolved relative to this path.
                            # Examples:
                            #   - /Users/me/tools/bob                 (absolute)
                            #   - ../bob                              (relative to project root)
                            #   - ./bob                               (if copied into the project)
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
  # Multi-stack form (use this for monorepos / polyglot workspaces
  # with several backend services and/or frontend apps, each with their
  # own language and test framework).
  #
  # Rules:
  #   * A config must use either the single-stack shorthand above OR the
  #     list form below for each role — never both `stack.backend` and
  #     `stack.backends`, and never both `stack.frontend` and
  #     `stack.frontends`. You MAY mix: single backend + multiple
  #     frontends, or vice versa.
  #   * Every entry in `backends:` / `frontends:` must have a unique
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

exposure: personal          # Who can reach the app: personal (only you) | shared (people you invite) | public.
                            # personal: the `security` phase and threat modelling are skipped unless you ask;
                            # cheap automated guards (render user content as text, lint limits, CI checks) still run.
                            # shared or public: `security` is offered as a deferrable phase as usual.
                            # Default: shared, so an unset value never skips security silently.

autonomy:                   # Optional; who answers human gates (bob/resources/autonomy.md)
  mode: conservative        # conservative (user answers all) | moderate (agent when clear, user when ambiguous) | aggressive (agent decides yes/no)

phase_policy:               # Optional; per deferrable phase: ask (default) | run | defer
  security: ask
  eval-plan: ask
  verify: ask
  review: ask

code_limits:                # Optional; overrides templates/readable-code.md §1 defaults
  function_lines: 40
  file_lines: 300
  nesting: 3
  complexity: 10
  params: 4

architecture:               # Optional; project-wide records (templates/architecture-records.md)
  adr_dir: string           # default docs/adr/
  map: string               # default docs/architecture.md

templates:
  design: string            # Optional design template path relative to bob.module_path (e.g. templates/design-template.md).
                            # Omit to use bob-design/templates/technical-design.md.
  spec_evaluation: boolean  # Whether to run spec completeness scoring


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
                            # See `bob/SKILL.md` § Conversation Capture and
                            # `templates/conversation-protocol.md` for the full format spec.

github:                     # Optional GitHub Issues sync (`ship` (issues)). Uses the GitHub MCP in pr.mcp_server, or the gh CLI.
  repo: string              # owner/name. Default: parsed from the origin remote of the first repo.
  parent_issue: integer     # Existing issue for the feature; when unset, `ship` (issues) creates "Feature: <name>".
  milestone: string         # Optional milestone applied to every created issue
  labels: string[]          # Labels for created issues (default: [bob])
  project: integer          # Optional GitHub Project number to add issues to
  test_case_issues: boolean # Also create one issue per E2E case, labelled test-case (default: false)
  comment_on_issues: boolean # `ship` (open PRs) comments each PR URL on the issues it closes (default: false;
                            # PR bodies already say "Closes #N", which links and closes them)

e2e:
  framework: string         # E2E test framework: playwright, cypress, none (default: none)
  test_dir: string          # Directory for E2E test files (e.g., e2e/tests/)
  base_url: string          # Application base URL for E2E tests (e.g., http://localhost:3000)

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
  # Controls `ship` (plan PRs) and `ship` (open PRs). When this block is
  # omitted, both phases auto-skip.
  provider: github          # Currently only "github" is supported. Other values fail-fast at
                            # `ship` (open PRs) pre-flight. GitLab / Bitbucket are reserved for v2.
  mcp_server: string        # The MCP server identifier the orchestrator will use for PR-level
                            # operations (e.g., "github-mcp", "github"). must already be configured
                            # in the user's MCP environment. The orchestrator verifies reachability
                            # and required tool surface (`create_pull_request`, `get_pull_request`,
                            # `update_pull_request`, `add_issue_comment`) before `ship` (open PRs) runs.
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
  title_template: string    # PR title interpolation. Tokens: {summary}, {task_ids}, {issues}.
                            # {issues} is the task issue numbers (#45, #46) when `ship` (issues) ran,
                            # otherwise the T-NNN IDs. Default: "{summary} ({issues})"
  draft_by_default: boolean # When true, every PR is opened as a draft. Default: false.
  target_branch: string     # The branch every PR slice targets. Default: value of
                            # `conventions.base_branch` (which itself defaults to "main").
                            # Each PR slice is a fresh sub-branch cut off `origin/<target_branch>`
                            # — not off the feature branch. This makes slices independently
                            # mergeable (fan-out model).
  commit_strategy: string   # How to materialize a slice's commits onto its sub-branch.
                            # "checkout-restore" (default) — one consolidated commit per PR.
                            # "cherry-pick" — replay each touching commit from the feature branch.

models:
  thinking: string          # Model for analysis & planning phases (spec, design, user-flows,
                            # test-plan, task-breakdown, pr-plan). If not set, uses the default model.
  generation: string        # Model for code & documentation generation phases (implement).
                            # If not set, falls back to thinking model.
  review: string            # Model for review phases (security-review, review-code, meta-review).
                            # If not set, the orchestrator will ask the user at review time.

definition_of_done:         # Optional team defaults, written by people (never generated).
                            # Shown to the user at each phase's plan checkpoint to accept or
                            # edit; the user's confirmed version is what counts. Keys are phase ids.
  spec:                    # e.g.
    - "Product owner has signed off on scope and out-of-scope"
    - "Every P0 requirement has a Given/When/Then criterion"
  implement:                # Applies to every task in `build`.
    - "Lint and type check clean"
    - "Slice demoed on a local build"

verify:                     # Prototype verification (bob-verify). Every value here comes from the user.
  launch:
    command: string         # Exact command that starts the app, e.g. "docker compose up web" or "bin/dev".
                            # Supplied by the user; BoB runs it as given and never constructs one.
    cwd: string             # Directory to run it from (default: project root)
    ready_check: string     # URL returning 2xx (e.g. http://localhost:3000/health) or a log line to wait for
    timeout_seconds: number # Startup timeout (default: 120)
    stop_command: string    # Optional; otherwise BoB stops the process it started
  base_url: string          # Where the smoke flow points: local or a user-named test environment, never production
  smoke:
    path: string            # Smoke test location (default: <e2e test dir>/smoke/<feature-slug>)
    command: string         # Optional command to run it (default: the project's E2E runner on that path)
  ci:
    provider: string        # github_actions (default) | other
    status_command: string  # For other CI: command that prints the status of a commit's checks
    required_checks: string[]  # Optional; default: every check on the commit
    timeout_minutes: number # How long to wait for CI (default: 30)
    auto_push: boolean      # true lets BoB push the feature branch to trigger CI without asking (default: false)
  per_task: boolean         # Also verify after each approved task, not only at the end of `build` (default: false)

evals:                      # Optional team defaults for AI features, written by people. Shown to the user in
                            # `eval-plan` to accept or edit; the eval plan's user-confirmed values are what count.
  judged_min_mean: number   # e.g. 4.0 on a 1–5 scale
  deterministic_min_pass: number   # e.g. 1.0 (100%) for contract and safety checks
  max_drop_from_baseline: number   # e.g. 0.2 points
  min_agreement_within_one: number # judge vs humans, e.g. 0.9
  min_kappa: number         # e.g. 0.6 (used once 30+ cases are scored)
  holdout_share: number     # e.g. 0.3
  hitl_sample_share: number # share of passing cases re-scored by people each run, e.g. 0.15


knowledge_base:
  dir: string               # Root directory containing KB files (e.g., knowledge_base/)
  index: string             # Path to the KB index file (e.g., knowledge_base/kb_index.json)
  style_guide: string       # Coding standards and conventions (e.g., knowledge_base/style_guide.md)
  repo_structure: string    # Repository tree / file map (e.g., knowledge_base/repo_tree.md)
  patterns:                 # Domain-specific pattern files
    - string                # Each entry is a path to a pattern file (e.g., knowledge_base/patterns_backend_ruby.md)
  phase_mapping:            # Optional: pin exact KB files for a phase instead of index-based loading.
                            # Keys are phase names: spec, design, security, plan, eval-plan, build, verify, review, ship.
                            # Older keys are read as: groom → spec; user_flows / test_plan / task_breakdown → plan;
                            # implement / scaffold / tdd → build; code_review → review.
    spec:
      - string              # e.g., knowledge_base/fix_knowledge_base.md
    build:
      - string
```

### Knowledge Base Loading

Without `phase_mapping`, each phase loads the `index`, the `style_guide`, and the pattern files the index ties to the code areas the work touches (see `templates/phase-contract.md` §5). `phase_mapping` is an optional override that pins exact files for a phase.

Keep the knowledge base to what the code, linters and config can't tell an agent: unwritten conventions, the reasons behind choices, gotchas, past bugs and their fixes, and documented limits. A copy of something the agent can look up (a repo tree, rules a linter enforces) goes stale and misleads.

## Feature Artifact Folder and `progress.yaml`

What each phase writes is listed in its skill's `manifest.json` `outputs`. The `progress.yaml` schema lives in one place: [progress-and-costs.md](progress-and-costs.md).
