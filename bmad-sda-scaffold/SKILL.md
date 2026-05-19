---
name: bmad-sda-scaffold
description: Generates source code scaffolding that makes all TDD tests pass, with an iterative fix loop. Use when scaffolding feature code, implementing from tests, or making TDD tests green.
---

# Code Scaffolding

Generates the minimal source code needed to make all TDD tests pass (the "green" phase of TDD).

## Prerequisites

- Generated test files from the TDD phase (failing tests in project test dirs, including `TC-SEC-` and `TC-SEC-AI-` security tests)
- Approved `technical-design.md` (architecture, data model, API contracts)
- Approved `security-review.md` (Mitigation Plan and **Hand-Off Notes → Scaffold constraints** — these are MANDATORY constraints on generated code)
- Approved `tasks.md` (file paths, acceptance criteria)
- `.sdlc/config.yaml` (source directories, frameworks)
- **Normalized stack list and `stacks_in_scope`** passed in by the orchestrator (see `bmad-sda-orchestrate/SKILL.md` → "Stack Resolution & Multi-Stack Handling"). The orchestrator hands you a `stacks` object plus `stacks_in_scope`.

## Multi-Stack Iteration (read before Step 1)

When the project configures multiple backend stacks and/or multiple frontend stacks, this skill MUST scaffold source code **once per in-scope stack** — each using that stack's own `language`, `framework`, and `source_dirs`. Do NOT collapse stacks into a single output directory.

Procedure:

1. Read `progress.yaml.stacks_in_scope`. Filter the orchestrator-supplied `stacks.backends[]` and `stacks.frontends[]` to only the entries whose `name` appears in the list.
2. For each filtered stack, run the rest of this skill scoped to that stack: substitute the stack's `language` / `framework` into the style / pattern checks, write files only into the stack's `source_dirs`, make the failing tests under that stack's `test_dir` go green.
3. Repos that the orchestrator marked `action: skipped` in `progress.yaml.source_control.repos.<root>` MUST be silently dropped — every stack whose `source_dirs` resolve to a skipped repo is out of scope for scaffolding, even if it appears in `stacks_in_scope`. Surface the skip in your self-review summary.
4. Stacks are completed in `stacks_in_scope` declaration order.
5. When `stacks_in_scope` is unset or empty, default to every configured stack (single-stack backward compatibility).

The single-stack KB / pattern guidance below (Ruby on Rails / React / etc.) describes the per-stack work. Apply it N times, once per in-scope stack, swapping framework details to match.

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **scaffold** phase. Use them as follows:

- **Style guide**: The authoritative reference for ALL generated code. Every line must conform:
  - Imports: `~` alias for `./client`, `simple-import-sort` ordering, `import type` for type-only imports, no direct `React` import
  - React: Functional components + hooks, named exports, `use*` prefix for hooks
  - Redux: `createSlice`, default export for reducer, named exports for actions; JS uses object `extraReducers`, TS uses builder callback
  - Naming: PascalCase components, camelCase hooks/helpers, UPPER_SNAKE_CASE constants
  - SCSS: CSS Modules with `*.module.scss`, import as default
  - i18n: `Intl.t('key', 'Default')` for all translatable strings
  - Logging: `@highspot/logger` (never `console.log`)
  - Formatting: `printWidth: 120`, `singleQuote: true`, `trailingComma: 'es5'`
- **Repo structure**: Use to place new files in the correct directories and find existing sibling files as implementation examples.
- **Backend patterns** (e.g., `patterns_backend_ruby.md`): When generating backend code:
  - Use `raise ValidationError.new(...)` for single-point failures, `Dry::Validation::Contract` for multi-field schemas
  - Use `halt 400, json(validation_error.errors)` for API error responses (note: `.errors` not `.as_json`)
  - Use `Hspt::Intl.t("hash", "Default")` for all user-facing messages
  - Use `.to_s.strip.empty?` instead of `.empty?` for nil-safe checks
- **Frontend patterns** (e.g., `patterns_frontend_react.md`): When generating frontend code:
  - Choose the correct validation system (Formik+Yup for modals, Valibot for block settings, getPropertyErrors for designer) — reference the decision tree (§8)
  - Add `optional(type, defaultValue)` for new Valibot schema fields
  - Add new error paths to `FORM_*_PATHS` and `FORM_*_ERROR_SUMMARY_CONFIG`
  - Use `Fields.getErrors()` and `Fields.strings.required()` for Formik field errors
  - Use `safeParseWithDefaultsAndLog` (never throws) for Valibot parsing
  - Implement `useValidationProps` for Pitches (distinct from `useValidation`)
  - Ensure frontend `Intl.t` keys match backend `Hspt::Intl.t` keys for cross-layer parity
- **Validation limits** (`patterns_validation_complete.md`): Use the KEY CONSTANTS table for exact limit values in generated code. Never hardcode limits that differ from the documented constants (e.g., title must be 200 not 255, upload must use the correct tier). Use `validate_required_new` (not `validate_required`) in new backend code. Reference the feature-specific validation catalog when generating code for Training, Pitches, Settings, Upload/Share, PageDesigner, or Digital Room — each has documented Yup/Valibot patterns to follow.
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): When generating code that integrates with Magma:
  - Use `MagmaRequestHandler` for HTTP calls — never call Magma directly
  - Handle Magma HTTP errors and GraphQL errors per the documented patterns
  - Set `item.pipeline_status` / `item.pipeline_error` correctly
  - Use documented constants (`MAGMA_*`) — don't invent new ones
  - For analytics frontend: use TS types for blueprint structures, `validateReportBlueprintFieldReferences` for field scrubbing, `checkRequirements` for dataset gating
- **Bug patterns** (`fix_knowledge_base.md`): Avoid reintroducing known bugs. When generating code in areas with known patterns, follow the documented fix patterns explicitly. Key patterns to watch for:
  - P001: Tooltip dismiss coordination (use module-level boolean)
  - P021: Stale closure in Formik validate — read `values` parameter not React state
  - P028-P030: Accessibility — keyboard handlers for custom `role="button"` and `role="switch"`, dialog `tabIndex`
  - P033: Nil-safe checks — use `.to_s.strip.empty?` not `.empty?`
  - P034: Never use `validateOnBlur` on modals with close buttons
- **Testing patterns** (`patterns_testing.md`): Be aware of how the generated code will be tested. Structure code to be testable: expose pure functions, avoid deeply nested closures, make dependencies injectable. When generating validation code, ensure it supports the test patterns documented for each layer.

### Step 1: Read Context

1. Read `.sdlc/config.yaml` -- get source directories and frameworks
2. Read `technical-design.md` -- data model, API contracts, implementation details
3. Read `tasks.md` -- specific files to create/modify with acceptance criteria
4. Read all generated test files from the TDD phase

### Step 2: Analyze Test Expectations

For each test file, extract:
- **Class/module/component names** being tested (from `describe` blocks and imports)
- **Method/function signatures** (from method calls in tests)
- **Expected inputs and outputs** (from assertions)
- **Error conditions** (from error expectations)
- **Dependencies** (from mocks and stubs)

Build a map of what source code needs to exist:

```
ClassName
  #method_name(arg1: Type, arg2: Type) -> ReturnType
  #other_method() -> ReturnType
  validates: field1, field2
  associations: belongs_to :parent, has_many :children

ComponentName
  props: { prop1: Type, prop2: Type }
  renders: element1, element2
  handles: onClick, onSubmit
  calls: apiFunction
```

### Step 3: Study Existing Code Patterns

Before generating code, read 2-3 existing source files similar to what needs to be created:

**For backend:**
- If creating a model, read an existing model file
- If creating a service, read an existing service
- If creating an API endpoint, read an existing endpoint handler
- Note: module nesting, base classes, mixins, error handling patterns

**For frontend:**
- If creating a component, read a similar existing component
- If creating a hook, read an existing hook
- Note: import patterns, prop types, styling approach, state management

### Step 4: Generate Backend Code

Create source files following the task breakdown's file paths. For each:

**Models:**
- Define the class with correct module nesting and base class
- Add field definitions / schema declarations
- Add validations that tests expect
- Add associations that tests expect
- Add instance methods that tests call

**Services / Business Logic:**
- Define the class with the interface the tests expect
- Implement methods to satisfy test assertions
- Handle error cases that tests verify
- Return the data shapes that tests assert on

**API Endpoints:**
- Define routes / controller actions
- Parse request parameters as tests send them
- Return response shapes that tests assert on
- Handle error status codes that tests check

**Keep implementations minimal but functional:**
- Satisfy test assertions, but don't over-engineer
- Use the simplest implementation that makes tests pass
- Add TODO comments where real business logic would need more depth

### Step 5: Generate Frontend Code

**Components:**
- Define the component with the props interface tests provide
- Render the elements that tests query for (by role, text, label)
- Wire up event handlers that tests simulate (click, submit, change)
- Handle loading/error states that tests verify

**Hooks:**
- Define the hook with the return shape tests destructure
- Implement state management that tests verify
- Wire up API calls that tests mock

**Utilities:**
- Define functions with the signatures tests call
- Return values that match test assertions

### Step 5a: Apply Secure-by-Default Generation Rules

Generated code MUST satisfy the security-test cases (`TC-SEC-` and `TC-SEC-AI-`) and honor every constraint in `security-review.md` → **Hand-Off Notes → Scaffold constraints**. Apply these rules across both backend and frontend output. These rules are non-negotiable — if "minimal implementation" conflicts with a security rule, the security rule wins; add a TODO for the broader logic, not for the security control.

#### 5a.1: Traditional security defaults

- **Authentication / authorization on every new endpoint and every new background worker that touches user data.** Never generate a route without an authentication check; never generate an item-touching method without an authorization check that uses the **caller's** identity.
- **Parameterize every query.** SQL via parameter binding, ORM scopes, prepared statements. Never interpolate user input into SQL / NoSQL / Solr / GraphQL / LDAP queries.
- **Bound input.** Validate every external input against an allow-list schema (Yup / Valibot / Dry::Validation per the KB decision tree) before it reaches business logic. Reject unknown fields rather than silently dropping them. Honor the exact KB constants (title 200, description 2000, upload 50MB, share 50k, search 512). Never invent new limits.
- **Encode output by context.** Use the framework's contextual escapers (`h(...)`, JSX auto-escaping, `Intl.t` rendering). Never call `dangerouslySetInnerHTML` or `html_safe` on a value derived from user input. Strip `javascript:` URIs in any rich-text renderer.
- **Disable dangerous defaults.** Do not regenerate framework configuration; if a value must change (CSRF middleware, TLS verification, cookie flags, CORS allow-list, CSP), call it out in the scaffold report instead of silently editing it.
- **No secrets in code.** No hardcoded API keys, passwords, tokens, internal hostnames, or test credentials. Read from the project's existing secret store. If the design requires a new secret, emit a TODO that names the secret and where to register it; do **not** invent a placeholder that resembles a real key.
- **No PII / secrets / tokens in logs or telemetry events.** When logging, log identifiers and shape, not content. When emitting analytics, follow the documented event schema; never add free-form properties that could carry PII.
- **Constant-time comparisons** for secrets / HMACs / tokens.
- **CSPRNG** for IDs / tokens / nonces. Never `Math.random` for security values. Backend: `SecureRandom.hex` / `SecureRandom.uuid`. Frontend: `crypto.randomUUID()` / `crypto.getRandomValues()`.
- **Outbound URLs** go through the project's safe-fetch wrapper (or equivalent). Never construct an outbound URL from user input without an allow-list and a private-IP / metadata-IP guard.
- **File uploads** validate MIME / magic bytes (not just extension), enforce size limits from the KB, and never write to a path constructed from a user-supplied filename without canonicalization.
- **Rate limiting** is wired in at the gateway / middleware layer that already exists; do not invent a new in-process throttle. If no limiter applies, surface a TODO and a finding.

#### 5a.2: AI / LLM secure-code generation rules

Apply these any time the generated code reads from, writes to, or assembles a prompt for an LLM, agent, or retrieval store. They satisfy the `TC-SEC-AI-*` cases written in TDD.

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

#### 5a.3: Forbidden patterns (never generate)

- `dangerouslySetInnerHTML={{ __html: userContent }}`
- `html_safe` on a string derived from user input
- `eval(...)`, `Function(...)`, `instance_eval(userInput)`
- `system("...#{userInput}...")` / `` `...${userInput}...` ``
- TLS / SSL verification disabled (`rejectUnauthorized: false`, `verify_mode = OpenSSL::SSL::VERIFY_NONE`)
- CSRF / CORS / CSP relaxed without an explicit security-review approval
- Calling an LLM provider SDK directly from feature code (must go through the gateway)
- Adding a dependency whose name was suggested by an AI assistant without a registry lookup
- Hardcoded API keys, passwords, JWT secrets, signing keys, internal URLs

### Step 6: Run Tests (Iteration Loop)

After generating all source files, run the test suite:

**Backend:**
```bash
cd web && bundle exec rspec <path-to-new-spec-files> --format documentation
```

**Frontend:**
```bash
cd web && npx jest <path-to-new-test-files> --verbose
```

### Step 7: Fix Failures (Up to 3 Iterations)

If tests fail:

1. **Read the failure output** carefully
2. **Categorize the failure**:
   - Import/require error: Fix the file path or module name
   - Method not found: Add the missing method
   - Wrong return value: Fix the implementation logic
   - Missing dependency: Add the require/import
   - Type error: Fix the type signature
3. **Fix the source code** (not the tests -- tests are the spec)
4. **Re-run the tests**
5. Repeat up to 3 times

If after 3 iterations some tests still fail, report them to the user with:
- Which tests pass and which fail
- The failure messages
- What you think needs to change (the user may need to provide domain-specific logic)

### Step 8: Report Results

Present a summary:

```
Scaffolding Complete for: <feature-name>

Source files created:
  Backend:
    - path/to/model.rb
    - path/to/service.rb
    - path/to/endpoint.rb
  Frontend:
    - path/to/Component.tsx
    - path/to/useHook.ts

Test results:
  Backend:  X/Y passing
  Frontend: X/Y passing

[If any failures, list them with details]
```

### Important Rules

- **Never modify test files** -- tests are the specification. Only modify source code.
- **Follow existing project conventions** discovered in Step 3. When a knowledge base style guide is loaded, it takes precedence over inferred conventions for any area it explicitly covers.
- **Minimal implementation** -- write the simplest code that makes tests pass. The developer will flesh out the real business logic.
- **Mark complex logic with TODOs** -- where the test can be satisfied with a stub but real logic would be more complex, add `# TODO: Implement full business logic` comments.
- **Never violate KB anti-patterns** -- if the knowledge base documents a known anti-pattern (e.g., mixing validation systems, using `.empty?` without nil guard, hardcoding English strings), do NOT generate code that introduces it, even if it's the simplest implementation.
- **Security wins over minimalism.** The Step 5a rules and the constraints in `security-review.md` are non-negotiable. If the simplest implementation would violate a security default, generate the secure implementation and add a TODO for the broader business logic — never the other way around.
- **No invented dependencies, APIs, or secrets.** If a package, function, environment variable, or constant cannot be verified against the project's existing manifests, the official registry, or the live library docs, do NOT generate it. Emit a `# TODO` with what to verify, and surface it in the scaffold report.
