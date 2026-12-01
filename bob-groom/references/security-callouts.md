# Security Challenge & Callouts

Part of `bob-groom`; steps named here without a file are in `../SKILL.md`.

Run a **lightweight security challenge** during grooming. The goal is to surface concerns **early** so the team is aware of them — **NOT to block the feature**. Findings here are recorded as **callouts** that flow into Phase 2b (Security Review) for deep analysis and resolution.

> **Important**: Groom is non-blocking on security. Even if you flag Critical-looking concerns here, the feature still proceeds to design. The formal verdict (Approve / Request Changes / Block) belongs to Phase 2b. Treat this step as a *triage*: surface concerns, do not adjudicate them.

### 3d.1: Walk the traditional security categories

For each row, mark **N/A**, **No Concern**, or **Callout**. For every Callout, capture: *concern*, *why it matters for this feature*, *suggested mitigation direction*, and *severity hint* (Info / Low / Medium / High — for triage only, not a verdict).

| Category | Trigger questions |
|---|---|
| **Sensitive data** | Does this feature collect, process, expose, or persist PII / PHI / PCI / credentials / secrets / customer payloads? Does it expand an existing sensitive flow? |
| **New attack surface** | Does this introduce a new public endpoint, file upload, embed, webhook, deeplink, or third-party integration? |
| **AuthN / AuthZ** | Does this introduce new roles, cross-tenant flows, sharing/delegation, impersonation, or "share-by-link" semantics? |
| **External dependencies** | Does this require new outbound network calls, third-party APIs, or new packages? Are any of those AI-suggested? |
| **Compliance / regulated data** | Does this touch regulated data (GDPR, HIPAA, PCI-DSS, SOC 2 control scope)? Region pinning? Retention / deletion obligations? |
| **Operational / abuse** | Could the feature be abused at scale (spam, scraping, account takeover, resource exhaustion)? Are there rate-limit gaps? |

### 3d.2: Walk the AI / LLM categories (only if `ai_driven: true`)

Reference frame: **OWASP LLM Top 10**. Same triage format — **N/A / No Concern / Callout**.

| Category | Trigger questions |
|---|---|
| **Direct prompt injection (LLM01a)** | Does the feature accept user-controllable text that ends up in any prompt the model sees? |
| **Indirect prompt injection (LLM01b)** | Does the model read content from RAG docs, file uploads, web fetches, tool outputs, or third-party systems? |
| **Insecure output handling (LLM02)** | Does LLM output flow into HTML / SQL / shell / code-eval / file paths / outbound URLs without validation? |
| **Sensitive data in prompts (LLM06)** | Will prompts include secrets, internal hostnames, customer data, or other tenants' content? Is the provider's DPA / BAA / data-retention posture acceptable? |
| **Excessive agency (LLM08)** | Can the LLM (directly or via tools) trigger destructive actions (delete, share externally, publish, send email, payment) without explicit human approval? |
| **Tool / plugin design (LLM07)** | Do exposed tools have least-privilege scopes? Can a model call `execute_sql`, `run_shell`, or an unscoped HTTP fetcher? |
| **Token / cost amplification (LLM04)** | Is there a per-user / per-tenant token or spend cap? Can untrusted input control `max_tokens`, `n`, model selection, or RAG TopK? |
| **Supply chain / slopsquatting (LLM05)** | Does the feature plan to introduce AI-suggested packages, plugins, or model weights? |
| **Hallucination / overreliance (LLM09)** | Will AI output drive decisions with regulatory, safety, or financial impact? Is the output advisory or authoritative? |
| **Model / prompt theft (LLM10)** | Could the system prompt or proprietary chains leak via debug endpoints, errors, or extraction-by-querying? |

### 3d.3: Record callouts in the spec

Write every Callout into the spec's **"Security Challenge & Callouts"** section using this row format:

| # | Category | Severity Hint | Concern | Why | Suggested Direction | For Phase 2b |
|---|---|---|---|---|---|---|
| SC-001 | LLM01b — Indirect Injection | High (hint) | RAG docs from third-party sources are read into the prompt. | Untrusted authors could embed instructions that exfiltrate other tenants' chat history. | Wrap retrieved content with `<UNTRUSTED_CONTENT>` delimiters and add a system-prompt instruction to ignore them. | **Yes — formal verdict required** |

**Rules for the callouts table:**

- Every Callout MUST have a unique `SC-NNN` ID, a category tag (traditional or LLM Top 10 code), a severity *hint*, and a "For Phase 2b" flag.
- The "For Phase 2b" column is **always Yes** unless the callout is purely Informational.
- Severity hint is **for triage only** — Phase 2b is the source of truth for the formal verdict.
- If the spec already addresses the concern in the NFR / Impact sections, still record the Callout and reference the section that mitigates it.

### 3d.4: User communication

Surface a one-line summary when presenting the spec (Step 9):

> *"This feature has N security callouts (M of which involve AI / LLM surfaces). Groom does not block on these — they are flagged for the Phase 2b Security Review."*

If `ai_driven: true`, also state:

> *"Feature is tagged as AI-driven. A draft `prompt.md` has been written to the artifact directory. The design phase will refine it; Phase 2b will harden it for prompt-injection and excessive-agency risks."*
