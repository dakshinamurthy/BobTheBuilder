# Progress and Cost Tracking

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

## Token Cost Tracking

After each phase completes, estimate and record the token usage. This provides visibility into the cost of the SDLC pipeline.

**How to estimate:**
1. Count the approximate tokens in all artifacts READ as input for the phase (context tokens)
2. Count the approximate tokens in the artifact PRODUCED by the phase (output tokens)
3. Calculate cost using the phase's model pricing:
   - Input tokens × input price per 1K tokens
   - Output tokens × output price per 1K tokens
4. Use the correct model for pricing: `models.thinking` for phases 1-5, `models.generation` for phases 1a / 2a / 7, `models.review` for phases 2b and 8

**Record in `progress.yaml`** under each phase:

```yaml
phases:
  groom:
    status: completed
    artifact: feature-spec.md
    tokens:
      input: 2400          # approximate context tokens read
      output: 8500          # approximate tokens generated
      model: claude-4-opus
      estimated_cost: $0.12 # (input × rate) + (output × rate)
```

**After all phases complete**, present a cost summary table:

| Phase | Model | Input Tokens | Output Tokens | Est. Cost |
|-------|-------|-------------|--------------|-----------|
| Groom | claude-4-opus | 2,400 | 8,500 | $0.12 |
| Design | claude-4-opus | 12,000 | 15,000 | $0.28 |
| ... | ... | ... | ... | ... |
| **Total** | | **XX,XXX** | **XX,XXX** | **$X.XX** |

This helps teams understand the real cost of AI-assisted feature development and budget accordingly.

## Progress Tracking

Initialize `progress.yaml`:

```yaml
feature: {feature-slug}
created: {timestamp}
jira:
  epic_key: null            # Set when user provides EPIC key
  synced: false             # True after Jira Sync completes
feature_profile:
  ai_driven: null           # Set to true | false by groom Step 3c
  ai_surface: null          # e.g., chat-assistant, RAG, agent, classification
  prompt_artifact: null     # Path to prompt.md when ai_driven is true
  security_callouts: 0      # Count of SC-NNN callouts surfaced by groom Step 3d
stacks:                     # Set during Setup step 6 — normalized from `stack:` in
                            # .sdlc/config.yaml. Always a pair of lists, even when
                            # the source config used the single-stack shorthand.
  backends: []              # Each entry: { name, language, framework, test_framework,
                            #               source_dirs[], test_dir }
  frontends: []             # Same shape.
stacks_in_scope: []         # Set by Phase 2 (design) — list of stack names this feature
                            # touches. When empty, downstream phases default to ALL stacks.
ui_mock:                    # Set during Setup step 7.
  wireframe_source: null    # generate | html | figma | skip
  hifi_source: null         # generate | html | figma | skip — re-asked before Phase 2a
  html_path: null           # When *_source == html
  figma_url: null           # When *_source == figma
source_control:             # Filled in by Source Control — Branch Determination & Creation.
  branch: null              # Set during Phase 2 pre-flight (Stage 1)
  base_branch: null         # From conventions.base_branch (default: main)
  determined_at: null
  created_at: null          # Set when the first repo is successfully branched
  repos: {}                 # One entry per repo, populated during Phase 7 pre-flight (Stage 2).
                            # Each entry includes `stacks: [name, …]` listing which normalized
                            # stacks live in that repo.
pr:                         # Resolved `pr:` config + per-feature overrides. Populated at the
                            # start of Phase 8a (PR Plan) by the orchestrator pre-flight.
  resolved_config: null     # The resolved pr: block from .sdlc/config.yaml after defaults
pr_plan:                    # Populated by Phase 8a.
  artifact: null            # pr-plan.md (relative path)
  generated_at: null
  prs: []                   # List of slice objects — see bob-pr-plan/SKILL.md Step 6.
verify:                     # Set by bob-verify at the end of each Phase 7 run.
  latest_run: null          # run ID; detail in verify/<run-id>/report.md
  ci: null                  # green | red | no_ci, with the run URL
  app_up: null              # true | false
  smoke: null               # pass | fail (step N)
  verified: false           # true only when all three are green in one run
  accepted_red: null        # the user's verbatim reason, when they accept a red gate
evals:                      # Only when ai_driven: true. Detail lives in evals/eval-report.md.
  plan: null                # evals/eval-plan.md once Phase 4a is approved
  baseline_run: null        # run ID of the first run
  latest_run: null
  judge_trusted: {}         # criterion -> true / false from the latest calibration
  release_decision: null    # pass | accepted_gap (with the user's reason, verbatim)
plan_grill:                 # Set after Phase 2 (see Plan Grill — End of Planning).
  status: pending           # pending | completed | skipped
  rounds: 0
  decisions: 0
  edits_applied: 0
  completed_at: null
pr_sync:                    # Populated by Phase 9a.
  status: pending           # pending | in_progress | completed | completed_with_failures | failed | skipped
  prs: []                   # List of opened-PR objects — see bob-pr-create/SKILL.md Step 5.3.
phases:
  groom: { status: pending, artifact: feature-spec.md, conversation_artifact: conversation-groom.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  ui-mock-wireframe: { status: pending, artifact: ui-mock.html, conversation_artifact: conversation-ui-mock-wireframe.md, fidelity: wireframe, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  design: { status: pending, artifact: technical-design.md, conversation_artifact: conversation-design.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  ui-mock-hifi: { status: pending, artifact: ui-mock.html, conversation_artifact: conversation-ui-mock-hifi.md, fidelity: high-fidelity, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  security-review: { status: pending, artifact: security-review.md, conversation_artifact: conversation-security-review.md, callouts_resolved: 0, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  user-flows: { status: pending, artifact: user-flows.md, conversation_artifact: conversation-user-flows.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  test-plan: { status: pending, artifact: test-plan.md, conversation_artifact: conversation-test-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  eval-plan: { status: pending, artifact: evals/eval-plan.md, conversation_artifact: conversation-eval-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }   # skipped when ai_driven: false
  task-breakdown: { status: pending, artifact: tasks.md, conversation_artifact: conversation-task-breakdown.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  implement: { status: pending, artifact: null, conversation_artifact: conversation-implement.md, current_task: null, tasks: {}, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  review-code: { status: pending, artifact: review-code.md, conversation_artifact: conversation-review-code.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  pr-plan: { status: pending, artifact: pr-plan.md, conversation_artifact: conversation-pr-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  jira-sync: { status: pending, artifact: jira-sync.md, conversation_artifact: conversation-jira-sync.md, epic_key: null, tasks_created: 0, tests_created: 0 }
  pr-create: { status: pending, artifact: pr-sync.md, conversation_artifact: conversation-pr-create.md }
```

When `conversation_capture.enabled: false`, omit the `conversation_artifact:` keys entirely from `progress.yaml`. Don't initialize them to `null` — the absence of the key signals the feature is disabled for this run.

The `back_propagation` block is filled in during the **End-of-Phase Protocol Step B** (Back-Propagation Review). Schema:

```yaml
back_propagation:
  reviewed: true                          # set true once the user answers the prompt
  upstream_edits:                         # set when the user picked [Y]
    - artifact: feature-spec.md
      summary: "Add rate-limit constraint discovered during design"
      applied_at: 2026-04-27T19:45:00Z
      stale_phases: [user-flows, test-plan]   # populated if the user marked them stale
  drift_notes:                            # set when the user picked [D]
    - "Design assumes Redis-backed cache; spec is silent. Deferred per user."
```

When a downstream phase is re-entered after being marked `stale_review_needed`, the orchestrator MUST re-run that phase's sandbox with the updated upstream artifact and reset its own `back_propagation` block.

**After groom completes**, the orchestrator updates `feature_profile`:

- `ai_driven` ← the verdict from feature-spec §10
- `ai_surface` ← the AI Surface Kind (or `null` if `ai_driven: false`)
- `prompt_artifact` ← path to `prompt.md` (or `null` if `ai_driven: false`)
- `security_callouts` ← count of `SC-NNN` rows in feature-spec §11c

**After security-review completes**, the orchestrator updates `phases.security-review.callouts_resolved` with the count of groom callouts addressed in the review's findings table.

