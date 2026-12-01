---
name: bob-code-review
description: Reviews a feature's tests and source code against its SDLC artifacts using a separate review model. Use when reviewing implemented code, its tests, or a feature branch before PRs.
---

# Code Review

Reviews generated code against the SDLC artifacts (feature spec, technical design, test plan, task breakdown). Runs with a user-specified model to provide an independent review perspective.

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

- `feature-spec.md`, `technical-design.md`, `security-review.md`, `user-flows.md`, `test-plan.md`, `tasks.md`
- The files the feature changed (the feature-branch diff in each non-skipped repo), grouped by stack
- The latest `verify/<run-id>/report.md`: review only a build whose CI, launch and smoke-flow gates are green or whose red gate the user accepted; otherwise say so in the verdict
- AI features only: `golden-data.{md,json}`, `evals/eval-plan.md`, `evals/eval-report.md`
- `.sdlc/config.yaml` with `models.review` set: the review runs on a different model from the one that wrote the code; if it's unset, ask the user which model to use

## Stacks

Beyond the phase contract's stack rules: group the changed files by the stack whose `source_dirs` or `test_dir` holds them (list any file that matches none under `<unscoped>`, as it's probably misplaced); review each stack with its own language and framework rules; put a `Stack:` field on every finding (`<provider> ↔ <consumer>` for cross-stack contract mismatches); and give one verdict for the whole review, driven by the most severe finding in any stack.

## Instructions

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
3. The full contents of `references/test-checklist.md` and `references/implementation-checklist.md` (the sub-agent can't read them otherwise)
4. Instructions to produce a structured review report

The subagent should be launched in **readonly mode** to ensure it only analyzes and does not modify files.

### Step 4: Test Quality Checklist

The reviewer applies [references/test-checklist.md](references/test-checklist.md) to the feature's test files: coverage, assertion quality, seams, independence, security tests and golden-dataset coverage.

### Step 5: Implementation Review Checklist

The reviewer applies [references/implementation-checklist.md](references/implementation-checklist.md) to the source code: completeness, correctness, design alignment, security (traditional and AI/LLM), performance, conventions, observability and scope.

### Step 5b: Meta-Review — LLM Reviewing the Review

After the review, run a second pass that checks the review itself (missed areas, unsupported findings, severity calibration) per [references/meta-review.md](references/meta-review.md).

### Step 6: Compile Review Report

Compile the subagent's findings into a structured report.

**Report structure:**

```markdown
# Code Review: <Feature Name>

## TL;DR

- *Verdict and the one finding that matters most.*
- *Counts by severity.*
- *What must change before the next phase.*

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
