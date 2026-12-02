---
name: bob-review
description: Reviews a feature's tests and source code against its SDLC artifacts using a separate review model. Use when reviewing implemented code, a feature branch before PRs, or an open pull request (optionally only what changed since the last review).
---

# Code Review

Reviews generated code against the SDLC artifacts (feature spec, technical design, test plan, task breakdown). Runs with a user-specified model to provide an independent review perspective.

**Two modes.** *Feature mode* (the steps below) reviews the whole feature branch as a pipeline phase. *PR mode* reviews an open pull request, or only the commits since the last recorded review, and can post the result to it; when the user names a PR or asks to review one, follow [references/pr-mode.md](references/pr-mode.md) instead.

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

- `feature-spec.md`, `technical-design.md`, `security-review.md`, `user-flows.md`, `test-plan.md`, `tasks.md`
- `docs/architecture.md` and the accepted ADRs in `docs/adr/`
- The files the feature changed (the feature-branch diff in each non-skipped repo), grouped by stack
- The latest `verify/<run-id>/report.md`: review only a build whose CI, launch and smoke-flow gates are green or whose red gate the user accepted; otherwise say so in the verdict
- AI features only: `golden-data.{md,json}`, `evals/eval-plan.md`, `evals/eval-report.md`
- `.sdlc/config.yaml` with `models.review` set: the review runs on a different model from the one that wrote the code; if it's unset, ask the user which model to use

## Stacks

Beyond the phase contract's stack rules: group the changed files by the stack whose `source_dirs` or `test_dir` holds them (list any file that matches none under `<unscoped>`, as it's probably misplaced); review each stack with its own language and framework rules; put a `Stack:` field on every finding (`<provider> ↔ <consumer>` for cross-stack contract mismatches); and give one verdict for the whole review, driven by the most severe finding in any stack.

## Steps

### Step 1: Set up the review

Confirm `models.review` (ask the user if it's unset) and that it differs from the model that wrote the code. Read the artifacts in Inputs; from `security-review.md`, note every Critical, High and Medium finding, since each must be addressed by code or a test.

**Done when** the review model is fixed and you have the list of security findings the code must answer.

### Step 2: Collect the changes

Take every source and test file the feature changed: the feature-branch diff in each non-skipped repo (`git -C <repo> diff --name-only origin/<base_branch>...HEAD`, plus uncommitted changes), falling back to the files recorded against `done` tasks in `tasks.md`. Group them by stack (see **Stacks**) and pair each source file with the tests that exercise it.

**Done when** every changed file is grouped by stack (or listed as unscoped) and paired with its tests.

### Step 3: Run the independent review

Launch a read-only sub-agent on `models.review` with the changed files, the artifacts, and the full text of [references/test-checklist.md](references/test-checklist.md) and [references/implementation-checklist.md](references/implementation-checklist.md) (it can't read them otherwise). It applies the test checklist to the tests (coverage, assertion quality, seams, independence, security tests, golden-dataset and eval results) and the implementation checklist to the code (completeness, correctness, design alignment, traditional and AI/LLM security, performance, conventions, scope).

Then check the architecture yourself against `templates/architecture-records.md` in BoB: every module, dependency and data store the code adds appears in `docs/architecture.md`; every map edit was proposed in the design's **Architecture Changes**; and no change contradicts an accepted ADR. A gap is a **Major** finding; contradicting an ADR without superseding it is **Critical**.

**Done when** the architecture check has a result, every checklist section has a result, and every finding has a severity, a `Stack:` field, the file and line, and the rule or artifact line it breaks.

### Step 4: Review the review

Run the meta-review in [references/meta-review.md](references/meta-review.md): missed areas, unsupported findings, severity calibration.

**Done when** the meta-review's corrections are applied to the findings.

### Step 5: Decide the verdict and write the report

Write `<artifact_dir>/<feature-slug>/review-code.md` in the format of [templates/review-code.md](templates/review-code.md).

- **Approve**: no critical or major findings.
- **Request Changes**: one or more major findings, no critical ones.
- **Block**: one or more critical findings.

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

**Done when** the report opens with its TL;DR, the verdict follows the rules above, every security-review finding is shown as addressed or not, and (AI features) the eval results and (always) the verification status are stated.

### Step 6: Present

Give the verdict, finding counts by severity, the critical and major findings, and the report's path.

**Done when** the user has the verdict, the counts, the critical and major findings and the report path.


The human review gate then applies:
- **If Approve**: Mark phase as completed, proceed to next phase
- **If Request Changes**: User reviews findings, may ask to re-run the implement phase for the affected tasks with fixes, then re-review
- **If Block**: User must address critical findings before proceeding
