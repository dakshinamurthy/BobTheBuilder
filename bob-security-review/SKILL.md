---
name: bob-security-review
description: Performs a structured security review of a feature against the approved spec and technical design. Covers traditional application security (OWASP Top 10, CWE Top 25) and AI / LLM-specific risks (OWASP LLM Top 10), including prompt injection, indirect prompt injection, insecure output handling, hallucinated dependencies (slopsquatting), excessive agency, and sensitive data leakage in prompts. Use when running a security review of a feature or AI-generated code design.
---

# Security Review

Independent, design-level security review of a feature. Produces `security-review.md` containing the attack surface, asset inventory, findings (severity + category + suggested mitigation), and an explicit AI / LLM risk assessment for any feature that touches model inputs, model outputs, or AI-generated code.

It runs after design and before user flows and the test plan, so its findings shape abuse flows, security test cases, secure-by-default code and the review checklist.

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

- `feature-spec.md` (including §10 AI-Driven Profile and §11 Security Callouts) and `technical-design.md`
- `ui-mock.html` when present (UI-level threats: XSS surfaces, sensitive fields, uploads)
- AI features only: `prompt.md` (required; this review is the last gate before implementation uses it) and `golden-data.{md,json}` (expected; if missing, warn and flag the gap in Hand-Off Notes, without blocking)
- `.sdlc/config.yaml` with `models.review` set, for an independent reviewer

Every `SC-NNN` callout from groom (§11c) must end up **resolved** (linked to a finding) or **explicitly waived** with a reason (Steps 1 and 8).

## Steps

### Step 1: Read the context

From config: the auth model, framework, AI providers, secret stores and deployment surface. From the spec: roles, regulated data, AI usage, third-party integrations, tenancy, the §10 AI-Driven Profile, and every `SC-NNN` callout in §11 (keep them on a working list for Steps 4, 5 and 8). From the design: trust boundaries, contracts, data flow, persistence, async paths, flags. From the mock: inputs, uploads, embedded content, external links. For an AI feature, review `prompt.md` as the primary AI target per [references/prompt-review.md](references/prompt-review.md).

**Done when** every `SC-NNN` callout is on your working list and, for an AI feature, every issue found in `prompt.md` is noted for Steps 5 and 7.

### Step 2: Map the attack surface

List every entry point with **who can reach it** (anonymous, tenant user, other tenant, admin, internal service, model agent) and **what it can affect** (data, side effects, downstream services, model calls). Cover HTTP/RPC endpoints and webhooks, UI inputs, background workers, data imports, AI surfaces (prompts built from user data, tool calls, retrieval sources, agent loops), external services, secrets and config, and logs and telemetry.

**Done when** every entry point lists who can reach it and what it can affect.

### Step 3: Inventory assets and trust boundaries

For each piece of data: its classification (public, internal, confidential, restricted), whether it crosses a trust boundary (user → app, app → database, app → third party, app → LLM provider, LLM → tool), where and how long it's stored and who can read it, whether it's logged, and whether it's sent to a model or kept by a provider. Draw the trust-zone diagram (one subgraph per zone) and mark each crossing with its finding or mitigation.

**Done when** every piece of data has these answers and every crossing on the diagram is marked.

### Step 4: Threat Assessment by Category

Assess each traditional threat category in [references/threat-categories.md](references/threat-categories.md) (OWASP Top 10 / CWE Top 25) against the design: Gap, Risk, Mitigated or N/A, with evidence.

**Done when** every category has a status (N/A, Pass, Gap or Risk) with evidence, none skipped silently, and every finding cites its CWE or OWASP reference.

### Step 5: AI / LLM Risk Assessment (Mandatory when the feature touches an LLM, agent, RAG, or AI-generated content)

When the feature touches an LLM, agent, RAG or AI-generated content, assess every OWASP LLM Top 10 entry in [references/llm-risks.md](references/llm-risks.md). Otherwise record "No AI surface" in one line.

**Done when** every LLM01–LLM10 entry is assessed with its reference, or the review says "no AI surface" with a one-line reason.

### Step 6: Map Mitigations to the Design

For every Gap / Risk in Steps 4 and 5, propose a concrete mitigation that fits the existing architecture:

- **Where**: file / module / layer to change.
- **What**: specific control (e.g., "wrap user input in `<UNTRUSTED_CONTENT>` delimiter and pin the system prompt to instruct the model to ignore instructions inside it").
- **How verified**: the test that proves the mitigation (link this to a Test Plan / TDD entry in **Step 7**).

**Done when** every Gap and Risk has a mitigation with where, what, and the test that will verify it.

### Step 6b: Harden the Golden Dataset (only if `ai_driven: true` and `golden-data.{md,json}` exists)

Only when `ai_driven: true` and `golden-data.{md,json}` exist: add an adversarial `GD-NNN` case for every LLM Gap or Risk, per [references/golden-hardening.md](references/golden-hardening.md).

**Done when** every LLM Gap or Risk has an adversarial `GD-NNN` (or a one-line reason none is needed), and `golden-data.md` and `.json` agree.

### Step 7: Hand-off notes

Write explicit notes for each downstream phase:

- **User flows**: abuse and failure flows to map (e.g. a prompt injection in a shared note tries to read another tenant's data → refusal and audit log).
- **Test plan**: the `TC-SEC-` cases to adopt: authorisation bypass and IDOR per role and tenant, injection (SQL, NoSQL, command, SSRF, open redirect), XSS in every rendered text field, CSRF on every state-changing endpoint, rate limits, secrets in logs; and for AI features, direct and indirect prompt injection per input and untrusted source, tool-argument schema rejection, system-prompt extraction, sensitive data in prompts, and a dependency registry check (slopsquatting).
- **Implement**: secure-by-default constraints specific to this feature (e.g. all outbound URLs through the safe HTTP client; every LLM call through the gateway).
- **TDD**: fixtures the security tests need (malicious payloads, untrusted-content corpora, a mocked LLM returning crafted output).
- **Code review**: checklist items beyond the standard ones.
- **Golden dataset** (AI features): each new or changed `GD-NNN` with its category, finding ID and what it asserts; if the dataset is missing and couldn't be backfilled, a coverage-risk note for the test plan and implement phases.

**Done when** each note names the specific downstream artifact it's for; for an AI feature, required `prompt.md` edits are listed under Prompt edits and new `GD-NNN` cases under Golden Dataset, and a missing dataset is flagged as a coverage risk.

### Step 8: Compile `security-review.md`

Write `<artifact_dir>/<feature-slug>/security-review.md` in the format of [templates/security-review.md](templates/security-review.md).

**Verdict criteria**:

- **Approve**: No Critical or High findings. Mitigations for Medium / Low captured as hand-off notes.
- **Request Changes**: One or more High findings, or a Medium that materially affects user flows / test plan structure. The orchestrator should re-run design with the security feedback before proceeding.
- **Block**: One or more Critical findings (e.g., authZ-bypass-by-design, secrets in prompts to a non-DPA provider, missing isolation between tenants, autonomous destructive agent action without human gate).

**Done when** the report follows the template, opens with its TL;DR and the trust-zone diagram, has a CWE / OWASP / LLM Top 10 reference on every finding, lists every `SC-NNN` in the Groom Callout Resolution table as Resolved, Waived or Carried Forward, contains no PII, secrets or customer data, and its verdict follows the criteria above.
