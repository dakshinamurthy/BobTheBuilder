# Knowledge-Base Guidance for Production Code

Part of `bob-implement`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **implement** phase (older configs may name this phase `scaffold`):

- **Style guide**: the authority on every line written: imports, naming, component and state patterns, logging, i18n, formatting. Where it covers something, it wins over conventions you inferred.
- **Pattern files**: use the documented pattern for each concern (validation, error responses, integrations); don't mix alternatives the KB tells apart.
- **Repository map**: place new files where the tree says they belong, next to their siblings.
- **Limits and constants**: use documented constants; never hardcode a value that differs from them.
- **Bug-pattern index**: follow documented fixes in the areas you touch so known bugs don't return.
- **Testing patterns**: structure code so it can be tested the documented way.
