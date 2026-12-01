---
name: bob-security-review
description: Performs a structured security review of a feature against the approved spec and technical design. Covers traditional application security (OWASP Top 10, CWE Top 25) and AI / LLM-specific risks (OWASP LLM Top 10), including prompt injection, indirect prompt injection, insecure output handling, hallucinated dependencies (slopsquatting), excessive agency, and sensitive data leakage in prompts. Use when running a security review of a feature or AI-generated code design.
---

# Security Review

Independent, design-level security review of a feature. Produces `security-review.md` containing the attack surface, asset inventory, findings (severity + category + suggested mitigation), and an explicit AI / LLM risk assessment for any feature that touches model inputs, model outputs, or AI-generated code.

This phase runs **after** technical design (and any UI mocks) and **before** user flows / test plan, so its findings can shape user flows (auth-fail / abuse paths), test plan (security test cases), TDD (security test generation), implement (secure-by-default code), and code review (security checklist).

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

- `feature-spec.md` (including §10 AI-Driven Profile and §11 Security Callouts) and `technical-design.md`
- `ui-mock.html` when present (UI-level threats: XSS surfaces, sensitive fields, uploads)
- AI features only: `prompt.md` (required; this review is the last gate before implementation uses it) and `golden-data.{md,json}` (expected; if missing, warn and flag the gap in Hand-Off Notes, without blocking)
- `.sdlc/config.yaml` with `models.review` set, for an independent reviewer

Every `SC-NNN` callout from groom (§11c) must end up **resolved** (linked to a finding) or **explicitly waived** with a reason (Steps 1 and 8).

## Instructions

### Step 1: Read Context

1. Read `.sdlc/config.yaml` — note auth model, framework, AI providers, secret stores, deployment surface.
2. Read `feature-spec.md`:
   - Extract user roles, regulated data, AI / LLM usage, third-party integrations, tenancy model.
   - Read **§10 — AI-Driven Feature Profile**: note `ai_driven`, AI Surface Kind, provider, model, untrusted-content sources, tool calling, destructive actions, data classification.
   - Read **§11 — Security Challenge & Callouts**: capture every `SC-NNN` row. Each callout MUST be resolved or explicitly waived in Step 8. Track them in a working list as you walk Steps 4 and 5.
3. Read `technical-design.md` — extract trust boundaries, API contracts, data flow, persistence, async/queue paths, feature flags, observability.
4. Read `ui-mock.html` (if present) — note input fields, file uploads, embedded content, links to external systems.
5. Read `prompt.md` (if `ai_driven: true`):
   - Treat the system prompt, user prompt template, untrusted-content wrapping, and tool definitions as **Phase 2b's primary AI-surface target**.
   - Walk every prompt for: instruction leakage, role confusion, missing untrusted-content delimiters, ambiguous refusal instructions, missing output-format constraints, secrets in prompt, customer data in prompt.
   - For tool definitions, verify least-privilege scopes, server-side schema validation requirements, and human-approval requirements for destructive tools.
   - Findings here MUST surface in Step 5 (LLM01a–LLM10) **and** in Step 7 hand-off notes as concrete edits to `prompt.md`.

**Done when** every `SC-NNN` callout from groom is on your working list and, for an AI feature, every issue found in `prompt.md` is noted for Steps 5 and 7.

### Step 2: Map the Attack Surface

Produce an explicit attack-surface inventory before scoring threats. For each entry, capture: **entry point**, **who can reach it** (anonymous / tenant user / cross-tenant / admin / internal service / model agent), and **what it can affect** (data store, side effect, downstream service, model invocation).

| Surface | Examples |
|--------|----------|
| HTTP / RPC endpoints | New routes, modified routes, webhooks |
| UI inputs | Forms, search, file upload, rich text, embedded URLs |
| Background workers | Queues, schedulers, cron, async jobs reading user-controlled data |
| Data ingestion | Imports, webhooks, third-party syncs |
| AI / LLM surfaces | Prompts assembled from user data, tool/function calling, retrieval (RAG) sources, agent loops |
| External services | Third-party APIs, identity providers, payment, storage, mail |
| Secrets & config | New env vars, secret stores, config files, feature flags |
| Logs & telemetry | New log events, analytics events, error reports (potential PII / secret leakage) |

**Done when** every entry point lists who can reach it and what it can affect.

### Step 3: Asset & Trust Boundary Inventory

For each piece of data the feature handles:

- **Classification**: `public`, `internal`, `confidential`, `restricted` (PII, PCI, PHI, credentials, secrets, model outputs that may contain user data).
- **Crosses trust boundary?** (user → app, app → db, app → third-party, app → LLM provider, LLM → tool).
- **Persisted?** Where, how long, who can read it.
- **Logged?** What ends up in logs / telemetry / error trackers.
- **Used in prompts / training?** Whether user content is sent to an LLM, retained by the provider, or reused for tuning.

Draw the trust-boundary diagram (Mermaid, one subgraph per trust zone) for every review; mark each crossing with its finding or mitigation.

**Done when** every piece of data has its classification and the boundary, persistence, logging and prompt answers, and the trust-zone diagram marks each crossing with a finding or mitigation.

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

### Step 7: Hand-Off to Downstream Phases

Emit explicit hand-off notes the orchestrator will pass forward:

1. **For `bob-user-flows`**: a list of abuse / failure flows to map (e.g., "anonymous user submits prompt-injection in shared note → assistant tries to read another tenant's data → expected: refusal + audit log").
2. **For `bob-test-plan`**: an explicit list of **security test cases** (TC-SEC-XXX) including:
   - Traditional: AuthZ bypass, IDOR per role/tenant, injection (SQL / NoSQL / command / SSRF / open redirect), XSS in every text field rendered, CSRF on every state-changing endpoint, rate-limit enforcement, secret-leak in logs.
   - **AI / LLM**: direct prompt injection on each LLM-facing input, indirect prompt injection via every untrusted source the model reads, tool-arg schema-violation rejection, system-prompt extraction probe, sensitive-data-in-prompt unit test, slopsquatting check on dependency manifest.
3. **For `bob-tdd`**: any test fixtures the security cases need (fake malicious payloads, untrusted-content corpora, mocked LLM provider returning crafted output).
4. **For `bob-implement`**: explicit secure-by-default constraints (e.g., "all outbound URLs MUST go through `httpClient.fetchSafe`", "every LLM call MUST go through `llmGateway.invoke` which enforces token caps and prompt wrapping").
5. **For `bob-code-review`**: any feature-specific items to add to the security checklist beyond the standard one.
6. **For the Golden Dataset (`golden-data.{md,json}`)** *(only if `ai_driven: true`)*: list every new or augmented `GD-NNN` case added in Step 6b with its `category`, originating finding ID, and the specific payload / assertion it codifies. If the dataset was missing entirely and could not be backfilled in this review, surface that as an explicit risk note for the Phase 4 (Test Plan) and Phase 7 (Implement) phases to handle.

**Done when** each note names the specific downstream artifact it's for; for an AI feature, required `prompt.md` edits are listed under Prompt edits and new `GD-NNN` cases under Golden Dataset, and a missing dataset is flagged as a coverage risk.

### Step 8: Compile `security-review.md`

Write the report to `<artifact_dir>/<feature-slug>/security-review.md`:

Use the format in [templates/security-review.md](templates/security-review.md).

**Verdict criteria**:

- **Approve**: No Critical or High findings. Mitigations for Medium / Low captured as hand-off notes.
- **Request Changes**: One or more High findings, or a Medium that materially affects user flows / test plan structure. The orchestrator should re-run design with the security feedback before proceeding.
- **Block**: One or more Critical findings (e.g., authZ-bypass-by-design, secrets in prompts to a non-DPA provider, missing isolation between tenants, autonomous destructive agent action without human gate).

**Done when** the report follows the template, opens with its TL;DR and the trust-zone diagram, has a CWE / OWASP / LLM Top 10 reference on every finding, lists every `SC-NNN` in the Groom Callout Resolution table as Resolved, Waived or Carried Forward, contains no PII, secrets or customer data, and its verdict follows the criteria above.
