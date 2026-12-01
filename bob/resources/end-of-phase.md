# End-of-Phase Protocol

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

**This protocol runs after every phase that produced or modified an artifact** (every phase). `ship` (open PRs) is the terminal phase — Step C (plan checkpoint) does not run after it, but Step A (persist) and Step B (back-prop, scoped to `tasks.md` if a slice failed for reasons traceable upstream) still do.

The protocol has two mandatory checkpoints between consecutive phases:

1. **Back-Propagation Review** — explicitly ask the user whether anything in the just-completed phase implies updates to upstream artifacts. Never modify upstream artifacts silently.
2. **Plan checkpoint** — before the next phase runs, the user reviews and confirms its plan in chat.

### Step A. Persist phase outcome

1. Update `progress.yaml`:

   ```yaml
   phases:
     <phase>:
       status: completed                    # or skipped, if user picked Skip
       artifact: <path>
       completed_at: <ISO timestamp>
       tokens: { ... }                      # from Step 7
       definition_of_done: { ... }          # set by the user; result from loop step 7 (see templates/definition-of-done.md)
       artifact_versions: { <file>: <sha256> }  # pinned on Approve; see progress-and-costs.md → Artifact Versions
   ```

2. **When conversation capture is enabled**, append a `phase_end` entry to `conversation-<phase>.md` as the final action of Step A. The body summarizes:

   ```
   Status: <completed|skipped|stale_review_needed>.
   Artefact: <relative-path-or-N/A> (<line-count> lines).
   Tokens: input <N>, output <N>. Model: <model-id>. Est cost: $<X.XX>.
   ```

   For a `Skip` outcome, write `Status: skipped` and omit the tokens line. The `phase_end` entry is always the last entry written by either writer for that phase run.

### Step B. Back-Propagation Review (explicit, never automatic)

In moderate or aggressive mode the orchestrator may answer **[N] no upstream impact** itself when the phase's report raised no spec, design or ADR question; any other answer, and every edit, goes to the user (`autonomy.md` §4).


After each phase that produced or modified an artifact, **the orchestrator must explicitly prompt the user** about back-propagation. Show the user a structured prompt — do not skip this even if the phase appears to have been a clean refinement of the spec.

For every phase after `spec`, the upstream-artifact set is every artifact an earlier phase wrote (the phase order is in `../SKILL.md`). Common cases worth surfacing:

| Phase that just ran | Common upstream impact to ask about |
|---------------------|-------------------------------------|
| `design` | Constraints, NFRs, or scope details discovered during design that the **feature spec** does not state. |
| `security` | Mitigations or hardening rules that should be lifted into **feature spec §11** as accepted callout resolutions, or into **technical design** as binding constraints. AI-driven features: prompt edits to be lifted into `prompt.md`. |
| `plan` (user flows) | Error states or branches that the **feature spec** did not enumerate. |
| `plan` (test plan) | Edge cases or boundary conditions that the **feature spec** / **technical design** assumed away. |
| `eval-plan` | Quality criteria the **feature spec** never stated, or output-contract gaps in **prompt.md** / **technical design**. |
| `plan` (tasks) | Risks, dependencies, or sequencing constraints that the **technical design** glossed over. |
| `build` | Contract-level inconsistencies in the **technical design** revealed by writing tests against it, implementation realities that contradict it (e.g., chosen library APIs differ from the design's pseudo-code), and tasks in **tasks.md** that turned out mis-sliced or mis-blocked. |
| `review` | Reviewer-flagged design or spec contradictions surfaced by the implementation. |
| `ship` (plan PRs) | A planning constraint discovered during the split (e.g., a file actually belongs to a different task than `tasks.md` claims, or a cross-PR dependency hints that two tasks should have been merged into one). Back-prop targets are **tasks.md** and, rarely, **technical-design.md**. |

For `spec` there is no upstream artifact yet — skip Step B.

Present this prompt verbatim (substitute `<phase>` and the upstream list):

```
End of <phase>. Quick back-propagation check:

Did anything you decided / discovered in <phase> imply updates to:
  - feature-spec.md
  - technical-design.md
  - <other upstream artifacts as applicable>
  - prompt.md (AI-driven only)

Options:
  [N] No upstream impact. Proceed.
  [Y] Yes — list the upstream changes to make.
  [D] Defer — record as accepted drift (no edits, no rerun).
  [V] View diff of <phase>'s artifact since last approval before deciding.
```

Branch (in every branch below, **when conversation capture is enabled**, append a single `back_prop_decision` entry to this phase's `conversation-<phase>.md` capturing the chosen letter — `Decision: N` / `Decision: Y` / `Decision: D` / `Decision: V` — before continuing the branch's specific actions):

- **[N]** Record `back_propagation.reviewed: true, decisions: []` in `progress.yaml` and continue to Step C.
- **[Y]** Have the user enumerate (or have the agent propose, but never apply unilaterally) the specific edits per upstream artifact. Show a unified diff and require explicit approval per file. After applying:
  1. Record each edit under `back_propagation.upstream_edits` in `progress.yaml`. **When conversation capture is enabled**, also append one `back_prop_edit` entry per applied edit to this phase's `conversation-<phase>.md` — body lists the artefact path, the edit summary, and any `stale_phases:` populated in step 3 below.
  2. Find every completed downstream phase that reads any modified artifact, using the input lists in `context.md`. For each one, note which of the modified artifacts it reads.

  3. Ask the user, one prompt:

     ```
     The following completed phases consumed the previous version of <artifact>:
       - <phase-1>   (reads: <files>)
       - <phase-2>   (reads: <files>)

     Mark them stale (re-run when we next reach them), or leave as-is?
       [A] Mark all stale
       [S] Mark a subset (you pick)
       [N] Leave all as-is — accept the drift
     ```

     Honor the answer in `progress.yaml`: set `status: stale_review_needed` for the phases the user marked stale; leave the others' `status: completed` unchanged. Record the chosen stale phases inside the matching `back_propagation.upstream_edits` entry under `stale_phases:`.

  4. When a stale phase later re-runs (because the user accepted the next-phase plan or chose to address it first), Step A sets its status back to `completed`.
- **[D]** Append a one-line note to `back_propagation.drift_notes` describing what was deferred, then continue. Drift notes are never silent — always shown back to the user at pipeline completion. **When conversation capture is enabled**, also append a `drift_note` entry to this phase's `conversation-<phase>.md` containing the same one-line note (verbatim).
- **[V]** Show the diff (or summary if no prior version exists), then re-prompt with `[N]/[Y]/[D]`. The `[V]` decision itself is logged as a `back_prop_decision` entry; the eventual N/Y/D answer is logged as a SECOND `back_prop_decision` entry. Both stay in the file — the `[V]` entry documents that the user chose to inspect first.

The orchestrator must not apply any upstream edits without an explicit user [Y] choice and per-edit approval. Tech-spec → feature-spec back-propagation is always proposal-only; implementation choices never silently rewrite product requirements.

### Step C. Plan checkpoint (before the next phase runs)

Before starting the next phase, stop and agree its plan with the user in chat (in moderate or aggressive mode the orchestrator may confirm it itself when the next phase's definition of done is already recorded; `autonomy.md`). Make no file changes and start no phase until they confirm. This works the same in Claude Code and Codex; nothing depends on an IDE mode.

1. Say the current phase is finished and the next one is waiting on their confirmation.
2. Present a concise plan for the next phase containing exactly:
   - **Phase**: its name.
   - **Skill**: `bob-<phase>` and the path to its `SKILL.md`.
   - **Model**: which of `models.thinking` / `models.generation` / `models.review` will be used.
   - **Inputs**: the artifacts that will be passed to the sandbox (the skill manifest's `inputs`).
   - **Output**: the artifact the sandbox will write and where.
   - **Approval gate**: reminder that the phase will end with the standard Approve / Request Changes / Skip / Stop prompt.
   - **Run, defer or skip** (deferrable phases only): ask first, per `deferrable-phases.md` §1; on Defer or Skip, record it and plan the following phase instead.
   - **Definition of done**: ask the user what has to be true for them to accept the next phase, per `templates/definition-of-done.md` §1 (show the team default from `definition_of_done.<phase>` in config, if any, for them to accept or edit). Record it in `progress.yaml.phases.<next-phase>.definition_of_done`. The plan is not confirmed until the DoD is.
   - **Stale phases** (if any from Step B): list any phases marked `stale_review_needed` and confirm whether the user wants to re-run them now or continue with the natural order.
   - **Source control** (only when the next phase is `design` or `build`): include the relevant stage of `resources/source-control.md` in the plan:
     - Before `design`: show the computed `proposed_branch_name`, the resolved `base_branch`, and the discovered `repositories[]`. Let the user override the name, the base, or the repo list before the design sandbox runs.
     - Before `build`: if `verify.launch.command` (and its ready check and base URL) aren't in config, ask the user for them now and save them with their approval; they're needed to verify the prototype. Never construct a launch command yourself. Also show the locked `source_control.branch` from `progress.yaml`, the `base_branch`, and the repos that will be branched. Warn the user that the next thing to run is `git fetch` + `git checkout -b` in each repo (Stage 2). This is the user's last chance to back out before any repo state is touched.
3. Wait for the user to:
   - Confirm the plan (proceed to next phase), or
   - Request changes to the plan (refine the inputs / model / scope and re-present), or
   - Stop (pipeline halts; resume later from `progress.yaml`).
4. When the user confirms, start the next phase from step 1 of the Phase Loop.

5. **When conversation capture is enabled**, append a `plan_mode` entry capturing the plan checkpoint discussion. This entry goes into the **NEXT phase's** `conversation-<next-phase>.md` (NOT the just-completed phase's file), because the discussion concerns the upcoming phase. The body summarizes:

   - What the user reviewed (phase, skill, model, inputs, output).
   - Whether the user confirmed as-is, requested refinements (and which), or asked to re-order (e.g., re-run a stale phase first).
   - Any change to what the next phase will consume relative to its manifest's `inputs`.

   Append this entry BEFORE the next phase's `phase_start` entry. The `plan_mode` entry is therefore typically the first or second entry in the next phase's conversation file (the first being a possible carry-over `user_input` if the user supplied free-text guidance during plan mode that should be preserved as direct input rather than discussion summary).

If the user-approved plan modifies what the next phase consumes (e.g., they said "skip the high-fi mock", or "re-run user-flows first"), update `progress.yaml` to reflect that ordering before proceeding.

### Resume across sessions

If the user resumes the pipeline in a later session and `progress.yaml` shows the most recent completed phase has a `back_propagation.reviewed: false` (or unset), the orchestrator must run **Step B** for that phase before launching anything new — back-propagation is a one-time gate that cannot be skipped by quitting and resuming. Step C also runs unconditionally at every resume that has a "next" phase.

## Stale Phases

A phase is also stale when an input it read no longer matches the approved version: its `inputs_read` hash differs from the producing phase's current `artifact_versions` (progress-and-costs.md → Artifact Versions). The plan checkpoint lists these with the others.


When Step B applies an upstream edit, the completed downstream phases that read the edited artifact may no longer match it. The orchestrator lists them and the user decides which to mark **stale**. This is the forward companion to back-propagation: backward edits are proposal-only and human-approved, and their forward impact is surfaced, never acted on automatically.

A phase's status in `progress.yaml.phases.<phase>.status` is one of:

- **`completed`** — the phase ran and nothing it reads has been edited since (or the user accepted the edit as-is).
- **`stale_review_needed`** — the user marked it stale after an upstream edit. The orchestrator must re-prompt the user before the next phase runs. Re-running the phase sets it back to `completed`.
- **`pending` / `skipped` / `in_progress`** — unchanged by this.

Conversation files (`conversation-<phase>.md`), `.sdlc/config.yaml` and source/test trees never make a phase stale. Edits made outside the orchestrator are not detected; if the user says they edited an artifact by hand, treat it as a Step B `[Y]` edit and run steps 2–3 for it.

The orchestrator must not re-run stale phases without user confirmation. It lists; the user decides.
