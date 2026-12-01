# AI / LLM Risk Assessment

Part of `bob-security-review`; steps named here without a file are in `../SKILL.md`.

Walk every item. Skip the entire step **only** if the feature has **zero** AI surface — verify this explicitly with a one-line statement in the report ("No LLM, agent, retrieval, or AI-generated content surface in this feature").

Reference frame: **OWASP LLM Top 10** (LLM01–LLM10). Treat every LLM input as untrusted; treat every LLM output as untrusted.

### 5a: LLM01 — Prompt Injection (Direct)

- [ ] User input that ends up in a system / developer prompt is delimited and treated as data, not instructions.
- [ ] System-prompt content is not constructible by the user (no admin overrides via user fields).
- [ ] Refusal / safety instructions are duplicated at the end of the prompt (instruction-position bias).
- [ ] If the feature accepts a "raw prompt" (power-user feature), it is gated behind the tightest role and rate-limited.

### 5b: LLM01 — Indirect Prompt Injection (Untrusted Content Read by the Model)

For every datum the LLM reads that originates outside the immediate user (RAG documents, web fetches, emails, file uploads, knowledge base entries, external tool output):

- [ ] The source is classified as untrusted; the orchestration layer wraps it in an explicit "untrusted content" delimiter the model is trained / instructed to ignore for instructions.
- [ ] Retrieved content is sanitized (HTML / markdown stripped of links, images, scripts before being placed in the prompt) when appropriate.
- [ ] Tool / function-calling decisions are not made on the basis of retrieved content alone — the user's original intent is the source of truth.
- [ ] System cannot be coerced into exfiltration of confidential data (chat history, other tenant data, secrets) via injected instructions.

### 5c: LLM02 — Insecure Output Handling

- [ ] LLM output is **never** trusted as code, SQL, shell command, URL, file path, HTML, or markdown rendered without sanitization.
- [ ] If LLM output is rendered to the UI, it goes through the same XSS-safe path as user content (escape, allow-list).
- [ ] If LLM output is executed (code interpreter, generated SQL, generated regex), the executor is a sandbox with explicit resource limits and no production credentials.
- [ ] Tool-calling arguments from the LLM are validated against a strict schema before execution; reject unknown fields.

### 5d: LLM03 — Training Data / Data Poisoning

- [ ] User content is **not** silently used for fine-tuning or model training without consent.
- [ ] If the feature contributes to retrieval indexes, write paths to those indexes are authenticated and reviewed (no anonymous index pollution).
- [ ] Data classification rules apply to training corpora the same way they apply to logs and exports.

### 5e: LLM04 — Model Denial of Service / Token Amplification

- [ ] Per-user and per-tenant token / spend caps are enforced.
- [ ] Long-running streaming responses have idle / total timeouts and back-pressure on slow consumers.
- [ ] No untrusted control over `max_tokens`, `n`, `temperature`, or model selection on expensive paths.
- [ ] Prompt assembly cannot blow up combinatorially (e.g., RAG over 1M chunks without TopK).

### 5f: LLM05 — Supply Chain (including Hallucinated / Slopsquatted Packages)

- [ ] Every new package introduced by AI-assisted code generation is verified against the official registry (correct namespace, plausible download counts, valid signatures).
- [ ] AI-suggested **non-existent or recently-registered** packages are flagged — these are a known phishing channel ("slopsquatting").
- [ ] Model weights / fine-tunes / embeddings are pulled from pinned, signed sources (no `:latest`).
- [ ] Tool / plugin definitions consumed by an agent are reviewed; no auto-install of community plugins.

### 5g: LLM06 — Sensitive Information Disclosure

- [ ] Prompts do **not** include secrets, API keys, internal hostnames, or other tenants' data.
- [ ] System prompt cannot be reconstructed via prompt-injection probes (verify by including a test in the test plan — see Step 7).
- [ ] LLM provider terms allow this data classification (no PHI sent to a non-BAA provider, no EU data sent to a non-DPA provider, no customer data retained for training).
- [ ] Outputs are reviewed for inadvertent disclosure of memorized training data when the feature exposes raw model output.

### 5h: LLM07 — Insecure Plugin / Tool Design

- [ ] Tools / functions exposed to the model have least-privilege scopes; no general-purpose `execute_sql`, `run_shell`, or unscoped HTTP fetcher.
- [ ] Tool inputs are validated server-side, regardless of what the model produced.
- [ ] Tool outputs that re-enter the prompt are wrapped as untrusted content (see 5b).
- [ ] Authentication for tools uses the user's permissions, not the agent's elevated identity (no "confused deputy").

### 5i: LLM08 — Excessive Agency

- [ ] Destructive actions (delete, share externally, send email, publish, payment) require an explicit **human-in-the-loop** approval — the model cannot complete them autonomously.
- [ ] Agent loops have step / time / cost caps and a kill switch.
- [ ] An audit trail captures every tool call the agent issued, with arguments and result hash.

### 5j: LLM09 — Overreliance / Hallucination

- [ ] User-facing AI output is labeled (e.g., "AI-generated — verify before sharing").
- [ ] For decisions with regulatory or safety impact, AI output is advisory only; the decision authority is a human or a deterministic system.
- [ ] Confidence / source-citation surfaces are present where the design promised them.

### 5k: LLM10 — Model & Prompt Theft

- [ ] System prompts and proprietary chains are not exposed via debug endpoints, logs, or error messages.
- [ ] Embedding / vector store contents are not directly downloadable in bulk by tenant users.
- [ ] Rate limits on completion endpoints make extraction-by-querying economically unattractive.

### 5l: AI-Assisted Code Generation Hygiene (Cross-cutting for this whole module)

The SDLC pipeline itself uses AI to generate spec → design → tests → code. Treat that pipeline as a first-class threat surface for this feature:

- [ ] Generated code does not import packages that could not be verified in the official registry (slopsquatting).
- [ ] Generated code does not contain placeholder credentials, hardcoded keys, or `TODO: secret` markers.
- [ ] Generated code does not silently disable security defaults (CSRF middleware, TLS verification, allow-list checks).
- [ ] Generated code does not introduce new outbound network calls (telemetry, "calling home") not present in the design.
- [ ] Generated code does not fabricate API surfaces / functions that look reasonable but do not exist (verify against repo / library docs).
