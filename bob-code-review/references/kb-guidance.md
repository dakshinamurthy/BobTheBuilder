# Knowledge-Base Guidance for Code Review

Part of `bob-code-review`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **code_review** phase:

- **Style guide**: the primary checklist for conventions (imports, naming, component and state patterns, logging, i18n, formatting). Skip anything tooling already enforces.
- **Pattern files**: check each change uses the pattern the codebase uses for that concern; a mismatch is a finding with the pattern cited.
- **Bug-pattern index**: check the diff doesn't reintroduce a known bug in the areas it touches.
- **Limits and constants**: flag hardcoded values that differ from documented constants.
