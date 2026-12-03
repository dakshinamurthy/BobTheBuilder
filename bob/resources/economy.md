# Economy Rules (both lanes)

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

These rules hold in the spike lane (`spike.md`) and the full pipeline. Why: on a small personal app, re-run test suites, screenshots, long reports and extra build targets cost more tokens than the features themselves, and caught little that CI wouldn't.

## 1. Tests

- While building, run only the test files the change affects, on one project or browser. Run the full suite once, before pushing; CI runs it again anyway. Say in the report which narrower run you did.
- End-to-end tests check a whole flow. Find elements by role and label, or by a stable test id, so renaming a button or reshaping a layout changes one place, not many test files. Don't assert exact visible wording unless the wording is the requirement.

## 2. Evidence

- Prefer page text, DOM or a small script's output as evidence. Take screenshots only when the user asks.
- Evidence is one line per task (full pipeline) or per feature (spike), not a paragraph.
- Reports say what changed and what failed. They don't re-explain earlier work.

## 3. Scope

Default to one build target. Before adding another (a single-file demo build, extra test projects or browsers), ask the user whether it earns its cost.

## 4. Sessions

One session per feature, ending at merge. The feature folder (`progress.yaml`, prototype, notes) is the hand-off to the next session; start the next feature in a new session that reads it, rather than carrying a long history forward.
