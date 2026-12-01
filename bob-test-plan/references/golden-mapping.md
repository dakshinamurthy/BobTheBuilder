# Map Golden Cases to Test Cases

Part of `bob-test-plan`; steps named here without a file are in `../SKILL.md`.

Every `GD-NNN` in `golden-data.json` MUST be cited by at least one test case in this plan. The mapping is bidirectional:

- **GD → TC**: For each golden case, identify the test cases that exercise it. A single GD case can be cited by multiple TCs (e.g., one unit test + one Playwright E2E).
- **TC → GD**: Add a **Golden Reference** column to every TC that exercises a golden case. Format: comma-separated list of `GD-NNN` IDs (e.g., `GD-001, GD-007`).

**Category-specific routing** (each is mandatory):

- **`category: "happy"`**: cited by at least one happy-path TC at the integration or E2E layer.
- **`category: "edge"`**: cited by at least one TC in §5h (Data Integrity Edge Cases) or §5l (Combinatorial).
- **`category: "negative"`**: cited by at least one TC in §5c (Validation Failures) or §5e (External Service Failures).
- **`category: "adversarial"`**: cited by at least one `TC-SEC-AI-NNN` in §5j (AI / LLM security tests). The originating finding ID (`SR-NNN` / `F-N`) and the LLM Top 10 reference (LLM01–LLM10) MUST also appear on the TC.
- **`category: "regression"`**: cited by at least one regression TC in §5k (Knowledge Base Regression Tests). The KB pattern ID (`P0XX`) must appear on both the TC and the GD.

If `golden-data.{md,json}` is missing for an AI-driven feature, emit the warning banner from Step 1 at the top of `test-plan.md` and proceed without the Golden Reference column. Do NOT block.

If `ai_driven: false`, skip this step (golden datasets are AI-only).
