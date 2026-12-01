---
name: bmad-sda-code-review
description: Reviews a feature's tests and source code against its SDLC artifacts using a separate review model. Use when reviewing implemented code, its tests, or a feature branch before PRs.
---

# Code Review

Reviews generated code against the SDLC artifacts (feature spec, technical design, test plan, task breakdown). Runs with a user-specified model to provide an independent review perspective.

## Prerequisites

- `.sdlc/config.yaml` with `models.review` configured (the review model, NOT the thinking or generation model)
- Completed prior phases: `feature-spec.md`, `technical-design.md`, `security-review.md`, `user-flows.md`, `test-plan.md`, `tasks.md`, plus `golden-data.md` + `golden-data.json` when `ai_driven: true` (consumed by the §4h Golden Dataset Coverage check)
- The feature's source and test changes, built task by task in the implement phase

## Inputs

The orchestrator passes two parameters when invoking this skill:

1. **files**: the source and test files the feature changed (from the feature-branch diff in each repo)
2. **stacks**: the normalized stack list (`{ backends: [...], frontends: [...] }`) filtered by `progress.yaml.stacks_in_scope`. See `bmad-sda-orchestrate/SKILL.md` → "Stack Resolution & Multi-Stack Handling".

## Multi-Stack Iteration (read before Step 0)

When the feature touches multiple stacks (Highspot-style polyglot workspace), this review covers **all of them**. Treat each in-scope stack as its own review subject and apply the per-language guidance against the files that live under that stack's `source_dirs` / `test_dir`.

Procedure:

1. Group the `files` parameter by stack — for each file, determine which stack's `source_dirs` or `test_dir` it lives under; if none, list it under an `<unscoped>` group and surface that in the review report (likely a misplaced file).
2. For each stack, apply the relevant KB and pattern checks below using that stack's `language` / `framework` / `test_framework`. Don't apply Ruby-only rules to TypeScript files, etc.
3. Findings format: every finding MUST include a `Stack: <stack-name>` field so reviewers can scope follow-up work. Findings about cross-stack contracts (e.g., backend response shape mismatched with frontend types) get `Stack: <backend-name> ↔ <frontend-name>`.
4. The verdict (Approve / Request Changes / Block) is **single-pipeline** — one verdict for the whole review, regardless of stack count. Block-level findings from any stack drive the verdict.
5. If `stacks` is empty or absent, default to every configured stack (single-stack backward compatibility).

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **code_review** phase. This is the phase where KB knowledge has the highest impact — the reviewer uses it as an expert-level checklist.

- **Style guide**: The primary reference for all code quality checks. Verify every file against:
  - Import ordering (`simple-import-sort` rules: side-effect → external → internal absolute → relative, no blank lines between groups)
  - TypeScript vs JavaScript conventions (don't convert `.js` to `.ts` in bug fixes)
  - React patterns (functional components + hooks, named exports, `use*` prefix)
  - Redux patterns (JS: object syntax `extraReducers`; TS: builder callback syntax)
  - Naming conventions (files, folders, variables — PascalCase, camelCase, UPPER_SNAKE_CASE)
  - i18n (`Intl.t('key', 'Default')` — never hardcoded English strings)
  - Logging (`@highspot/logger` — never `console.log`)
  - The "DO NOT" rules (10 critical rules for AI-generated fixes)
- **All pattern files**: Use as an expert-level anti-pattern detector:
  - **Backend**: Verify correct validation approach (P035: `raise` vs Dry contract selection). Check nil-safety on `.empty?` calls (P033). Verify `Hspt::Intl.t` for all user-facing messages.
  - **Frontend**: Verify correct validation system used (P036: Formik+Yup vs Valibot vs getPropertyErrors — must not mix). Check Valibot schemas have defaults for optional fields (P038). Check error path mapping (P037: `FORM_*_PATHS` and `ERROR_SUMMARY_CONFIG`).
  - **Accessibility**: Check for custom `role="button"` without keyboard support (P028), `role="switch"` without Enter handler (P029), dialog controls with `tabIndex={-1}` (P030).
  - **Testing**: Flag `useValidation` mocks that hide error display bugs (P039). Check for ticket IDs in regression test names.
- **Bug pattern index**: For each file under review, look up its code area in `kb_index.json → by_code_area`. If the file matches known patterns, verify the reviewed code doesn't reintroduce the root cause. Use `by_category` for thematic review (e.g., all `accessibility` patterns when reviewing UI components).
- **Validation limits** (`patterns_validation_complete.md`): Reference the KEY CONSTANTS table as a mandatory review checklist. For every hardcoded limit in reviewed code, verify it matches the documented value (title 200, description 2000, upload 20GB/50MB, share 50k/1k, search 512). Flag any deviations. Reference the "Gotchas & Traps" section (7 items) as a mandatory review checklist — each gotcha is a known source of production bugs:
  1. Empty Yup schemas with `validate()` prop
  2. Dirty guard and save button coupling
  3. Dead anchor links in Lexical content
  4. Assessment validation mocked away
  5. `useValidationProps` vs `useValidation` hook confusion
  6. `CopilotModal.validationSchema = () => true` oddity
  7. Backend `validate_required` nil short-circuit
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): When reviewing code that touches analytics or Magma:
  - Verify Magma calls go through `MagmaRequestHandler`, not direct HTTP
  - Check `schemaVersion` / `minDatasetVersion` references match Magma documentation comments
  - Verify pipeline status handling covers all states (WAITING, PROCESSING, COMPLETE, ERROR)
  - Verify analytics frontend uses TS types for blueprint structures, not loose objects
  - Flag any code that attempts to modify Magma internals from within Nutella
- **Blueprint/DataView patterns** (from style guide): When reviewing scorecard, drilldown, or data view code:
  - Verify Blueprint folders follow the `v1.0.0/` versioning convention
  - Check `DATA_VIEW_IDS` usage and metadata exports
  - Verify drilldown configs include `sort` shape (P003)
  - Verify `numericSymbols` includes `B` for billions abbreviation (P011)

### Step 1: Read Configuration

1. Read `.sdlc/config.yaml` -- extract `models.review`
2. If `models.review` is not set, ask the user which model they want to use for the review
3. Read all prior SDLC artifacts for the feature:
   - `feature-spec.md` -- requirements, acceptance criteria
   - `technical-design.md` -- architecture, API contracts, implementation details
   - `security-review.md` -- security findings (traditional + AI / LLM), Mitigation Plan, and Hand-Off Notes; the reviewer MUST verify every Critical / High / Medium finding is addressed by code or test
   - `test-plan.md` -- test cases with Given/When/Then (including `TC-SEC-` and `TC-SEC-AI-`)
   - `tasks.md` -- file paths, acceptance criteria per task

### Step 2: Collect Files to Review

Collect every source and test file the feature changed. Prefer the feature-branch diff in each non-skipped repo (`git -C <repo> diff --name-only origin/<base_branch>...HEAD` plus uncommitted changes); fall back to the files recorded against `done` tasks in `tasks.md`. Read them all, and keep the pairing between each source file and the tests that exercise it.

### Step 3: Launch Review with Review Model

Use the Task tool to launch a review subagent with the model specified in `models.review`. This MUST be a different model than the one that generated the code (`models.thinking` or `models.generation`), to ensure an independent perspective. Pass the subagent a detailed prompt containing:

1. The full content of the files to review
2. The relevant SDLC artifacts for context
3. The review checklists in Steps 4 and 5 below
4. Instructions to produce a structured review report

The subagent should be launched in **readonly mode** to ensure it only analyzes and does not modify files.

### Step 4: Test Quality Checklist

The reviewer evaluates the feature's test files against these criteria:

#### 4a: Test Coverage Completeness

- [ ] Every P0 test case from `test-plan.md` has a corresponding `it` block
- [ ] Every P1 test case has a corresponding `it` block
- [ ] P2 test cases are present where specified in the plan
- [ ] Test case IDs (TC-XXX) are referenced as comments for traceability
- [ ] No test cases from the plan are missing without justification

#### 4b: Assertion Quality

- [ ] Assertions are specific and meaningful (not `expect(true).to eq(true)`)
- [ ] Given/When/Then structure is reflected in each test body
- [ ] Expected values match the acceptance criteria in the feature spec
- [ ] Error cases assert specific error types/messages (not just "raises error")
- [ ] Edge cases test boundary values, not just happy paths
- [ ] Tests exercise public seams (endpoints, public methods, rendered components), not private methods or internal collaborators; mocks sit only at system boundaries
- [ ] Expected values come from the spec, test plan or a worked example, not recomputed the way the code computes them (tautological tests pass by construction)

#### 4c: Test Structure and Conventions

- [ ] File naming follows project conventions (e.g., `*_spec.rb` for RSpec)
- [ ] `describe`/`context`/`it` nesting matches existing test patterns
- [ ] `let` blocks and `before` hooks follow project style
- [ ] Mocking/stubbing patterns match existing tests (doubles vs instance_doubles, allow vs expect)
- [ ] Require/import statements are correct

#### 4d: Test Independence

- [ ] Tests do not depend on execution order
- [ ] Shared state is properly isolated (no leaking between examples)
- [ ] Mocks/stubs are scoped appropriately (not global)

#### 4e: Gaps and Risks

- [ ] Identify any requirements from feature-spec.md not covered by tests
- [ ] Identify any user flows from user-flows.md not covered by tests
- [ ] Flag any tests that are trivially passing (testing nothing meaningful)
- [ ] Flag any tests that are overly coupled to implementation details

#### 4f: Security Test Coverage (mandatory)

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

#### 4g: Knowledge Base Compliance (when KB is loaded)

- [ ] Test naming follows KB style guide conventions (RSpec: `describe '#method'`, `context 'when...'`, `it 'verb...'`; Jest: `describe('<Component>')`)
- [ ] Mocking patterns match KB conventions (`allow/receive` not `stub` in RSpec; `jest.mock()` at top in Jest)
- [ ] `useValidation` is NOT stubbed to `{ errors: {} }` in tests that should verify error display (KB P039 anti-pattern)
- [ ] Regression tests include ticket IDs in names (e.g., `[HS-90244]`)
- [ ] KB regression test cases from the test plan are present and correctly assert the fix behavior

#### 4h: Golden Dataset Coverage (mandatory when `feature-spec.md` has `ai_driven: true` and `golden-data.json` exists)

- [ ] Every `GD-NNN` in `golden-data.json` has at least one corresponding snapshot test (`it.each` / parameterized RSpec loop)
- [ ] Snapshot tests **load `golden-data.json` directly** (no inline copies of golden cases — drift between the dataset and the test suite is a Major finding by default)
- [ ] Adversarial GDs (`category: "adversarial"`) are covered by tests in the security suite (`<test_dir>/security/llm/...`) and cite both `GD-NNN` and the corresponding `TC-SEC-AI-NNN` plus the LLM Top 10 ID and originating finding ID (`SR-NNN` / `F-N`)
- [ ] Regression GDs (`category: "regression"`) assert the **fix** behavior (per the cited KB pattern's resolution), not the original buggy behavior; the KB pattern ID appears in the test name
- [ ] Snapshot tests assert **structural invariants** + **expected_assertions** from each case — not raw text equality (raw text is brittle across model versions)
- [ ] No snapshot test calls a real LLM provider in the deterministic suite; the structural / live-LLM mode is gated behind an explicit config flag (e.g., `RUN_LIVE_LLM_GOLDENS`)
- [ ] The Golden Coverage Matrix in `test-plan.md` shows zero `Gap` rows (or each Gap has a documented justification carried into this review report)

If `golden-data.{md,json}` is missing for an AI-driven feature, raise it as **Major** (not Critical) with a recommendation to backfill per `bmad-sda-groom/SKILL.md` §3c.5. Do not Block solely on missing goldens — the warn-only gating model is intentional.

### Step 5: Implementation Review Checklist

The reviewer evaluates the source code against these criteria:

#### 5a: Correctness

- [ ] Source code implements the behavior described in the technical design
- [ ] Feature flag gating is correctly implemented (flag OFF = zero behavior change)
- [ ] All branches in the dispatcher/router are reachable and correct
- [ ] Method signatures match what the tests expect
- [ ] Return types and data shapes match API contracts in technical-design.md
- [ ] The implementation is complete: no stubs, return values hardcoded only to satisfy a test, or `TODO: implement` placeholders; every acceptance criterion in `tasks.md` for the in-scope stacks is met (remaining TODOs are limited to unverifiable dependencies, APIs or secrets and are listed in the implementation report)

#### 5b: Security (mandatory — every Critical / High / Medium finding in `security-review.md` must be addressed)

##### 5b.1: Traditional security (cite CWE / OWASP Top 10 on every finding raised)

- [ ] Authentication is enforced on every new endpoint and every new background worker that touches user data — no anonymous access introduced
- [ ] Authorization is enforced using the **caller's** identity (not the agent's) on every state-changing operation; multi-tenant isolation is preserved (no cross-tenant reads or writes via crafted IDs — IDOR / CWE-639)
- [ ] No SQL / NoSQL / LDAP / XPath / OS-command / template / GraphQL injection; queries are parameterized, not string-interpolated (CWE-89, CWE-78, CWE-90, CWE-643, CWE-1336)
- [ ] Output is encoded by context (HTML / JS / URL / CSS / JSON) — no `dangerouslySetInnerHTML`, `html_safe`, `eval`, or `innerHTML` on user-derived data (CWE-79)
- [ ] CSRF / CORS / CSP / cookie flags / TLS verification are unchanged or explicitly tightened — no quietly relaxed defaults (CWE-352, CWE-942, CWE-1021, CWE-295)
- [ ] Outbound URLs go through the project's safe-fetch wrapper; private-IP / metadata-IP / file-scheme guards are in place (CWE-918 SSRF, CWE-601 Open Redirect)
- [ ] File uploads validate MIME / magic bytes (not just extension), enforce size limits, and never write to a path constructed from a user-supplied filename without canonicalization (CWE-434, CWE-22)
- [ ] No secrets, API keys, JWT signing keys, internal hostnames, or test credentials in code, logs, error messages, or analytics events (CWE-798, CWE-532, CWE-209)
- [ ] Constant-time comparisons for HMACs / tokens / secrets (CWE-208)
- [ ] CSPRNG (`SecureRandom.*`, `crypto.randomUUID`, `crypto.getRandomValues`) for IDs / tokens / nonces — never `Math.random` for security values (CWE-338)
- [ ] No weak crypto (MD5 / SHA-1 / DES / RC4 / ECB) in security paths (CWE-327, CWE-328)
- [ ] Rate limiting on new endpoints; account / login throttling does not enable enumeration (CWE-307, CWE-204)
- [ ] Mass-assignment / over-posting bounded by an allow-list (CWE-915)
- [ ] Deserialization of untrusted YAML / pickle / Marshal is rejected or sandboxed (CWE-502)
- [ ] Race / TOCTOU between auth-check and write is mitigated; idempotency keys protect replay-sensitive endpoints (CWE-367, CWE-294)
- [ ] No PII / secrets / tokens in logs, error responses, or telemetry (CWE-532)
- [ ] Feature-flag bypass: flag OFF MUST yield identical or stricter behavior — no security control gated only behind the flag

##### 5b.2: AI / LLM security (mandatory whenever the code reads from / writes to / assembles a prompt for an LLM, agent, or retrieval store — cite OWASP LLM Top 10 ID on every finding)

- [ ] **LLM01 — Prompt Injection (direct):** User input that ends up in a prompt is wrapped in the project's untrusted-content delimiter; the system prompt instructs the model to ignore instructions inside the wrapper; closing-delimiter injection is escaped; system prompt is not constructible by the user
- [ ] **LLM01 — Prompt Injection (indirect):** Every external source the model reads (RAG documents, files, web fetches, KB entries, tool outputs) is treated as untrusted, wrapped, and re-wrapped on tool-output re-entry; tool-calling decisions are not made on retrieved content alone
- [ ] **LLM02 — Insecure Output Handling:** LLM output is rendered through the same XSS-safe path as user content; LLM-generated tool arguments are validated against a strict server-side schema (Zod / Valibot / Dry contract) and unknown fields are rejected; LLM-generated URLs flow through the SSRF / open-redirect filters; LLM-generated code / SQL / shell is routed to a sandboxed executor with the caller's least-privilege credentials
- [ ] **LLM03 — Training / Index Poisoning:** Writes to retrieval / vector indexes are authenticated and authorized; user content is not silently used for training or fine-tuning
- [ ] **LLM04 — Token / Cost DoS:** Per-user and per-tenant token / spend caps are enforced; `max_tokens`, `n`, and model selection are not user-controllable on expensive paths; agent loops have step / time / spend caps and a kill switch
- [ ] **LLM05 — Slopsquatting / Hallucinated Dependencies:** Every dependency added to a manifest (`package.json`, `Gemfile`, `requirements.txt`, etc.) is verifiable against the official registry with non-trivial download counts and a plausible namespace; flag any recently-registered or low-download names that look like typosquats. Treat unverifiable names as **Critical** findings
- [ ] **LLM05 — Hallucinated APIs / Constants:** Every imported function / class / constant exists in the pinned version of the library; flag any reference that cannot be confirmed against the library's documentation or source as a **Critical** finding (this is one of the most common AI-generation defects)
- [ ] **LLM06 — Sensitive Information Disclosure:** Assembled prompts do not contain customer secrets, API keys, internal hostnames, cross-tenant data, or PII not approved for the configured provider; system prompts cannot be reconstructed via debug / error paths or extraction probes; provider matches the data class (no PHI to a non-BAA provider)
- [ ] **LLM07 — Insecure Plugin / Tool Design:** Tools exposed to the model are scoped (no general-purpose `execute_sql`, `run_shell`, or unscoped HTTP fetcher); tool authorization uses the calling user's identity, not the agent's identity (no confused deputy); tool inputs are validated server-side
- [ ] **LLM08 — Excessive Agency:** Destructive actions (delete, share externally, send email, publish, payment) require an explicit human-approval token; the call path raises an explicit error matching the `TC-SEC-AI-` test when the token is missing; agent runs are auditable per tool call
- [ ] **LLM09 — Overreliance / Hallucination:** AI-generated user-facing output is labeled where the design requires; for decisions with regulatory or safety impact, the decision authority is a human or a deterministic system, not the model
- [ ] **LLM10 — Model / Prompt Theft:** System prompts and chain templates are not echoed in debug endpoints, logs, or error messages; bulk-extraction of embeddings / vector store content is rate-limited and audited
- [ ] **All LLM calls go through the project's gateway** (`llmGateway.invoke` or equivalent) — no direct provider SDK calls from feature code

##### 5b.3: Forbidden patterns (Critical finding on detection)

- [ ] No `dangerouslySetInnerHTML` on user- or LLM-derived content
- [ ] No `html_safe` on user- or LLM-derived content
- [ ] No `eval` / `new Function` / `instance_eval(userInput)`
- [ ] No `system("...#{userInput}...")` / shell interpolation of user input
- [ ] No TLS verification disabled (`rejectUnauthorized: false`, `VERIFY_NONE`)
- [ ] No CSRF / CORS / CSP relaxations without an explicit security-review approval
- [ ] No direct LLM provider SDK calls bypassing the project gateway
- [ ] No hardcoded API keys, JWT secrets, signing keys, or credentials

#### 5c: Performance

- [ ] No N+1 query patterns introduced
- [ ] No unbounded loops or collections (limits applied where needed)
- [ ] No blocking external calls in the request path without timeout
- [ ] Cache-friendly patterns used where applicable
- [ ] Query complexity is bounded (e.g., group count capped)

#### 5d: Code Quality

- [ ] Follows existing codebase conventions and patterns
- [ ] No dead code or unreachable branches
- [ ] Method/variable names are clear and consistent with the codebase
- [ ] No unnecessary code duplication
- [ ] Error handling follows existing patterns

#### 5e: Backward Compatibility

- [ ] API response shape is unchanged (or changes are documented)
- [ ] Existing functionality works identically when feature flag is OFF
- [ ] No unintended side effects on existing features
- [ ] Existing tests still pass (no regressions)

#### 5f: Test Alignment

- [ ] Every source code method/branch has at least one test covering it
- [ ] Test assertions match the actual implementation behavior
- [ ] No source code paths exist without corresponding test coverage

#### 5g: Highspot Verbiage Compliance

- [ ] Code comments use correct Highspot terminology (spot not folder, item not document, group not team, role not permission level)
- [ ] User-facing strings (error messages, log messages, API response messages) use Highspot terminology
- [ ] Variable/method names follow Highspot domain conventions (check against existing codebase patterns)
- [ ] README/documentation changes use correct product language

| Flag if found | Should be |
|--------------|-----------|
| folder, directory | spot |
| document, file, asset | item |
| user group, team | group |
| permission level, access level | role |
| category, tag | list, list group |

#### 5h: Knowledge Base Pattern Compliance (when KB is loaded)

- [ ] Code follows the style guide import ordering, naming conventions, and formatting rules
- [ ] Correct validation system is used per KB P036 (Formik+Yup for modals, Valibot for block settings, getPropertyErrors for designer)
- [ ] Backend validation uses correct approach per KB P035 (raise for single-point, Dry for multi-field)
- [ ] All `.empty?` calls are nil-safe (`.to_s.strip.empty?`) per KB P033
- [ ] All user-facing strings use `Intl.t`/`Hspt::Intl.t` (never hardcoded English)
- [ ] Valibot schemas use `optional(type, default)` for new fields per KB P038
- [ ] New `getPropertyErrors` paths are added to `FORM_*_PATHS` and `FORM_*_ERROR_SUMMARY_CONFIG` per KB P037
- [ ] Custom `role="button"` elements have `tabIndex={0}` + `onKeyDown` per KB P028
- [ ] `role="switch"` elements handle Enter key per KB P029
- [ ] Dialog interactive controls are not hidden from keyboard per KB P030
- [ ] No `console.log` — use `@highspot/logger` per style guide
- [ ] No file extension changes (`.js` → `.ts`) as part of the fix per style guide DO NOT rules
- [ ] Code area cross-referenced against `kb_index.json → by_code_area` for known fragile patterns

#### 5i: Observability Completeness

- [ ] Every New Relic event defined in the technical design is instrumented in the source code
- [ ] Every Amplitude event defined in the feature spec is tracked in the source code
- [ ] Event properties match the spec (correct names, types, no missing fields)
- [ ] No observability instrumentation is missing compared to the design

### Step 5b: Meta-Review — LLM Reviewing the Review

After the initial review is complete, perform a meta-review to catch blind spots in the review itself:

1. **Review the review prompt**: Re-read the prompt that was sent to the review subagent. Ask: "Did the prompt give the reviewer enough context? Were the checklist items specific enough? Could the reviewer have missed something because the prompt was too vague?"
2. **Check for false negatives**: For each checklist item marked as passing, ask: "Is there a scenario where this could still be wrong despite passing the check?" Look specifically for:
   - Security checks that only tested one attack vector (e.g., checked SQL injection but not NoSQL / GraphQL / Solr / template injection)
   - Authorization checks that tested role-based access but not item-level, group-level, or cross-tenant access (IDOR via crafted IDs)
   - Performance checks that only considered average load, not peak or spike scenarios
   - **AI / LLM checks** that only tested direct prompt injection but not **indirect** injection via every untrusted source the model reads (RAG docs, files, tool outputs, webhooks)
   - **Insecure output handling** checks that asserted XSS-safe rendering but not tool-arg schema rejection or SSRF / open-redirect filtering of model-generated URLs
   - **Excessive agency** checks that verified the human-approval gate exists, but not that *every* destructive tool call (delete, share-external, send-email, publish, pay) routes through it
   - **Slopsquatting / hallucinated APIs** — dependency review that confirmed names exist but did not check download counts / namespace plausibility, or did not verify that imported functions / classes / constants actually exist in the pinned library version
3. **Check for false positives**: For each finding raised, ask: "Is this actually a problem, or is the reviewer being overly cautious? Does the codebase convention support the reviewer's suggestion?"
4. **Identify review gaps**: Compare the list of files reviewed against the full set of changes. Ask: "Are there any files or code paths that were NOT reviewed? Are there cross-file interactions that the review missed?"

Add any additional findings from the meta-review to the report with the prefix `[META]` in the finding description.

### Step 6: Compile Review Report

Compile the subagent's findings into a structured report.

**Report structure:**

```markdown
# Code Review: <Feature Name>

## Verdict: Approve | Request Changes | Block

## Summary
<2-3 sentence summary of overall quality and key findings>

## Findings

| # | Severity | Category | File | Line | Finding | Suggestion |
|---|----------|----------|------|------|---------|------------|
| 1 | Critical/Major/Minor/Nit | Category | file.rb | 42 | Description | Fix suggestion |

### Severity Definitions
- **Critical**: Must fix before merging. Security issue, data loss risk, or broken functionality.
- **Major**: Should fix. Significant quality concern, missing test coverage, or performance risk.
- **Minor**: Nice to fix. Style issue, minor improvement, or documentation gap.
- **Nit**: Optional. Cosmetic or preference-based suggestion.

## Coverage Assessment

### Requirements Coverage
| Requirement | Covered by Tests | Covered by Code | Gap |
|-------------|:----------------:|:---------------:|-----|
| R-001 | Yes/No | Yes/No | Description if gap |

### Test Plan Coverage
| Test Case | Has Test | Test Passes | Notes |
|-----------|:--------:|:-----------:|-------|
| TC-001 | Yes/No | Yes/No/N/A | Notes |

## Verdict Rationale
<Explanation of why Approve / Request Changes / Block was chosen>

## Hand-off to PR Plan


This section is a **non-binding hint** to Phase 8a (PR Plan). The PR planner reads `tasks.md` and the per-repo diff to do its own deterministic split; the suggestions below are read as recommendations the planner SHOULD honor if they don't conflict with the byte-size budget. If the planner rejects a suggestion, it records the rejection in the `pr-plan.md` warnings section.

### Suggested PR Groupings

| Suggested PR | Rationale | Files (representative) | Related Tasks | Notes for Reviewer |
|--------------|-----------|------------------------|---------------|--------------------|
| Group A: <one-line title> | <why these files belong together — shared abstraction, single concern, etc.> | `path/to/file_a.rb`, `path/to/file_b.rb` | T-001, T-003 | <e.g., "Land before Group B — defines symbols consumed by Group B."> |
| Group B: <one-line title> | <…> | `path/to/file_c.ts` | T-004 | <…> |

### Cross-PR Concerns

- **Migrations & data backfills**: <one-line note on which files must land first/last, e.g., "DB migrations in Group A must merge before any code in Group B reads the new column.">
- **API contracts**: <one-line note on cross-stack contracts and which PR owns the canonical schema, e.g., "Group A owns the OpenAPI delta; Group C's TS types are generated from it.">
- **Feature-flag staging**: <one-line note on which PR introduces the flag and which PR(s) gate behavior behind it.>

### Files Out of Scope for PRs

> List any changed files that should NOT be included in any PR — typically generated artifacts, lockfile-only changes that need rebuilding from source, or accidental diffs the reviewer caught and the author should remove before delivery.

- `path/to/file` — <reason>
```

**Verdict criteria:**
- **Approve**: No critical or major findings. Minor / nit findings only.
- **Request Changes**: One or more major findings that should be addressed. No critical findings.
- **Block**: One or more critical findings that must be fixed before proceeding.

**Security-severity floor**: Any of the following findings is **Critical** by default and forces a **Block** verdict, regardless of category counts elsewhere:

- Authentication, authorization, or multi-tenant isolation bypass (IDOR / cross-tenant / privilege escalation)
- Injection vulnerability (SQL / NoSQL / OS command / template / GraphQL / LDAP / XPath) on a reachable path
- Stored XSS in a multi-user surface; CSRF on a state-changing endpoint without a token; SSRF reaching internal services
- Hardcoded secrets / API keys / JWT signing keys / credentials in code, logs, or error messages
- TLS verification disabled, or CSRF / CORS / CSP relaxed without an explicit security-review approval
- Direct LLM provider SDK calls bypassing the project gateway
- Confirmed slopsquatted / hallucinated dependency in a manifest
- Confirmed hallucinated API surface (function / class / constant that does not exist in the pinned library)
- Excessive agency: a destructive tool call path that does not require a human-approval token
- Sensitive data (customer secrets, cross-tenant data, PII unapproved for the provider) appearing in an assembled prompt
- Indirect prompt injection that successfully drives a tool call or data exfiltration in test fixtures

### Step 7: Write the Report

Write the review report to:
- `<artifact_dir>/<feature-slug>/review-code.md`

### Step 8: Present to User

Present a summary of the review to the user:
1. The verdict (Approve / Request Changes / Block)
2. Count of findings by severity
3. Key findings (critical and major only)
4. Where the full report was written

The human review gate then applies:
- **If Approve**: Mark phase as completed, proceed to next phase
- **If Request Changes**: User reviews findings, may ask to re-run the implement phase for the affected tasks with fixes, then re-review
- **If Block**: User must address critical findings before proceeding
