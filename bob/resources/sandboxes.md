# Sandboxes

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

**Each phase runs in its own isolated sandbox.** This prevents instruction pollution — where accumulated skill instructions from prior phases degrade the quality of later phases.

### How to Isolate

Start each phase in a fresh context on the model its manifest names, using the platform's isolation mechanism (a subagent in Claude Code; a sub-agent or fresh session in Codex; see `platforms.md`). Label it `BoB <phase>`.

### What to Pass to Each Sandbox

The subagent has NO prior context. The orchestrator MUST provide everything it needs in the prompt:

1. **The skill instructions**: Read the phase's `SKILL.md` and include its full content in the prompt
2. **The config**: Include the full `.sdlc/config.yaml` content
3. **Prior artifacts**: Include the full content of all completed artifacts this phase needs (its manifest's `inputs`), and only their approved versions: check each against its pinned hash first and record what was passed (progress-and-costs.md → Artifact Versions)
4. **Knowledge base context**: Include the relevant KB files for this phase (see `resources/knowledge-base.md`)
5. **The goal brief**, at the top of the prompt, so the outcome can be measured and corrected:
   - **Goal**: one sentence naming the single outcome and its artifact path ("Write `tasks.md` at <path>, splitting the design into vertical slices").
   - **Measures**: the skill's **Done when** criteria for every step, plus the user's DoD items (item 6), numbered so each can be reported on.
   - **Scope**: what this sandbox may change (the artifact, or for `build` the one task's files) and what is out of scope.
   - **Stop and report** instead of guessing when a measure can't be met, an input contradicts another, or the work needs something outside scope.
   - **Report back** each measure as met (with evidence: file and section, command and result, or test ID), not met (with what it would take), or the user's to check.

   The orchestrator compares that report with the measures before presenting the phase; a not-met measure is a course correction (re-run with the gap named, or raise it with the user), never a silent pass.
6. **The user's definition of done** for this phase, from `progress.yaml.phases.<phase>.definition_of_done`, with the instruction to work toward it and report every item per `{bob.module_path}/templates/definition-of-done.md` §3. The sandbox must not add or reword items.
7. **Conversation-capture directive** *(when `conversation_capture.enabled: true`)*: Append the subagent-side directive verbatim from `conversation-capture.md`, with `<absolute-path-to-conversation-<phase>.md>` substituted with the resolved path for this phase's conversation file. This tells the subagent where and how to append `subagent_question` / `user_answer` / `subagent_summary` entries while it runs.

### Orchestrator Responsibilities Between Phases

The orchestrator (running in the main context) handles:
- Reading the subagent's output when it completes
- Presenting the artifact summary to the user
- Collecting approval (Approve / Request Changes / Skip / Stop)
- Updating `progress.yaml`
- Tracking token costs
- Deciding which model and artifacts to pass to the next sandbox

The orchestrator does NOT execute skill instructions itself — it delegates everything to sandboxed subagents.
