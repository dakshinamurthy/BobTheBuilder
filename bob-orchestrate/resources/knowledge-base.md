# Knowledge Base Context

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

When `knowledge_base` is configured in `.sdlc/config.yaml`, the orchestrator loads relevant KB files for each phase and includes them in the sandbox prompt. This gives each phase access to established patterns, coding standards, and domain knowledge.

### How to Resolve KB Files for a Phase

1. Check if `knowledge_base.phase_mapping.<phase_name>` exists in config. If yes, use those explicit file paths.
2. If no explicit mapping, apply the defaults from the config schema (see `config-schema.md` → Knowledge Base Defaults).
3. Read each resolved KB file and include its full content in the sandbox prompt under a `## Knowledge Base Context` section.

### Phase-Specific KB Loading

| Phase | KB Purpose | Default Files |
|-------|-----------|---------------|
| **groom** | Inform acceptance criteria with known bug patterns; validate terminology; guide impact analysis; surface documented limits for requirements | `style_guide`, `repo_structure`, `index`, limits and integration pattern files |
| **design** | Ground architecture in real codebase patterns; choose correct validation system; understand service boundaries; verify testability; enforce exact limits in API contracts | `style_guide`, `repo_structure`, all `patterns`, `index` |
| **security_review** | Map design against codebase auth / authZ / validation patterns; surface AI / LLM surfaces; cite known security anti-patterns and prior fixed CVEs from the bug pattern index | `style_guide`, `patterns_security` (if present), all `patterns`, `index`, `patterns_validation_complete` |
| **user_flows** | Inform error flows with real API error shapes and UI display patterns; surface known UX bugs as edge cases; model dependency outages; use exact limits for boundary flows | `style_guide`, `repo_structure`, all `patterns`, `index` |
| **test_plan** | Generate boundary value tests from exact limits; leverage test coverage gaps; include regression patterns; verify validation mechanisms per subsystem; handle test-environment gating | all `patterns`, `index`, `repo_structure` |
| **task_breakdown** | Accurate file paths; complexity estimation from real patterns; risk assessment from bug pattern density; test effort from coverage gaps | `style_guide`, `repo_structure`, all `patterns`, `index` |
| **tdd** | Follow project test conventions exactly; correct mocking per subsystem; boundary tests from limits; test-environment gating; ticket IDs in regression tests | `style_guide`, all `patterns`, `index` |
| **code_review** | Enforce coding standards; catch known anti-patterns; verify the documented pattern per concern; verify hardcoded limits match constants; verify gotchas | `style_guide`, all `patterns`, `index` |
| **implement** | Follow coding standards; use the documented pattern per subsystem; enforce exact limits from constants; ensure testability | `style_guide`, `repo_structure`, all `patterns`, `index` |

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

