# Knowledge-Base Guidance for Tests

Read this when `.sdlc/config.yaml` has a `knowledge_base` section. It says how each KB file mapped to the **tdd** phase shapes the tests you write.

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **tdd** phase. Use them as follows:

- **Style guide** (test conventions section): This is the authoritative reference for test file structure. Follow EXACTLY:
  - RSpec: `frozen_string_literal` header, `require 'rails_helper'`, `RSpec.describe` (never bare `describe`), `let` over instance variables, `allow/receive` (never `stub`), `FactoryBot.create`/`build` patterns, `travel_to` for time (never `sleep`), don't edit shared factories
  - Jest: `describe`/`it` blocks, `jest.mock()` at top of file, RTL query conventions (`getByRole`, `getByText`, `getByLabelText` — not `getByTestId`), `waitFor` for async, integration tests use `*.itest.ts`
  - Snapshots: Avoid snapshots for new tests (style guide warns against them)
- **Testing patterns** (e.g., `patterns_testing.md`): Reference for specific patterns:
  - How to test ValidationError raise/rescue (Ruby) — assert `raise_error(ValidationError)` not ActiveRecord `be_valid`
  - AutoDocs form block rendering test setup (`createPageDesignerStore`, `renderWithPageDesign`)
  - Valibot parser tests (`safeParseWithDefaults` assertions)
  - Formik+Yup component tests (`fireEvent.blur` → `waitFor` → error visible)
  - Mocking `useValidation` correctly (and when NOT to mock it — see coverage gap warnings, P039)
  - Include ticket IDs in regression test names: `it 'does not show stale tooltip [HS-90244]'`
  - Use §5 "checklist for new validation" to verify all test layers are generated (backend unit + integration + frontend Yup/component/block + cross-layer message parity)
- **Bug patterns** (`fix_knowledge_base.md`): For regression test cases (from test plan), use the pattern's fix description to write the correct assertion. The test should verify the FIX behavior, not just that the bug doesn't crash.
- **Validation limits** (`patterns_validation_complete.md`): Use the KEY CONSTANTS table for exact values in boundary value tests. Generate `describe('boundary: title length')` blocks with tests at limit-1, limit, and limit+1. Use the documented exceptions (e.g., `EditCopyModal` 2010 vs standard 2000) to generate mismatch regression tests. Use GOTCHAS & TRAPS as test scenarios — each gotcha should have a failing test that asserts the correct behavior.
- **Backend patterns** (`patterns_backend_ruby.md`): When generating RSpec tests:
  - Test `ValidationError` with `expect { subject }.to raise_error(ValidationError)` and verify `.errors` shape
  - Test API endpoints with request specs that verify `halt 400` response body structure
  - Test Dry contracts with `expect(contract.call(input).errors.to_h)` assertions
  - Test AutoDocs with form block setup using `ExpressionError` nil-value patterns
  - Use correct factory patterns (don't modify shared factories; use traits or `build` with overrides)
- **Frontend patterns** (`patterns_frontend_react.md`): When generating Jest tests:
  - Formik+Yup: Test with `fireEvent.blur` → `waitFor` → check error element visibility. Use `Fields.getErrors()` patterns.
  - Valibot: Test with `safeParseWithDefaultsAndLog(schema, input)` — verify it never throws, only returns defaults + logs
  - `getPropertyErrors`: Test with `renderWithPageDesign` setup; verify `ErrorSummary` badge and `FORM_*_PATHS` mapping
  - `useValidation`: Do NOT mock in tests where error display is under test (P039 coverage gap); only mock when testing unrelated behavior
  - Test cross-layer parity: frontend error messages should match backend `Hspt::Intl.t` keys
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): When generating tests for analytics features:
  - Gate integration tests behind `MAGMA_TEST_SERVICES_AVAILABLE`
  - Mock `MagmaRequestHandler` responses for unit tests
  - Test pipeline status states: `WAITING` → `PROCESSING` → `COMPLETE` / `ERROR`
  - Test `validateReportBlueprintFieldReferences` scrubbing and `checkRequirements` gating

