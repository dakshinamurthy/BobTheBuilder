# Knowledge-Base Guidance for Production Code

Read this when `.sdlc/config.yaml` has a `knowledge_base` section. It says how each KB file mapped to the **implement** phase (older configs may name this phase `scaffold`) shapes the code you write.

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **implement** phase (older configs may still name this phase `scaffold`; treat that key as the same phase). Use them as follows:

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

