# Threat Assessment by Category

Part of `bob-security-review`; steps named here without a file are in `../SKILL.md`.

Walk every category. Mark each as **N/A**, **Pass** (already covered by the design), **Gap** (mitigation missing or unclear), or **Risk** (mitigation insufficient for the data classification). Cite the exact location in `technical-design.md` / `feature-spec.md` for every Gap or Risk.

### 4a: Identification & Authentication

- [ ] Authentication required where expected; no anonymous access to confidential data.
- [ ] Session / token handling matches the existing pattern (no homegrown auth).
- [ ] MFA / step-up auth requirements are inherited correctly.
- [ ] Credential storage uses the platform's hashing (bcrypt / argon2 / scrypt) — never reversible.
- [ ] Password reset / account recovery flows are not introduced by this feature without explicit design.
- [ ] OAuth / SAML / OIDC configurations are unchanged or explicitly updated with state / PKCE / nonce.

### 4b: Authorization (Access Control)

- [ ] Every state-changing endpoint enforces role + resource-level checks (no IDOR).
- [ ] Multi-tenant isolation is preserved (no global queries that leak across tenants).
- [ ] Group / list / item-level access is honored by all read paths (lists, search, exports, AI retrieval).
- [ ] Privilege escalation paths (delegated admin, impersonation, share-by-link) are bounded.
- [ ] Feature flags cannot be used to bypass authorization (flag OFF = same or stricter behavior).

### 4c: Input Validation & Injection

- [ ] SQL / NoSQL / ORM queries are parameterized; no string interpolation of user input.
- [ ] OS command / shell calls avoid user input; if unavoidable, use `execve`-style argv lists, never a single command string.
- [ ] LDAP / XPath / template / GraphQL / Solr / regex injection vectors are explicitly considered.
- [ ] Mass-assignment / over-posting is bounded by an allow-list, not deny-list.
- [ ] File uploads validate MIME / magic bytes (not extension), enforce size, scan or sandbox.
- [ ] SSRF: outbound URLs from user input are validated against an allow-list and resolved against private IP ranges.
- [ ] Open redirects / unsafe `Location` headers are prevented.
- [ ] Deserialization of untrusted input uses safe formats (JSON over YAML / pickle / Marshal).

### 4d: Output Encoding

- [ ] HTML / JS / URL / CSS / JSON output uses contextual escaping (templating engine defaults, CSP nonces).
- [ ] Rich-text / Lexical / Markdown rendering blocks `javascript:` URIs, `srcdoc`, dangerous `iframe`/`object` embeds.
- [ ] Content-Security-Policy is unchanged or explicitly tightened.
- [ ] Reflected error messages do not echo unsanitized input.

### 4e: Sensitive Data Handling

- [ ] Encryption in transit (TLS) and at rest (provider-managed or KMS) is in place for confidential / restricted data.
- [ ] Secrets are never committed, never logged, never returned in API responses.
- [ ] PII / PCI / PHI data flows are documented and minimized (data-minimization principle).
- [ ] Backups, snapshots, and log retention inherit the same classification.
- [ ] Cross-region / cross-tenant data movement is explicitly approved.

### 4f: Cryptography

- [ ] No MD5 / SHA-1 / DES / RC4 used for security purposes.
- [ ] Random tokens / IDs use a CSPRNG (e.g., `SecureRandom`, `crypto.randomUUID`), not `Math.random`.
- [ ] Key rotation and storage follow existing platform patterns.
- [ ] HMAC / signature verification uses constant-time comparison.

### 4g: Cross-Cutting Web

- [ ] CSRF protection on all state-changing endpoints (or stateless tokens with `SameSite=Strict/Lax` cookies).
- [ ] Cookie flags: `HttpOnly`, `Secure`, `SameSite` match the existing baseline.
- [ ] CORS allow-list does not introduce wildcard origins for credentialed requests.
- [ ] Security headers preserved: CSP, HSTS, X-Content-Type-Options, X-Frame-Options / `frame-ancestors`.
- [ ] Clickjacking-sensitive UI (auth, payment) cannot be embedded.

### 4h: Supply Chain

- [ ] New dependencies are pinned, lockfile-committed, and from a trusted registry / namespace.
- [ ] No typosquatted / squatted package names (especially relevant for AI-suggested deps — see **Step 5g**).
- [ ] License compatibility is acceptable (avoid copyleft surprises in proprietary code).
- [ ] CVE / SCA scan ran clean on new dependencies, or known CVEs are documented and accepted.

### 4i: Misconfiguration

- [ ] No `debug=true` / verbose stack traces in production.
- [ ] Default credentials / open management endpoints disabled.
- [ ] Cloud IAM grants follow least privilege; no wildcard roles introduced.
- [ ] New feature flags default to OFF in production until rollout.

### 4j: Logging & Monitoring

- [ ] No PII / secrets / tokens in logs (review every new log line).
- [ ] Audit trail captures security-relevant events (auth, role change, data export, share).
- [ ] Alerts on auth failures, rate-limit breaches, privilege escalations, anomalous LLM usage.
- [ ] Log retention matches data classification.

### 4k: Rate Limiting & Resource Exhaustion

- [ ] New endpoints have rate limits (per IP, per tenant, per user) and cost-aware limits for expensive paths (search, export, LLM calls).
- [ ] Account lockout / login throttling does not enable enumeration.
- [ ] Regex / parsers / decompressors are bounded (no ReDoS, zip-bomb, billion-laughs).
- [ ] LLM usage has token / spend caps per tenant and per user.

### 4l: Business Logic & Race Conditions

- [ ] Race / TOCTOU conditions on state changes (auth check vs. write) are mitigated.
- [ ] State-machine transitions cannot be skipped via crafted inputs (e.g., `staged → published` without review).
- [ ] Idempotency keys protect against replay on payment / share / invite endpoints.
- [ ] Workflow approvals cannot be self-approved (segregation of duties).
