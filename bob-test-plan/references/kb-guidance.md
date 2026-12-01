# Knowledge-Base Guidance for the Test Plan

Part of `bob-test-plan`; steps named here without a file are in `../SKILL.md`.

The knowledge base (KB) is the project's own memory: its style guide, repository map, pattern files (how this codebase does validation, errors, APIs, UI state, integrations), a bug-pattern index of past fixes, and documented limits and constants. Project-specific rules live **in those files**, not in this skill. Read the files mapped to this phase and apply them as below; where a KB file and this skill disagree about how *this project* does something, the KB wins. Cite KB pattern IDs when you rely on one.

For the **test_plan** phase:

- **Limits and constants**: write boundary cases at limit − 1, limit and limit + 1 using documented values.
- **Bug-pattern index**: add a regression case for every known bug in the code areas the feature touches; assert the fixed behaviour.
- **Pattern files**: test each subsystem the way the codebase validates it (e.g. the validation library actually used there).
- **Testing patterns**: note documented coverage gaps and test-environment gating (services that need special setup).
