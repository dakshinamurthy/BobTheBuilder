# Knowledge-Base Guidance for Task Breakdown

Part of `bob-task-breakdown`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **task_breakdown** phase:

- **Repository map**: every task's likely files point at real directories and sibling examples.
- **Pattern files**: size tasks by the patterns they touch; tasks that mix subsystems or cross a known-complex pattern are bigger.
- **Bug-pattern index**: tasks in areas with many past bugs carry more risk; say so and size accordingly.
- **Style guide**: keep tasks free of drive-by refactors the style guide forbids in feature work.
