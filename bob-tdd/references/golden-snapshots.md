# Golden-Dataset Snapshot Tests

Only when `ai_driven: true`.

For every `GD-NNN` linked to the task, write a **snapshot test** that exercises the case end-to-end and asserts on the recorded baseline. Snapshot tests are deterministic by running against a **mocked LLM gateway** that returns a recorded golden completion — no real provider calls in the snapshot suite.

> **Why snapshots, not equality on raw text?** AI outputs vary across model versions, sampling temperatures, and provider tweaks. Asserting raw text equality is brittle and produces false alarms. Snapshot tests assert on **structural invariants** (required fields present, value ranges, forbidden tokens absent) plus the **post-processing behavior** that the orchestrator MUST apply to any compliant model output. This catches the bugs that matter (validation, transformation, routing, side effects) without flapping on cosmetic drift.

## 1: File location

| Layer | File pattern |
|-------|--------------|
| Backend snapshot specs | `<test_dir>/golden/<feature>_golden_spec.rb` |
| Frontend snapshot tests | `<test_dir>/golden/<feature>.golden.test.ts` |
| LLM-gateway mock fixtures | `<test_dir>/golden/fixtures/<feature>/<GD-NNN>.json` (one per case) |
| Adversarial / security goldens | `<test_dir>/security/llm/golden/<feature>.adversarial.test.ts` (paired with §5a.2 LLM security suite) |

## 2: Snapshot test pattern

Each snapshot test file MUST:

1. Load `<artifact_dir>/<feature-slug>/golden-data.json` once at the top of the file.
2. Loop the `cases[]` array with a parameterized matcher (`it.each` for Jest, `RSpec.shared_examples` or a `each` loop for RSpec).
3. Configure the project's LLM gateway mock to return the recorded completion for each case before invoking the feature.
4. Invoke the feature's orchestration entry point with `gd.inputs`.
5. Assert every entry in `gd.expected_output_contract.structural_invariants` (presence of fields, value ranges, forbidden-token regex misses).
6. Assert every entry in `gd.expected_assertions`.
7. Tag the test with `gd.category` so suites can be sliced by category in CI (e.g., run only `adversarial` in the security gate, only `regression` in the nightly KB-regression suite).

```typescript
// __tests__/golden/<feature-slug>.golden.test.ts
import goldenData from '../../<artifact_dir>/<feature-slug>/golden-data.json';
import { runFeature } from '~/<feature>';
import { mockLlmGateway } from '~/test-utils/llmGatewayMock';

describe('<Feature Name> — golden dataset', () => {
  beforeEach(() => mockLlmGateway.reset());

  it.each(goldenData.cases)('$id ($category) — $title', async (gd) => {
    mockLlmGateway.recordCompletion(gd.id, gd.expected_output_contract);
    const result = await runFeature(gd.inputs);

    for (const invariant of gd.expected_output_contract.structural_invariants ?? []) {
      // structured invariant assertions, e.g.:
      //   expect(result).toMatchObject({ chapters: expect.any(Array) });
      //   expect(JSON.stringify(result)).not.toMatch(/javascript:|<script>/i);
    }
    for (const assertion of gd.expected_assertions ?? []) {
      // each `assertion` is an executable check the test plan codified
    }
  });
});
```

```ruby
# spec/golden/<feature>_golden_spec.rb
require 'spec_helper'
require 'json'

RSpec.describe '<Feature Name> — golden dataset' do
  golden = JSON.parse(File.read('<artifact_dir>/<feature-slug>/golden-data.json'))

  golden['cases'].each do |gd|
    it "#{gd['id']} (#{gd['category']}) — #{gd['title']}" do
      MockLlmGateway.record_completion(gd['id'], gd['expected_output_contract'])
      result = FeatureRunner.new(gd['inputs']).call
      gd.dig('expected_output_contract', 'structural_invariants')&.each do |invariant|
        # structured invariant assertions
      end
      gd['expected_assertions']&.each do |assertion|
        # each assertion translates to an `expect(...)` check
      end
    end
  end
end
```

## 3: Two assertion modes

- **Deterministic (default)**: LLM gateway is mocked to return the recorded completion. Tests assert that the **post-processing** (validation, transformation, persistence, side effects) matches the golden output exactly. This is the suite that runs in unit / integration / CI security gates.
- **Structural (integration only)**: Real LLM call. Tests assert only the structural invariants — not exact text. **Gate behind a config flag** (e.g., environment variable `RUN_LIVE_LLM_GOLDENS=1`) so it stays out of the default test run. Document the cost / latency profile in a header comment so engineers know what they're triggering.

## 4: Adversarial / regression goldens

- **Adversarial GDs** (`category: "adversarial"`): Each one already has a corresponding `TC-SEC-AI-NNN` from the test plan. Place the snapshot test in the security suite (`<test_dir>/security/llm/golden/`) and reuse the LLM-gateway mock pattern from §5a.2. The test name MUST include the `LLM0X` ID and the originating finding ID (`SR-NNN` / `F-N`).
- **Regression GDs** (`category: "regression"`): Each one cites a KB pattern. The snapshot test MUST assert the **fix** behavior (per the KB pattern's resolution), not the original buggy behavior. Include the pattern ID in the test name (e.g., `it 'GD-020 (regression P035) — Dry-contract validation rejects empty title'`).

## 5: Coverage check

When the task is done, confirm every `GD-NNN` linked to it has a matching `it`/`test` block, and report any that don't in the task summary.

## 6: Warn-only gating

If `<artifact_dir>/<feature-slug>/golden-data.json` is missing but `feature-spec.md` has `ai_driven: true`, put this warning at the top of the task summary (and add the same banner to `manual-test-checklist.md`):

> ⚠️ **Golden dataset missing for AI-driven feature.** Snapshot tests skipped. Expect higher rate of post-merge AI-output drift. Recommend backfilling `golden-data.{md,json}` per `bob-groom/references/golden-dataset.md` before this feature ships.

Do NOT block — carry on with the task. The orchestrator records this as deferred drift in `progress.yaml` so it surfaces in the final pipeline summary.

If `ai_driven: false`, none of this applies (golden datasets are AI-only).

