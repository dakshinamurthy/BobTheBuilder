# Knowledge-Base Guidance for Grooming

Part of `bob-groom`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **groom** phase:

- **Style guide and glossary**: use the product's own terms for features, roles and objects; flag spec wording that doesn't match.
- **Repository map**: confirm the areas the feature touches exist, and name them in the impact analysis.
- **Bug-pattern index**: surface past bugs in the same area as risks or edge cases the spec must state.
- **Limits and constants**: use the documented values in acceptance criteria instead of inventing numbers.
- **Pattern files**: when the feature crosses a subsystem with known rules (validation, permissions, integrations), turn those rules into explicit constraints or open questions.
