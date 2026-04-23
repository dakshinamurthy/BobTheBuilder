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

templates:
  design: string            # Design template style token (COG, ADR, RFC) or path relative to sda.module_path (e.g. templates/cog-technical-design.md)
  spec_evaluation: boolean  # Whether to run spec completeness scoring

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

models:
  thinking: string          # Model for analysis & planning phases (groom, design, user-flows,
                            # test-plan, task-breakdown). If not set, uses the default model.
  generation: string        # Model for code & documentation generation phases (TDD, scaffold).
                            # If not set, falls back to thinking model.
  review: string            # Model for review phases (review-tdd, review-code, meta-review).
                            # If not set, the orchestrator will ask the user at review time.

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
  progress.yaml            # Phase completion tracking
  feature-spec.md          # Phase 1 output
  technical-design.md      # Phase 2 output
  user-flows.md            # Phase 3 output
  test-plan.md             # Phase 4 output
  tasks.md                 # Phase 5 output
  review-tdd.md            # Phase 6a output (TDD review report)
  review-code.md           # Phase 8 output (code review report)
  jira-sync.md             # Jira sync registry (EPIC, tasks, test cases)
  manual-test-checklist.md # Manual test cases (from TDD phase)
```

Test files (Phase 6) and source files (Phase 7) are written to the project's
actual test and source directories as defined in `stack`.

## Progress Tracking (`progress.yaml`)

```yaml
feature: feature-slug
created: 2026-02-24T00:00:00Z
phases:
  groom:
    status: completed | in_progress | pending | skipped
    artifact: feature-spec.md
    completed_at: 2026-02-24T00:00:00Z
    tokens:
      input: 2400
      output: 8500
      model: claude-4-opus        # which model ran this phase
      estimated_cost: "$0.12"
  design:
    status: pending
    artifact: technical-design.md
  user-flows:
    status: pending
    artifact: user-flows.md
  test-plan:
    status: pending
    artifact: test-plan.md
  task-breakdown:
    status: pending
    artifact: tasks.md
  tdd:
    status: pending
    artifact: null  # files written to project test dirs
  review-tdd:
    status: pending
    artifact: review-tdd.md
  scaffold:
    status: pending
    artifact: null  # files written to project source dirs
  review-code:
    status: pending
    artifact: review-code.md
  jira-sync:
    status: pending         # pending | completed | skipped
    artifact: jira-sync.md
    epic_key: null           # Set when user provides the EPIC key
    tasks_created: 0         # Count of Jira tasks created
    tests_created: 0         # Count of Zephyr test cases created
    synced_at: null           # Timestamp of last sync
```
