# Knowledge Base Context

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

When `knowledge_base` is configured in `.sdlc/config.yaml`, the orchestrator loads relevant KB files for each phase and includes them in the sandbox prompt. This gives each phase access to established patterns, coding standards, and domain knowledge.

### How to Resolve KB Files for a Phase

1. If `knowledge_base.phase_mapping.<phase>` is set, load exactly those files.
2. Otherwise load the `index` and `style_guide`, then use the index to pick the pattern files and bug-pattern entries for the code areas this phase's work touches (from `technical-design.md` and `tasks.md`; for groom, the areas the user named).
3. Include each resolved file's content in the sandbox prompt under a `## Knowledge Base Context` section, after the skill instructions and artifacts. How the phase uses it is set by `templates/phase-contract.md` §5.

### Prompt Structure for KB Context

When passing KB files to a sandbox, structure them as:

```
## Knowledge Base Context

The following knowledge base files contain established patterns, conventions, and domain knowledge for this project.
Use them to ground your work — follow established patterns, avoid known anti-patterns, and reference existing
conventions when making decisions.

### [File Name]
<full file content>

### [File Name]
<full file content>
```

Keep KB content AFTER the skill instructions and prior artifacts, so the skill's own instructions take priority for structure, but the KB content informs the substance.

