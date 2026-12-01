# Knowledge-Base Guidance for Design

Part of `bob-design`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **design** phase:

- **Style guide and pattern files**: choose the approach the codebase already uses for each concern (validation, error handling, API shape, UI state) and cite the pattern; record any departure in the Decision Log.
- **Repository map**: ground every file path and sibling example in the real tree.
- **Limits and constants**: use documented values in contracts and data models.
- **Bug-pattern index**: design around known failure modes in the touched areas and note them as risks.
