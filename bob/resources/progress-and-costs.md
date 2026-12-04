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
4. Use the correct model for pricing: the model each phase's manifest names (`thinking`, `generation` or `review`)

**Record in `progress.yaml`** under each phase:

```yaml
phases:
  spec:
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
| Spec | claude-4-opus | 2,400 | 8,500 | $0.12 |
| Design | claude-4-opus | 12,000 | 15,000 | $0.28 |
| ... | ... | ... | ... | ... |
| **Total** | | **XX,XXX** | **XX,XXX** | **$X.XX** |

This helps teams understand the real cost of AI-assisted feature development and budget accordingly.

## Progress Tracking

Initialize `progress.yaml`:

```yaml
feature: {feature-slug}
created: {timestamp}
feature_profile:
  ai_driven: null           # Set to true | false by spec Step 5
  ai_surface: null          # e.g., chat-assistant, RAG, agent, classification
  prompt_artifact: null     # Path to prompt.md when ai_driven is true
  security_callouts: 0      # Count of SC-NNN callouts surfaced by spec Step 7
stacks:                     # Set during Setup step 6 — normalized from `stack:` in
                            # .sdlc/config.yaml. Always a pair of lists, even when
                            # the source config used the single-stack shorthand.
  backends: []              # Each entry: { name, language, framework, test_framework,
                            #               source_dirs[], test_dir }
  frontends: []             # Same shape.
stacks_in_scope: []         # Set by `design` — list of stack names this feature
                            # touches. When empty, downstream phases default to ALL stacks.
source_control:             # Filled in by Source Control — Branch Determination & Creation.
  branch: null              # Set during `design` pre-flight (Stage 1)
  base_branch: null         # From conventions.base_branch (default: main)
  determined_at: null
  created_at: null          # Set when the first repo is successfully branched
  repos: {}                 # One entry per repo, populated during `build` pre-flight (Stage 2).
                            # Each entry includes `stacks: [name, …]` listing which normalized
                            # stacks live in that repo.
pr:                         # Resolved `pr:` config + per-feature overrides. Populated at the
                            # start of `ship` (plan PRs) by the orchestrator pre-flight.
  resolved_config: null     # The resolved pr: block from .sdlc/config.yaml after defaults
pr_plan:                    # Populated by `ship` (plan PRs).
  artifact: null            # pr-plan.md (relative path)
  generated_at: null
  prs: []                   # List of slice objects — see bob-ship/references/plan-prs.md Step 6.
verify:                     # Set by bob-verify at the end of each `build` run.
  latest_run: null          # run ID; detail in verify/<run-id>/report.md
  ci: null                  # green | red | no_ci, with the run URL
  app_up: null              # true | false
  smoke: null               # pass | fail (step N)
  verified: false           # true only when all three are green in one run
  accepted_red: null        # the user's verbatim reason, when they accept a red gate
evals:                      # Only when ai_driven: true. Detail lives in evals/eval-report.md.
  plan: null                # evals/eval-plan.md once `eval-plan` is approved
  baseline_run: null        # run ID of the first run
  latest_run: null
  judge_trusted: {}         # criterion -> true / false from the latest calibration
  release_decision: null    # pass | accepted_gap (with the user's reason, verbatim)
pr_sync:                    # Populated by `ship` (open PRs, then merge).
  status: pending           # pending | in_progress | completed | completed_with_failures | failed | skipped
  prs: []                   # One object per PR: opened in bob-ship/references/open-prs.md Step 5.3, merge fields added by merge.md Step 5.
phases:
  spec: { status: pending, artifact: feature-spec.md, conversation_artifact: conversation-spec.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  design: { status: pending, artifact: technical-design.md, grill: { status: pending, rounds: 0, decisions: 0, skip_reason: null }, conversation_artifact: conversation-design.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  security: { status: pending, artifact: security-review.md, conversation_artifact: conversation-security.md, callouts_resolved: 0, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  plan: { status: pending, artifacts: [user-flows.md, test-plan.md, tasks.md], conversation_artifact: conversation-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  eval-plan: { status: pending, artifact: evals/eval-plan.md, conversation_artifact: conversation-eval-plan.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }   # skipped when ai_driven: false
  build: { status: pending, artifact: null, conversation_artifact: conversation-build.md, current_task: null, tasks: {}, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  verify: { status: pending, artifact: verify/, conversation_artifact: conversation-verify.md }
  review: { status: pending, artifact: review-code.md, conversation_artifact: conversation-review.md, back_propagation: { reviewed: false, upstream_edits: [], drift_notes: [] } }
  ship: { status: pending, artifacts: [pr-plan.md, issue-sync.md, pr-sync.md], conversation_artifact: conversation-ship.md, issues: { parent: null, tasks: {} } }   # optional
```

When `conversation_capture.enabled: false`, omit the `conversation_artifact:` keys entirely from `progress.yaml`. Don't initialize them to `null` — the absence of the key signals the feature is disabled for this run.

The `back_propagation` block is filled in during the **Step B of `end-of-phase.md`** (Back-Propagation Review). Schema:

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

**After spec completes**, the orchestrator updates `feature_profile`:

- `ai_driven` ← the verdict from feature-spec §10
- `ai_surface` ← the AI Surface Kind (or `null` if `ai_driven: false`)
- `prompt_artifact` ← path to `prompt.md` (or `null` if `ai_driven: false`)
- `security_callouts` ← count of `SC-NNN` rows in feature-spec §11c

**After security completes**, the orchestrator updates `phases.security.callouts_resolved` with the count of spec callouts addressed in the review's findings table.

## Artifact Versions

Every phase builds on the **approved** version of earlier artifacts, never a draft or a copy that changed afterwards. `progress.yaml` pins each one:

```yaml
phases:
  spec:
    artifact_versions:              # written on Approve, one entry per output file
      feature-spec.md: 3f9a1c…      # sha256 of the file content
  design:
    inputs_read:                    # written when the phase starts, one entry per input artifact
      feature-spec.md: 3f9a1c…
```

1. **Pin on approval.** When the user approves a phase, hash each artifact it wrote into `artifact_versions`. An upstream edit applied through back-propagation re-pins the edited file.
2. **Check before every phase.** Hash each input artifact and compare it with the pinned value. On a mismatch, stop before the phase starts: tell the user which file changed since approval, show the change when version control has it, and ask them to **[R] re-approve** the edit (re-pin it, then mark the phases that read it stale) or **[U] undo** it. Never pass an unpinned version to a phase.
3. **Record what was read.** Write the hashes passed into the phase as `inputs_read`. A completed phase whose `inputs_read` no longer matches the current pins is stale and is listed at the next plan checkpoint.

`config.yaml`, conversation logs and source or test files are not pinned.


**Autonomy and loops.** Two top-level keys sit beside `phases:`:

- `autonomy_log`: a list, one entry per delegated call. Arbiter entries use the shape in `bob-arbiter/SKILL.md` Step 4; set `answered: <timestamp>` once the user decides an `outside` verdict.
- `loops`: a map of loop id to its record (`loops.md` §4).
