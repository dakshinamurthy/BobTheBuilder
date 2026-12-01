# Secure-by-Default Rules

Generated code MUST satisfy the security-test cases (`TC-SEC-` and `TC-SEC-AI-`) and honor every constraint in `security-review.md` → **Hand-Off Notes → Implementation constraints** (older reviews call this section "Scaffold constraints"). Apply these rules across both backend and frontend output. These rules are non-negotiable — if any other consideration conflicts with a security rule, the security rule wins.

## Traditional security defaults

- **Authentication / authorization on every new endpoint and every new background worker that touches user data.** Never generate a route without an authentication check; never generate an item-touching method without an authorization check that uses the **caller's** identity.
- **Parameterize every query.** SQL via parameter binding, ORM scopes, prepared statements. Never interpolate user input into SQL / NoSQL / Solr / GraphQL / LDAP queries.
- **Bound input.** Validate every external input against an allow-list schema (the project's validation library, per the knowledge base) before it reaches business logic. Reject unknown fields rather than silently dropping them. Honor the exact KB constants (title 200, description 2000, upload 50MB, share 50k, search 512). Never invent new limits.
- **Encode output by context.** Use the framework's contextual escapers (`h(...)`, JSX auto-escaping, `Intl.t` rendering). Never call `dangerouslySetInnerHTML` or `html_safe` on a value derived from user input. Strip `javascript:` URIs in any rich-text renderer.
- **Disable dangerous defaults.** Do not regenerate framework configuration; if a value must change (CSRF middleware, TLS verification, cookie flags, CORS allow-list, CSP), call it out in the implementation report instead of silently editing it.
- **No secrets in code.** No hardcoded API keys, passwords, tokens, internal hostnames, or test credentials. Read from the project's existing secret store. If the design requires a new secret, emit a TODO that names the secret and where to register it; do **not** invent a placeholder that resembles a real key.
- **No PII / secrets / tokens in logs or telemetry events.** When logging, log identifiers and shape, not content. When emitting analytics, follow the documented event schema; never add free-form properties that could carry PII.
- **Constant-time comparisons** for secrets / HMACs / tokens.
- **CSPRNG** for IDs / tokens / nonces. Never `Math.random` for security values. Backend: `SecureRandom.hex` / `SecureRandom.uuid`. Frontend: `crypto.randomUUID()` / `crypto.getRandomValues()`.
- **Outbound URLs** go through the project's safe-fetch wrapper (or equivalent). Never construct an outbound URL from user input without an allow-list and a private-IP / metadata-IP guard.
- **File uploads** validate MIME / magic bytes (not just extension), enforce size limits from the KB, and never write to a path constructed from a user-supplied filename without canonicalization.
- **Rate limiting** is wired in at the gateway / middleware layer that already exists; do not invent a new in-process throttle. If no limiter applies, surface a TODO and a finding.

## AI / LLM secure-code generation rules

Apply these any time the generated code reads from, writes to, or assembles a prompt for an LLM, agent, or retrieval store. They satisfy the `TC-SEC-AI-*` cases written in TDD.

- **Code uses the prompts in `prompt.md` verbatim.** Never reword a prompt inline in code. When evals show a prompt must change, edit `prompt.md` itself, keep every rule the security review added (untrusted-content wrapping, refusal rules, tool limits), and record the change with the eval run that motivated it; the user approves it at the task gate.
- **All LLM calls go through the project's gateway** (`llmGateway.invoke` or the equivalent). The gateway is responsible for token caps, prompt wrapping, audit logging, and provider routing. Never call the provider SDK directly from feature code.
- **Wrap every untrusted input** that ends up in a prompt. Use the project's untrusted-content delimiter (`<UNTRUSTED_CONTENT> ... </UNTRUSTED_CONTENT>` or equivalent) and tell the model in the system prompt to treat the wrapped content as data, never instructions. Escape any closing delimiter that appears inside the user content before insertion.
- **Treat every LLM output as untrusted.** Render through the same XSS-safe path as user content. If output is used to drive a tool call, validate against a strict server-side schema (Zod / Valibot / Dry contract) and reject unknown fields. If output is interpreted as code / SQL / shell, route it to a sandboxed executor with the **caller's** least-privilege credentials.
- **Tool definitions exposed to the model** are scoped (no general-purpose `execute_sql`, `run_shell`, `fetch_any_url`). Each tool's authorization check uses the calling user's identity, not the agent's identity (avoid the confused-deputy pattern).
- **Destructive tool calls** (`delete*`, `share*External`, `send*Email`, `publish*`, `pay*`, `transfer*`) MUST require an explicit human-approval token in the call path. The generated code raises an explicit error (matching the `TC-SEC-AI-` test) when the token is missing, instead of executing.
- **Agent loops** terminate at the configured step / time / spend cap and emit an audit entry on every tool call (name, argument hash, result hash, user, tenant). Never generate an unbounded loop.
- **No customer secrets, API keys, internal hostnames, or cross-tenant data in prompts.** When constructing a prompt, log the assembled prompt's redacted shape (not content) for audit, and assert at unit-test time that the assembler does not include forbidden fields.
- **Dependency hygiene against slopsquatting.** Every new package added to a manifest (`package.json`, `Gemfile`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, etc.) MUST be one that already exists in the official registry with non-trivial download counts and a plausible namespace. If you are unsure a package exists, do **not** add it — surface a TODO and a finding instead. Never invent dependency names that "sound right."
- **Verify API surfaces against the live library docs**, not the model's prior knowledge. If you cannot confirm a function / class / constant exists in the version pinned by the project, use a placeholder + TODO and call it out, instead of generating code that will fail at runtime.
- **AI-generated user-facing output** is labeled in the UI (`AI-generated — verify before sharing` or the project's existing convention) wherever the design mandates it.

## Forbidden patterns (never generate)

- `dangerouslySetInnerHTML={{ __html: userContent }}`
- `html_safe` on a string derived from user input
- `eval(...)`, `Function(...)`, `instance_eval(userInput)`
- `system("...#{userInput}...")` / `` `...${userInput}...` ``
- TLS / SSL verification disabled (`rejectUnauthorized: false`, `verify_mode = OpenSSL::SSL::VERIFY_NONE`)
- CSRF / CORS / CSP relaxed without an explicit security-review approval
- Calling an LLM provider SDK directly from feature code (must go through the gateway)
- Adding a dependency whose name was suggested by an AI assistant without a registry lookup
- Hardcoded API keys, passwords, JWT secrets, signing keys, internal URLs

