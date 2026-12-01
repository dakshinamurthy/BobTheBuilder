# Classify Each Test Case

Part of `bob-test-plan`; steps named here without a file are in `../SKILL.md`.

For every test case, assign:

**Priority:**
- **P0 (Smoke)**: Core functionality that must work. Happy path, basic auth checks, primary content rules validation.
- **P1 (Regression)**: Important behavior. All role-based access tests, all content rules, content approval flows, common error states.
- **P2 (Edge Case)**: Boundary conditions, rate limiting, external service failures, concurrent access, unusual inputs.

**Type:**
- **Unit**: Tests a single function/method/component in isolation with mocks
- **Integration**: Tests interaction between 2+ components (e.g., API endpoint hitting a service)
- **E2E**: Tests the full user flow from UI to database
- **Manual**: Cannot be automated or not worth automating (visual checks, complex setup)

**Layer:**
- **Backend**: Ruby/server-side test
- **Frontend**: TypeScript/React test
- **Full-stack**: Spans both layers

**Automation Feasibility** (MUST be assigned to every test case):
- **Automated — Playwright**: Full browser E2E test. Use when the test validates a user-visible flow through the UI (navigation, clicks, form fills, visual state assertions). Maps to an `E2E-` case and its Playwright spec.
- **Automated — API**: Request-level test without a browser. Use for API endpoint validation (status codes, response shapes, auth checks). Faster than Playwright, no UI dependency. Framework: RSpec request specs (backend) or supertest/fetch-based tests (frontend).
- **Automated — Unit**: Isolated function/component test. Use for business logic, validation rules, data transforms, component render/interaction. Framework: RSpec (Ruby), Jest + RTL (React).
- **Automated — Performance**: Load/stress test. Use for latency budgets, throughput, N+1 detection, memory bounds. Framework: k6, Artillery, or custom benchmark scripts.
- **Automated — Accessibility**: Automated a11y scan. Use for WCAG violations detectable by tooling (missing labels, color contrast, ARIA roles). Framework: axe-core (via Playwright `@axe-core/playwright` or Jest `jest-axe`).
- **Manual — Visual/UX**: Requires human eye. Use for design fidelity, animation smoothness, responsive layout feel, whitespace/alignment judgment, Figma match verification.
- **Manual — Exploratory**: Unscripted testing to find unexpected behavior. Use for new feature areas, complex multi-step workflows where edge cases are unknown.
- **Manual — Cross-browser**: Browser-specific rendering or behavior that requires testing on actual devices/browsers beyond what Playwright covers.
- **Manual — External dependency**: Test requires specific third-party service state (e.g., real S3 failure, real LLM response) that cannot be reliably mocked or simulated.
- **Semi-automated**: Can be partially automated (e.g., setup + teardown automated, but verification requires human judgment). Document which parts are automated and which are manual.

**Decision tree for choosing automation level:**

```
Does the test verify a user-visible browser flow?
  YES → Does it need human visual judgment (design fidelity, animation)?
    YES → Manual — Visual/UX
    NO  → Automated — Playwright
  NO  → Does it test an API endpoint (request/response)?
    YES → Does it need a real browser for auth/cookies?
      YES → Automated — Playwright
      NO  → Automated — API
    NO  → Does it test isolated logic (function, component, validation rule)?
      YES → Automated — Unit
      NO  → Does it test load/latency/throughput?
        YES → Automated — Performance
        NO  → Does it test accessibility?
          YES → Can a scanner detect it (missing labels, ARIA)?
            YES → Automated — Accessibility
            NO  → Manual — Visual/UX (screen reader behavior)
          NO  → Does it need a specific external service state?
            YES → Manual — External dependency
            NO  → Manual — Exploratory
```


## Automation Strategy Summary

After classifying all test cases, produce an **Automation Strategy Summary** that aggregates the counts and recommends the best approach:

**1. Automation counts by category:**

| Automation Level | Count | % of Total | Framework / Tool |
|-----------------|-------|-----------|-----------------|
| Automated — Playwright | N | X% | Playwright (`e2e.test_dir`) |
| Automated — API | N | X% | RSpec request specs / Jest supertest |
| Automated — Unit | N | X% | RSpec / Jest + RTL |
| Automated — Performance | N | X% | k6 / Artillery |
| Automated — Accessibility | N | X% | axe-core via Playwright or jest-axe |
| Semi-automated | N | X% | Mixed (document each) |
| Manual — Visual/UX | N | X% | Human tester |
| Manual — Exploratory | N | X% | Human tester |
| Manual — Cross-browser | N | X% | BrowserStack / real devices |
| Manual — External dependency | N | X% | Human + staging environment |
| **Total** | **N** | **100%** | |

**2. Automation ROI assessment:**
For each Manual category, briefly assess whether investment in automation would pay off:
- **Visual/UX**: "Consider visual regression with Playwright screenshots + Percy/Chromatic if this area changes frequently"
- **Cross-browser**: "Consider expanding Playwright browser matrix (chromium, firefox, webkit) if cross-browser bugs have been reported"
- **External dependency**: "Consider contract tests (Pact) or recorded HTTP cassettes (VCR/Polly) if this service interaction is critical"

**3. Automation priority recommendation:**
Recommend which test cases to automate first based on:
- P0 Playwright E2E tests → automate immediately (highest user-facing risk)
- P0 API tests → automate immediately (fast feedback, high value)
- P1 Unit tests → automate in sprint (prevent regressions)
- P2 Performance tests → automate after feature stabilizes
- Manual tests → schedule for QA sprint, revisit for automation quarterly
