# Conversation Capture Protocol

The single source of truth for how per-phase conversation logs are written under `.sdlc/<feature>/conversation-<phase>.md`.

This file is referenced by `bob-orchestrate/SKILL.md` and is also injected verbatim into every sandbox prompt the orchestrator launches, so the in-sandbox subagent reads identical instructions on every invocation.

---

## Purpose

A conversation log is the chronological transcript of every user-facing exchange that happened during one phase: orchestrator gates, free-text user inputs, and the clarifying Q&A the in-sandbox subagent had with the user.

The conversation log is a **record of the run, not an input to the run.** Downstream phases never read it. Editing one never invalidates a downstream phase. Logs document what happened; they do not drive what happens next.

## File location

```
<artifact_dir>/<feature-slug>/conversation-<phase>.md
```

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

## Append-only invariant

**The file is append-only.** Writers must not:

- Rewrite or modify any prior entry.
- Reorder entries.
- Delete entries.
- Insert entries between existing entries (an entry's chronological order is its position in the file).

Writers must:

- Append new entries at the end of the file.
- Use a strictly monotonic non-decreasing ISO 8601 UTC timestamp.
- Preserve the document's existing header / frontmatter quote block when appending.

If a writer needs to correct or supersede a prior entry, it must do so by appending a NEW entry that references the prior entry by timestamp — never by modifying the prior entry.

## Entry format

Every entry is a single block separated from neighbours by a horizontal rule (`---`).

The entry body has two parts:

1. **Heading** — H2 of the form:

   ```
   ## <ISO-8601-UTC-timestamp> · <speaker> · <event-type>
   ```

2. **Body** — free-form markdown. Conventions:
   - User-supplied verbatim text must be quoted with `>` blockquotes so it is unambiguously distinguishable from authored prose.
   - Code, file paths, and identifiers SHOULD use backtick code spans.
   - Multi-line user input SHOULD be wrapped in a fenced code block when block quoting would lose the meaning of indentation or markdown.
   - Keep the body concise. The conversation log is a transcript, not a re-presentation; faithfulness beats prettiness.

### Timestamp format

ISO 8601 UTC, second-precision, `Z` suffix:

```
2026-05-05T08:22:14Z
```

Never include a local-time offset. Never use sub-second precision.

### Speaker label

Exactly one of:

| Speaker | Use when |
|---|---|
| `User` | The text comes from the human running the pipeline. |
| `Orchestrator` | The text is a gate-level event the orchestrator wrote. |
| `Subagent (<phase-key>)` | The text is from the in-sandbox phase agent. The `<phase-key>` is the same key as in the file name (e.g., `Subagent (design)`, `Subagent (security-review)`). |

### Separator between entries

A blank line, then `---`, then a blank line. The first entry in a freshly-initialized file is preceded by `---` (which separates it from the header quote block). Every subsequent entry is preceded by `---` too.

## Event-type registry

Closed set. Writers must use exactly one of these `event-type` values; if a future event needs capturing that doesn't fit, the registry is extended in a coordinated change to this file and the orchestrator skill — not invented per-run.

| Event type | Speaker | Writer | When |
|---|---|---|---|
| `phase_start` | Orchestrator | Orchestrator | Phase Execution Loop step 1 (announce). |
| `definition_of_done` | User | Orchestrator | The DoD the user set or confirmed for this phase, items verbatim (see `templates/definition-of-done.md`). Usually right after `plan_mode`. |
| `plan_mode` | Orchestrator | Orchestrator | `resources/end-of-phase.md` Step C, capturing the plan-mode discussion that preceded this phase. Goes in THIS phase's file, not the prior phase's. |
| `user_input` | User | Orchestrator | Setup (initial spec / Jira ticket text) and any free-text the user types between gates that informs the run. |
| `subagent_question` | Subagent | Subagent | The in-sandbox phase agent asks the user a clarifying question. |
| `user_answer` | User | Subagent | The user replies to a `subagent_question`. The subagent records the verbatim answer. |
| `subagent_summary` | Subagent | Subagent | Final summary the subagent emits before returning control to the orchestrator. Always exactly one per phase run. |
| `grill` | User | Orchestrator | One per plan-grill round after Phase 2 (in `conversation-design.md`): the questions asked and the user's answers verbatim. |
| `dod_check` | User | Orchestrator | Phase Execution Loop step 7: the per-item DoD report and the user's confirmations or waivers. Always before `approval`. |
| `approval` | User | Orchestrator | Phase Execution Loop step 8 — the user picks Approve / Request Changes / Skip / Stop. |
| `change_request` | User | Orchestrator | Free-text feedback when the user picks Request Changes. Always immediately follows an `approval` entry whose body is `Decision: Request Changes`. |
| `back_prop_decision` | User | Orchestrator | `resources/end-of-phase.md` Step B — the N / Y / D / V outcome. |
| `back_prop_edit` | User | Orchestrator | One per applied upstream edit under `[Y]`. Body names the artefact, the edit summary, and any phases marked `stale_review_needed`. |
| `drift_note` | User | Orchestrator | One per `[D]` deferral. Body is the one-line deferral note the user provided. |
| `phase_end` | Orchestrator | Orchestrator | Final entry of a phase run. After Step A persistence completes. Body summarizes status, artefact path, and tokens. |

## Writer rules

The writer table is derived from the registry above and is the canonical answer to "who writes what":

| Writer | Events it owns |
|---|---|
| Orchestrator | `phase_start`, `plan_mode`, `definition_of_done`, `user_input`, `grill`, `dod_check`, `approval`, `change_request`, `back_prop_decision`, `back_prop_edit`, `drift_note`, `phase_end` |
| Subagent | `subagent_question`, `user_answer`, `subagent_summary` |

The User does NOT write directly to the file. The User is a *speaker* in many entries; the entry is always physically appended by either the orchestrator or the subagent.

## Coordination

The orchestrator and the subagent never write concurrently. The pipeline is sequential:

1. Orchestrator initializes the file, appends `phase_start` (and possibly `plan_mode`, `user_input`).
2. Orchestrator launches the sandbox and pauses. The sandbox prompt includes the absolute path to the conversation file and (verbatim) this protocol document.
3. Subagent runs, appending `subagent_question` / `user_answer` / `subagent_summary` as it interacts with the user.
4. Subagent returns; orchestrator resumes.
5. Orchestrator appends `approval`, optionally `change_request`, `back_prop_decision` (and per-decision `back_prop_edit` / `drift_note`), then `phase_end`.

There is no shared-writer contention because there is no concurrency. Each writer takes the file in turn.

## Subagent-side directive (what the orchestrator injects into every sandbox prompt)

When `conversation_capture.enabled: true` (the default), the orchestrator must include this directive verbatim in the sandbox prompt for every phase. It is the contract the subagent follows for in-sandbox capture:

> ## Conversation Capture
>
> A per-phase conversation log lives at `<absolute-path-to-conversation-<phase>.md>`. It is append-only.
>
> While running this phase you must:
>
> 1. Append a `subagent_question` entry to the conversation log every time you ask the user a clarifying question. Append the entry IMMEDIATELY before you surface the question to the user (i.e., before the user sees it), so the log faithfully captures the question even if the user does not answer.
> 2. Append a `user_answer` entry capturing the user's verbatim reply, IMMEDIATELY after the user answers and before you act on the answer. Use a `>` blockquote for the verbatim reply.
> 3. Append a single `subagent_summary` entry as your final action before returning control. The summary describes what artefact was produced, line count, key decisions made, and any open items left for the next phase.
>
> Use the entry format from `templates/conversation-protocol.md`: H2 heading `## <ISO-UTC-timestamp> · Subagent (<phase-key>) · <event-type>`, body in markdown, separated from neighbours by `---`.
>
> Do NOT modify any entry written before you, and do NOT touch entries with speaker `User` or `Orchestrator`. Append-only.
>
> Use `<phase-key>` literally — for the design phase use `Subagent (design)`, for security-review use `Subagent (security-review)`, for PR Plan use `Subagent (pr-plan)`, etc. Phase 9a (PR Create) is orchestrator-driven and has no subagent — every entry in `conversation-pr-create.md` is written by the orchestrator.

## Worked example — one full phase, end to end

Below is what `conversation-design.md` looks like after the design phase has run to completion, with one round of clarification, an Approve verdict, and no back-propagation.

```markdown
# Conversation Log — Technical Design (Phase 2)

> Feature: multi-item-podcast
> Phase: design
> Skill: bob-design
> Artefact: technical-design.md
> Started: 2026-05-05T08:22:00Z
>
> Append-only chronological transcript of the conversation between the user, the orchestrator, and the phase subagent for this phase. See `<bob-module>/templates/conversation-protocol.md` for the entry format.

---

## 2026-05-05T08:22:14Z · Orchestrator · phase_start

Phase 2 (Technical Design) starting. Model: claude-4-opus. Skill: bob-design. Inputs: feature-spec.md, prompt.md.

---

## 2026-05-05T08:22:18Z · Orchestrator · plan_mode

User reviewed the plan for Phase 2 in Plan Mode and confirmed:
- Inputs: feature-spec.md (449 lines), prompt.md (407 lines)
- Output: technical-design.md
- Model: claude-4-opus (models.thinking)
- No scope changes requested.

---

## 2026-05-05T08:22:30Z · User · user_input

> Use the existing `Autogen::LlmproxyClient` rather than introducing a new client class. We've standardized on it for all LLM-touching code paths.

---

## 2026-05-05T08:23:48Z · Subagent (design) · subagent_question

Two viable rate-limit strategies emerged from the spec's 100-pages-per-podcast cap:

(a) Token-bucket per customer, configured at the gateway (consistent with how `voyager` already enforces per-customer LLM quotas)
(b) Sliding-window per user, enforced inside `Autogen::LlmproxyClient`

Pick one before I commit to the contract.

---

## 2026-05-05T08:24:15Z · User · user_answer

> (a) — gateway-level. We already pay per-customer there.

---

## 2026-05-05T08:31:02Z · Subagent (design) · subagent_summary

Wrote `technical-design.md` (552 lines). Highlights:
- Uses `Autogen::LlmproxyClient` per user direction at 08:22:30Z.
- Rate limiting via gateway token-bucket per user direction at 08:24:15Z.
- 4 alternatives with rationale for the cache backend; final pick deferred to ADR-014 (open item).
- Cites `validators.rb:200` for the `MULTI_ITEM_PODCAST_MAX_PAGES = 100` constant.
- All 8 SC-NNN callouts from groom carried forward as design constraints.

Open items for downstream phases:
- ADR-014 (cache backend) is still open; security-review can read this before deciding F-IDs.

---

## 2026-05-05T08:33:18Z · User · approval

Decision: Approve

---

## 2026-05-05T08:33:30Z · User · back_prop_decision

Decision: N (no upstream impact)

---

## 2026-05-05T08:33:35Z · Orchestrator · phase_end

Status: completed.
Artefact: technical-design.md (552 lines).
Tokens: input 12,000, output 15,000. Model: claude-4-opus. Est cost: $0.28.
```

## Disabled mode

When `conversation_capture.enabled: false` in `.sdlc/config.yaml`:

- The orchestrator must not initialize any `conversation-<phase>.md` file.
- The orchestrator must not inject the subagent-side directive into sandbox prompts.
- The orchestrator must not include `conversation_artifact:` keys in `progress.yaml`.

In other words: the feature is invisible. There is no half-on state.

## What this protocol is NOT

- Not a place to store decisions that other artefacts depend on. If a decision matters to a downstream phase, it lives in the relevant phase artefact (`feature-spec.md`, `technical-design.md`, etc.). The conversation log records that the decision was discussed; the artefact records the decision itself.
- Not a place to put credentials, tokens, or other secrets the user pasted in. Treat the conversation log as if it will be committed to git (because it usually is).
- Not citation-addressable in v1. Other artefacts SHOULD NOT cite conversation entries by ID, because there is no stable ID — only timestamps. (If cross-artefact citation becomes important, add `CV-NNN` IDs in a v2.)
