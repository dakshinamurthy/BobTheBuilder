# Conversation Capture

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

When `conversation_capture.enabled: true` in `.sdlc/config.yaml` (the default), every user-facing exchange during the run is captured as a per-phase conversation log under `{artifact_dir}/{feature-slug}/conversation-<phase>.md`. The conversation log is a **record of the run, not an input to the run** — downstream phases never read it, and editing it never makes a phase stale.

### Files

One file per phase, named to match the `progress.yaml` phase key:

| Phase | Conversation file |
|---|---|
| Phase 1 — Groom | `conversation-groom.md` |
| Phase 1a — UI Mock Wireframe | `conversation-ui-mock-wireframe.md` |
| Phase 2 — Technical Design | `conversation-design.md` |
| Phase 2a — UI Mock High-Fidelity | `conversation-ui-mock-hifi.md` |
| Phase 2b — Security Review | `conversation-security-review.md` |
| Phase 3 — User Flows | `conversation-user-flows.md` |
| Phase 4 — Test Plan | `conversation-test-plan.md` |
| Phase 5 — Task Breakdown | `conversation-task-breakdown.md` |
| Phase 7 — Implement | `conversation-implement.md` |
| Phase 8 — Review Code | `conversation-review-code.md` |
| Phase 8a — PR Plan | `conversation-pr-plan.md` |
| Phase 9 — Jira Sync | `conversation-jira-sync.md` |
| Phase 9a — PR Create | `conversation-pr-create.md` |

### Format

The full entry-format spec, event-type registry, writer-rules table, append-only invariant, and a worked example live in `{bob.module_path}/templates/conversation-protocol.md`. Read it once. Treat it as authoritative.

### Writer split

Two writers cooperate. They never write concurrently — the pipeline is sequential, so each takes the file in turn.

| Writer | Owns these event types |
|---|---|
| Orchestrator | `phase_start`, `plan_mode`, `definition_of_done`, `user_input`, `grill`, `dod_check`, `approval`, `change_request`, `back_prop_decision`, `back_prop_edit`, `drift_note`, `phase_end` |
| Subagent (in-sandbox phase agent) | `subagent_question`, `user_answer`, `subagent_summary` |

The User is a **speaker** in many entries, but never the physical writer. Every entry is appended by either the orchestrator or the subagent.

### Subagent-side protocol injection (mandatory)

For the subagent to write its own three event types, it must be told where the file is and how to append. The orchestrator MUST inject the subagent-side directive — the verbatim block reproduced below — into every sandbox prompt for every phase, immediately after the skill instructions and before prior artefacts (see **What to Pass to Each Sandbox** → bullet 6).

> ## Conversation Capture
>
> A per-phase conversation log lives at `<absolute-path-to-conversation-<phase>.md>`. It is append-only.
>
> While running this phase you MUST:
>
> 1. Append a `subagent_question` entry to the conversation log every time you ask the user a clarifying question. Append the entry IMMEDIATELY before you surface the question to the user (i.e., before the user sees it), so the log faithfully captures the question even if the user does not answer.
> 2. Append a `user_answer` entry capturing the user's verbatim reply, IMMEDIATELY after the user answers and before you act on the answer. Use a `>` blockquote for the verbatim reply.
> 3. Append a single `subagent_summary` entry as your final action before returning control. The summary describes what artefact was produced, line count, key decisions made, and any open items left for the next phase.
>
> Use the entry format from `templates/conversation-protocol.md`: H2 heading `## <ISO-UTC-timestamp> · Subagent (<phase-key>) · <event-type>`, body in markdown, separated from neighbours by `---`.
>
> Do NOT modify any entry written before you, and do NOT touch entries with speaker `User` or `Orchestrator`. Append-only.
>
> Use `<phase-key>` literally — for the design phase use `Subagent (design)`, for security-review use `Subagent (security-review)`, etc.

The orchestrator substitutes the actual absolute path of the phase's conversation file before injecting.

### Disabled mode

When `conversation_capture.enabled: false`:

- Skip step 5's conversation-file initialization.
- Do NOT inject the subagent-side directive into sandbox prompts.
- Do NOT include `conversation_artifact:` keys in `progress.yaml`.
- Do NOT write any orchestrator-owned entries.

The feature is invisible end-to-end. There is no half-on state.

## Files created at Setup

If `conversation_capture.enabled` is `true` in `.sdlc/config.yaml` (the default), ALSO initialize a per-phase conversation file for every phase listed in **Phases**:

```
{artifact_dir}/{feature-slug}/conversation-groom.md
{artifact_dir}/{feature-slug}/conversation-ui-mock-wireframe.md
{artifact_dir}/{feature-slug}/conversation-design.md
{artifact_dir}/{feature-slug}/conversation-ui-mock-hifi.md
{artifact_dir}/{feature-slug}/conversation-security-review.md
{artifact_dir}/{feature-slug}/conversation-user-flows.md
{artifact_dir}/{feature-slug}/conversation-test-plan.md
{artifact_dir}/{feature-slug}/conversation-eval-plan.md        # only when ai_driven: true
{artifact_dir}/{feature-slug}/conversation-task-breakdown.md
{artifact_dir}/{feature-slug}/conversation-implement.md
{artifact_dir}/{feature-slug}/conversation-review-code.md
{artifact_dir}/{feature-slug}/conversation-pr-plan.md
{artifact_dir}/{feature-slug}/conversation-jira-sync.md
{artifact_dir}/{feature-slug}/conversation-pr-create.md
```

Each is initialized from `{bob.module_path}/templates/conversation.md` with the placeholders substituted. Then append the verbatim user input from step 4 to `conversation-groom.md` as a `user_input` entry (per the **Conversation Capture Protocol**).

