---
name: bob-security-review
description: Performs a structured security review of a feature against the approved spec and technical design. Covers traditional application security (OWASP Top 10, CWE Top 25) and AI / LLM-specific risks (OWASP LLM Top 10), including prompt injection, indirect prompt injection, insecure output handling, hallucinated dependencies (slopsquatting), excessive agency, and sensitive data leakage in prompts. Use when running a security review of a feature or AI-generated code design.
---

# Security Review

Independent, design-level security review of a feature. Produces `security-review.md` containing the attack surface, asset inventory, findings (severity + category + suggested mitigation), and an explicit AI / LLM risk assessment for any feature that touches model inputs, model outputs, or AI-generated code.

This phase runs **after** technical design (and any UI mocks) and **before** user flows / test plan, so its findings can shape user flows (auth-fail / abuse paths), test plan (security test cases), TDD (security test generation), implement (secure-by-default code), and code review (security checklist).

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Document Standard

Write the document per `templates/doc-standard.md` in BoB: TL;DR first, readable in 15–20 minutes by a junior engineer, every decision written down, MVP scope only. It outranks any step below that asks for more length.

## Prerequisites

- Approved `feature-spec.md` (requirements, acceptance criteria, AI / data dependencies, **AI-Driven Feature Profile (§10)**, **Security Challenge & Callouts (§11)** from groom Steps 3c–3d)
- Approved `technical-design.md` (architecture, API contracts, data model, trust boundaries)
- `prompt.md` — **REQUIRED if `ai_driven: true`**. The canonical prompt(s) the feature will pass to the LLM. Phase 2b is the last gate before implementation uses it.
- `golden-data.md` and `golden-data.json` — **EXPECTED if `ai_driven: true`** (drafted by groom §3c.5, refined by design §4d). Phase 2b appends adversarial `GD-NNN` cases (one per LLM Top 10 Gap / Risk) per Step 6b. If missing, Phase 2b warns and flags the gap in Hand-Off Notes — not a blocker.
- `.sdlc/config.yaml` with `models.review` configured (independent reviewer model)
- (Optional) `ui-mock.html` — informs UI-level threats (XSS surfaces, sensitive UI fields, file upload widgets)

## Inputs

The orchestrator passes:

1. The full content of `feature-spec.md`, `technical-design.md`, `ui-mock.html` (if present), `prompt.md` (if `ai_driven: true`), and `golden-data.md` + `golden-data.json` (if `ai_driven: true` and they exist)
2. `.sdlc/config.yaml`
3. Any KB context mapped to the **security_review** phase

> **Groom hand-off**: `feature-spec.md` §11c contains the `SC-NNN` callouts surfaced during grooming. Each callout MUST be **resolved** (linked to a finding) or **explicitly waived** (with rationale) in this review. See Step 1 and Step 8.

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **security_review** phase and apply them per [references/kb-guidance.md](references/kb-guidance.md).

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

### Step 3: Asset & Trust Boundary Inventory

For each piece of data the feature handles:

- **Classification**: `public`, `internal`, `confidential`, `restricted` (PII, PCI, PHI, credentials, secrets, model outputs that may contain user data).
- **Crosses trust boundary?** (user → app, app → db, app → third-party, app → LLM provider, LLM → tool).
- **Persisted?** Where, how long, who can read it.
- **Logged?** What ends up in logs / telemetry / error trackers.
- **Used in prompts / training?** Whether user content is sent to an LLM, retained by the provider, or reused for tuning.

Draw the trust-boundary diagram (Mermaid, one subgraph per trust zone) for every review; mark each crossing with its finding or mitigation.

### Step 4: Threat Assessment by Category

Assess each traditional threat category in [references/threat-categories.md](references/threat-categories.md) (OWASP Top 10 / CWE Top 25) against the design: Gap, Risk, Mitigated or N/A, with evidence.

### Step 5: AI / LLM Risk Assessment (Mandatory when the feature touches an LLM, agent, RAG, or AI-generated content)

When the feature touches an LLM, agent, RAG or AI-generated content, assess every OWASP LLM Top 10 entry in [references/llm-risks.md](references/llm-risks.md). Otherwise record "No AI surface" in one line.

### Step 6: Map Mitigations to the Design

For every Gap / Risk in Steps 4 and 5, propose a concrete mitigation that fits the existing architecture:

- **Where**: file / module / layer to change.
- **What**: specific control (e.g., "wrap user input in `<UNTRUSTED_CONTENT>` delimiter and pin the system prompt to instruct the model to ignore instructions inside it").
- **How verified**: the test that proves the mitigation (link this to a Test Plan / TDD entry in **Step 7**).

### Step 6b: Harden the Golden Dataset (only if `ai_driven: true` and `golden-data.{md,json}` exists)

Only when `ai_driven: true` and `golden-data.{md,json}` exist: add an adversarial `GD-NNN` case for every LLM Gap or Risk, per [references/golden-hardening.md](references/golden-hardening.md).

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

### Step 8: Compile `security-review.md`

Write the report to `<artifact_dir>/<feature-slug>/security-review.md`:

```markdown
# Security Review — <Feature Name>

## TL;DR

- *Verdict and the one finding that matters most.*
- *Counts by severity.*
- *What must change before the next phase.*

## Verdict: Approve | Request Changes | Block

## Executive Summary
<2–4 sentences: scope, AI surface, top risks, headline mitigations>

## Attack Surface
| Surface | Entry Point | Reachable By | Affects |
|---------|-------------|-------------|---------|
| ... | ... | ... | ... |

## Asset & Trust-Boundary Inventory

```mermaid
flowchart LR
    subgraph Untrusted
        U[User input / external content]
    end
    subgraph Service
        API[Endpoint] --> SVC[Service]
    end
    U --> API
```

*Caption: trust zones and every crossing; each crossing has a finding or a mitigation.*
| Asset | Classification | Crosses Boundary | Persisted | Logged | Used in Prompts / Training |
|-------|----------------|------------------|-----------|--------|-----------------------------|
| ... | ... | ... | ... | ... | ... |

## Findings
| # | Severity | Category | Reference (CWE / OWASP / LLM-Top-10) | Location (spec/design line) | Finding | Mitigation |
|---|----------|----------|--------------------------------------|------------------------------|---------|------------|
| 1 | Critical / High / Medium / Low / Info | AuthZ / Injection / LLM01 / ... | CWE-XXX or LLM01 | technical-design.md §3.2 | ... | ... |

## Groom Callout Resolution

*Every `SC-NNN` callout from `feature-spec.md` §11c MUST appear here. Status is one of: **Resolved** (linked to a finding), **Waived** (with rationale), or **Carried Forward** (to a later phase, with rationale).*

| Groom Callout | Category | Severity Hint (groom) | Resolution | Linked Finding | Rationale |
|---------------|----------|-----------------------|:----------:|:--------------:|-----------|
| SC-001 | LLM01b — Indirect Injection | High | Resolved | F-3 | Mitigation enforces `<UNTRUSTED_CONTENT>` wrapping in `llmGateway.invoke`. |

## AI / LLM Risk Assessment
<Summary of Step 5; mark each LLM01..LLM10 as N/A, Pass, Gap, or Risk with one-line rationale.>

## Mitigation Plan
<Numbered list of concrete actions tied to design locations; each action references the test that will verify it.>

## Hand-Off Notes
- **User Flows**: ...
- **Test Plan (TC-SEC-XXX)**: ...
- **TDD fixtures**: ...
- **Implementation constraints**: ...
- **Code Review additions**: ...
- **Prompt edits (`prompt.md`)** *(if `ai_driven`)*: concrete edits the design / implementation MUST apply (e.g., "tighten system-prompt refusal clause", "add `<UNTRUSTED_CONTENT>` wrapper around `{{retrieved_context}}`", "remove tool `execute_sql`; replace with `query_orders(filters)` schema-validated wrapper", "add per-tenant token cap of 50K/day in `llmGateway.invoke`").
- **Golden Dataset (`golden-data.{md,json}`)** *(if `ai_driven`)*: list of new / augmented `GD-NNN` cases produced by Step 6b — `<GD-NNN> | <category> | <originating finding ID> | <one-line description>`. Flag explicitly if the dataset was missing entirely.

## Verdict Rationale
<Why Approve / Request Changes / Block.>
```

**Verdict criteria**:

- **Approve**: No Critical or High findings. Mitigations for Medium / Low captured as hand-off notes.
- **Request Changes**: One or more High findings, or a Medium that materially affects user flows / test plan structure. The orchestrator should re-run design with the security feedback before proceeding.
- **Block**: One or more Critical findings (e.g., authZ-bypass-by-design, secrets in prompts to a non-DPA provider, missing isolation between tenants, autonomous destructive agent action without human gate).

### Step 9: Self-Review

Before presenting:

- [ ] Every category in Step 4 has a status (N/A / Pass / Gap / Risk) — no silent skips.
- [ ] Step 5 (AI / LLM) is either fully filled in **or** explicitly marked "no AI surface" with one-line justification.
- [ ] Every Gap / Risk has a mitigation, a target location, and a verification test idea.
- [ ] Hand-off notes name the **specific** downstream artifacts (test plan, TDD fixtures, implementation constraints, code-review checklist additions).
- [ ] CWE / OWASP / LLM Top 10 references are present for every finding.
- [ ] No PII / secrets / customer data appear in the report itself.
- [ ] **Every `SC-NNN` callout from groom §11c appears in the Groom Callout Resolution table** with status Resolved / Waived / Carried Forward.
- [ ] **If `ai_driven: true`**, `prompt.md` was reviewed and any required edits are listed under Hand-Off Notes → Prompt edits.
- [ ] **If `ai_driven: true`**, the golden dataset was hardened per Step 6b — every Step 5 LLM Top 10 Gap / Risk has at least one corresponding adversarial `GD-NNN` in `golden-data.{md,json}` (or an explicit one-line "no case needed" rationale); both files are byte-equivalent in content; new / augmented GDs are listed under Hand-Off Notes → Golden Dataset; if the dataset was missing entirely, the Hand-Off Notes flag this as a coverage risk for Phase 4 / Phase 6.
