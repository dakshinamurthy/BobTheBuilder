# Knowledge-Base Guidance for Tests

Part of `bob-tdd`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **tdd** phase:

- **Style guide (test section)**: the authority on test structure, naming, mocking, factories and assertion style; match it exactly.
- **Testing patterns**: follow documented setups and helpers, and the documented rules on what not to mock.
- **Bug-pattern index**: for a regression case, assert the documented fix behaviour and put the ticket or pattern ID in the test name.
- **Limits and constants**: use documented values for boundary tests.
