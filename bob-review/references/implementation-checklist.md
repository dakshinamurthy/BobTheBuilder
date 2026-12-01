# Implementation Review Checklist

Part of `bob-review`; steps named here without a file are in `../SKILL.md`.

The reviewer evaluates the source code against these criteria:

### 5a: Correctness

- [ ] Source code implements the behavior described in the technical design
- [ ] Feature flag gating is correctly implemented (flag OFF = zero behavior change)
- [ ] All branches in the dispatcher/router are reachable and correct
- [ ] Method signatures match what the tests expect
- [ ] Return types and data shapes match API contracts in technical-design.md
- [ ] The implementation is complete: no stubs, return values hardcoded only to satisfy a test, or `TODO: implement` placeholders; every acceptance criterion in `tasks.md` for the in-scope stacks is met (remaining TODOs are limited to unverifiable dependencies, APIs or secrets and are listed in the implementation report)

### 5b: Security (mandatory — every Critical / High / Medium finding in `security-review.md` must be addressed)

#### 5b.1: Traditional security (cite CWE / OWASP Top 10 on every finding raised)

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

#### 5b.2: AI / LLM security (mandatory whenever the code reads from / writes to / assembles a prompt for an LLM, agent, or retrieval store — cite OWASP LLM Top 10 ID on every finding)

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

#### 5b.3: Forbidden patterns (Critical finding on detection)

- [ ] No `dangerouslySetInnerHTML` on user- or LLM-derived content
- [ ] No `html_safe` on user- or LLM-derived content
- [ ] No `eval` / `new Function` / `instance_eval(userInput)`
- [ ] No `system("...#{userInput}...")` / shell interpolation of user input
- [ ] No TLS verification disabled (`rejectUnauthorized: false`, `VERIFY_NONE`)
- [ ] No CSRF / CORS / CSP relaxations without an explicit security-review approval
- [ ] No direct LLM provider SDK calls bypassing the project gateway
- [ ] No hardcoded API keys, JWT secrets, signing keys, or credentials

### 5c: Performance

- [ ] No N+1 query patterns introduced
- [ ] No unbounded loops or collections (limits applied where needed)
- [ ] No blocking external calls in the request path without timeout
- [ ] Cache-friendly patterns used where applicable
- [ ] Query complexity is bounded (e.g., group count capped)

### 5d: Code Quality

- [ ] Follows existing codebase conventions and patterns
- [ ] No dead code or unreachable branches
- [ ] Method/variable names are clear and consistent with the codebase
- [ ] No unnecessary code duplication
- [ ] Error handling follows existing patterns

### 5d.1: Readability (`templates/readable-code.md` in BoB)

- [ ] The linter enforces the readable-code limits and passes; every exceeded limit has a `limit:` reason (unexplained: **Major**)
- [ ] Each module's purpose fits in one sentence and matches its entry in `docs/architecture.md`
- [ ] No wrapper, base class, factory, interface or option with only one real use (**Minor**; **Major** when it hides the behaviour)
- [ ] Control flow is plain: no metaprogramming, reflection or type-level tricks where a plain function works
- [ ] Comments explain why (linking `D-N` or ADR), not what; no commented-out code
- [ ] Trace test (§3): the main user action is 6 hops or fewer and every file on it is mapped (fails: **Major**)

### 5e: Backward Compatibility

- [ ] API response shape is unchanged (or changes are documented)
- [ ] Existing functionality works identically when feature flag is OFF
- [ ] No unintended side effects on existing features
- [ ] Existing tests still pass (no regressions)

### 5f: Test Alignment

- [ ] Every source code method/branch has at least one test covering it
- [ ] Test assertions match the actual implementation behavior
- [ ] No source code paths exist without corresponding test coverage

### 5g: Product Terminology

- [ ] Names, comments, user-facing strings and docs use the product's own terms for its concepts (per `GLOSSARY.md` or the KB style guide), one term per concept

### 5h: Knowledge Base Pattern Compliance (when KB is loaded)

- [ ] Code follows the style guide's conventions (imports, naming, formatting, logging, i18n); skip what tooling enforces
- [ ] Each concern uses the pattern the KB documents for it (validation, error responses, integrations, accessibility); cite the pattern ID for any mismatch
- [ ] No known bug pattern from the KB index reappears in the touched code areas
- [ ] Hardcoded values match the KB's documented constants
- [ ] No drive-by changes the style guide forbids in feature work (e.g. converting file types or rewriting unrelated code)

### 5i: Observability Completeness

- [ ] Every observability item the design puts in the MVP is instrumented, with the properties the design names
- [ ] No integration, dependency, event, dashboard or alert was added that the design doesn't put in the MVP (scope creep)
