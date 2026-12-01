# Sandboxes

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

**Each phase runs in its own isolated sandbox.** This prevents instruction pollution — where accumulated skill instructions from prior phases degrade the quality of later phases.

### How to Isolate

Start each phase in a fresh context on the model its manifest names, using the platform's isolation mechanism (a subagent in Claude Code; a sub-agent or fresh session in Codex; see `platforms.md`). Label it `BoB <phase>`.

### What to Pass to Each Sandbox

The subagent has NO prior context. The orchestrator MUST provide everything it needs in the prompt:

1. **The skill instructions**: Read the phase's `SKILL.md` and include its full content in the prompt
2. **The config**: Include the full `.sdlc/config.yaml` content
3. **Prior artifacts**: Include the full content of all completed artifacts this phase needs (its manifest's `inputs`)
4. **Knowledge base context**: Include the relevant KB files for this phase (see `resources/knowledge-base.md`)
5. **The task**: A clear instruction like "Follow the skill instructions below to produce [artifact]. Write the output to [path]. Use the knowledge base context provided to ground your work in established patterns and conventions."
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
