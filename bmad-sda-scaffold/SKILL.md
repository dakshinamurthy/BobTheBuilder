---
name: bmad-sda-scaffold
description: Generates source code scaffolding that makes all TDD tests pass, with an iterative fix loop. Use when scaffolding feature code, implementing from tests, or making TDD tests green.
---

# Code Scaffolding

Generates the minimal source code needed to make all TDD tests pass (the "green" phase of TDD).

## Prerequisites

- Generated test files from the TDD phase (failing tests in project test dirs)
- Approved `technical-design.md` (architecture, data model, API contracts)
- Approved `tasks.md` (file paths, acceptance criteria)
- `.sdlc/config.yaml` (source directories, frameworks)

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
