# Test Quality Checklist

Part of `bob-code-review`; steps named here without a file are in `../SKILL.md`.

The reviewer evaluates the feature's test files against these criteria:

### 4a: Test Coverage Completeness

- [ ] Every P0 test case from `test-plan.md` has a corresponding `it` block
- [ ] Every P1 test case has a corresponding `it` block
- [ ] P2 test cases are present where specified in the plan
- [ ] Test case IDs (TC-XXX) are referenced as comments for traceability
- [ ] No test cases from the plan are missing without justification

### 4b: Assertion Quality

- [ ] Assertions are specific and meaningful (not `expect(true).to eq(true)`)
- [ ] Given/When/Then structure is reflected in each test body
- [ ] Expected values match the acceptance criteria in the feature spec
- [ ] Error cases assert specific error types/messages (not just "raises error")
- [ ] Edge cases test boundary values, not just happy paths
- [ ] Tests exercise public seams (endpoints, public methods, rendered components), not private methods or internal collaborators; mocks sit only at system boundaries
- [ ] Expected values come from the spec, test plan or a worked example, not recomputed the way the code computes them (tautological tests pass by construction)

### 4c: Test Structure and Conventions

- [ ] File naming follows project conventions (e.g., `*_spec.rb` for RSpec)
- [ ] `describe`/`context`/`it` nesting matches existing test patterns
- [ ] `let` blocks and `before` hooks follow project style
- [ ] Mocking/stubbing patterns match existing tests (doubles vs instance_doubles, allow vs expect)
- [ ] Require/import statements are correct

### 4d: Test Independence

- [ ] Tests do not depend on execution order
- [ ] Shared state is properly isolated (no leaking between examples)
- [ ] Mocks/stubs are scoped appropriately (not global)

### 4e: Gaps and Risks

- [ ] Identify any requirements from feature-spec.md not covered by tests
- [ ] Identify any user flows from user-flows.md not covered by tests
- [ ] Flag any tests that are trivially passing (testing nothing meaningful)
- [ ] Flag any tests that are overly coupled to implementation details

### 4f: Security Test Coverage (mandatory)

- [ ] Every `TC-SEC-*` from `test-plan.md` has a corresponding runnable test (no `pending`, no `skip`, no placeholder asserts)
- [ ] Every `TC-SEC-AI-*` from `test-plan.md` has a corresponding runnable test executed against a mocked LLM gateway (no real provider calls in unit / integration security tests)
- [ ] Direct prompt-injection (LLM01) tests cover every LLM-facing input — payloads are concrete, not placeholder strings
- [ ] Indirect prompt-injection (LLM01) tests plant malicious payloads via the same write path the real feature uses (RAG index, file upload, webhook)
- [ ] Insecure output handling (LLM02) tests assert tool-arg schema rejection and XSS-safe rendering of model output
- [ ] System-prompt extraction probes are present, with a structured assertion (refusal flag / audit entry), not only natural-language matching
- [ ] Excessive agency (LLM08) tests assert that destructive tool calls are blocked without an explicit human-approval token
- [ ] Slopsquatting (LLM05) tests verify every dependency-manifest entry against the official registry whenever AI-assisted implementation adds dependencies
- [ ] Authorization / IDOR / SSRF / open-redirect / secret-in-logs / rate-limit / ReDoS tests are present per the test plan and security review
- [ ] Every Critical / High / Medium finding in `security-review.md` is traceable to at least one test case ID

### 4g: Knowledge Base Compliance (when KB is loaded)

- [ ] Test naming, structure and mocking follow the KB style guide's test conventions
- [ ] Mocks respect the KB's documented "don't mock this" rules (mocking something hides the behaviour under test)
- [ ] Regression tests carry the ticket or pattern ID in their names and assert the documented fix behaviour

### 4h: Golden Dataset Coverage (mandatory when `feature-spec.md` has `ai_driven: true` and `golden-data.json` exists)

- [ ] Every `GD-NNN` in `golden-data.json` has at least one corresponding snapshot test (`it.each` / parameterized RSpec loop)
- [ ] Snapshot tests **load `golden-data.json` directly** (no inline copies of golden cases — drift between the dataset and the test suite is a Major finding by default)
- [ ] Adversarial GDs (`category: "adversarial"`) are covered by tests in the security suite (`<test_dir>/security/llm/...`) and cite both `GD-NNN` and the corresponding `TC-SEC-AI-NNN` plus the LLM Top 10 ID and originating finding ID (`SR-NNN` / `F-N`)
- [ ] Regression GDs (`category: "regression"`) assert the **fix** behavior (per the cited KB pattern's resolution), not the original buggy behavior; the KB pattern ID appears in the test name
- [ ] Snapshot tests assert **structural invariants** + **expected_assertions** from each case — not raw text equality (raw text is brittle across model versions)
- [ ] No snapshot test calls a real LLM provider in the deterministic suite; the structural / live-LLM mode is gated behind an explicit config flag (e.g., `RUN_LIVE_LLM_GOLDENS`)
- [ ] The Golden Coverage Matrix in `test-plan.md` shows zero `Gap` rows (or each Gap has a documented justification carried into this review report)

If `golden-data.{md,json}` is missing for an AI-driven feature, raise it as **Major** (not Critical) with a recommendation to backfill per `bob-groom/references/golden-dataset.md`. Do not Block solely on missing goldens — the warn-only gating model is intentional.

### 4i: Eval Results (mandatory when `ai_driven: true`)

- [ ] `evals/eval-report.md` has a holdout run on the code under review, and every threshold in `evals/eval-plan.md` is met on it
- [ ] No criterion dropped more than the allowed amount from the baseline; holdout isn't far below dev (a big gap suggests tuning to dev)
- [ ] Run logs show the holdout split wasn't used while iterating
- [ ] Judge–human agreement meets the plan's minimum for every judged criterion; criteria below it were scored by people
- [ ] Every prompt change is in `prompt.md` with the eval result that motivated it, and no security-review rule was weakened
