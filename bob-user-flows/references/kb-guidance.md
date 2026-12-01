# Knowledge-Base Guidance for User Flows

Part of `bob-user-flows`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **user_flows** phase:

- **Pattern files**: shape error flows from the real error responses and UI error display the codebase uses.
- **Bug-pattern index**: add known bugs in the touched areas as edge-case or regression flows.
- **Limits and constants**: use documented values for boundary flows (at, below and above each limit).
- **Integration patterns**: model what the user sees when a dependency is slow or unavailable.
