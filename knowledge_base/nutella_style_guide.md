# Nutella Codebase Style Guide

> **This file is ALWAYS loaded by the coding-agent before generating any fix.**
> Derived from `.eslintrc.json`, `tsconfig.json`, Prettier config, and analysis of 20+ source files.
> Last updated: 2026-03-12

---

## Imports

- **`~` alias** maps to `./client` (e.g., `import { foo } from '~/analytics/Scorecard/...'`)
- **Import ordering** enforced by `simple-import-sort/imports`:
  1. Side-effect imports (`import './styles.css'`)
  2. External packages (`react`, `@highspot/*`, third-party)
  3. Internal absolute (`~/analytics/...`, `~/features/...`)
  4. Relative (`./`, `../`)
- **No blank lines** between import groups
- Use `import type` for type-only imports in `.ts`/`.tsx` (enforced by `@typescript-eslint/consistent-type-imports`)
- Do **NOT** import `React` directly (restricted in ESLint config)
- Do **NOT** import from `web/apps/*` or `web/packages/*` directly (use package.json dependency)

**Example (from actual codebase):**
```typescript
import { isFeatureEnabled } from '@highspot/core/hooks/user';
import type { ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useFetchPersonas } from '~/features/training/pages/Persona/hooks/useFetchPersonas';
import type { Scenario } from '../../hooks/useFetchScenario';
import { useFetchRubricsContent } from '../../hooks/useFetchRubricsContent/useFetchRubricsContent';
```

---

## TypeScript vs JavaScript

- Both `.ts`/`.tsx` and `.js`/`.jsx` exist in the codebase
- **Newer files** tend to be TypeScript, **older files** are JavaScript
- **If the file you are editing is `.js`, keep it `.js`** — do NOT convert to TypeScript as part of a bug fix
- **If the file is `.ts`**, use proper types: `PayloadAction`, typed generics, `interface`/`type` definitions
- TypeScript naming conventions:
  - Enums: `UPPER_CASE` or `PascalCase`
  - Type aliases / interfaces: `PascalCase`
- `strict` mode is configured in `tsconfig.json`

---

## React

- **Functional components + hooks** for all new code
- Class components exist in legacy areas — do not convert them
- **Named exports** for components: `export const MyComponent = () => {}`
- **Hooks** use `use*` prefix: `useFetchData`, `useChartTooltip`, `useScenarioContext`
- `react-hooks/rules-of-hooks`: error (enforced)
- `react-hooks/exhaustive-deps`: warn
- Arrow functions in JSX are allowed (`react/jsx-no-bind` allows arrow functions)
- `react/prefer-stateless-function`: warn
- `react/prefer-es6-class`: error

---

## Redux (Redux Toolkit 1.7.2)

- **`createSlice`** for reducers
- **Default export** for the reducer: `export default mySlice.reducer`
- **Named exports** for actions: `export const { actionOne, actionTwo } = mySlice.actions`

**JavaScript slices** use object syntax for `extraReducers`:
```javascript
extraReducers: {
  [initializeApp](_state, { payload }) {
    return payload.blueprint;
  },
},
```

**TypeScript slices** use builder callback syntax:
```typescript
extraReducers: (builder) => {
  builder.addCase(initializeApp, (_state, { payload }) => {
    return payload.filters;
  });
},
```

- `createSelector` for derived state (from `@reduxjs/toolkit` or `reselect`)
- `createApi` + `fetchBaseQuery` for RTK Query endpoints
- `createAsyncThunk` for complex async operations

---

## Blueprint / DataView Pattern

- Scorecard versions in folders: `v1.0.0/`, `v1.1.0/`, `v1.2.0/`
- Each version has: `index.ts`, `<scorecardName>.ts`, `dataViews/`, `__tests__/`
- **`DATA_VIEW_IDS`** object for stable identifiers, exported alongside `DataView[]` array
- DataView shape:
  ```typescript
  {
    id: string,
    visualizationType: VISUALIZATION_TYPES.*,
    displayOptions: { style?, swapXAndY?, stacking?, ... },
    queryOptions: { dataSource?, groups?, columns?, measures?, filters?, sort? },
    bindings: { scope?, filters?, intervals? },
    drilldown: [{ columns, groups, measures, sort?, filters? }]
  }
  ```
- Drilldown `sort` uses: `[{ fieldName: SORT_ORDER.DESC_NULLS_LAST }]`
- Blueprint metadata exports `featureFlag`, `schemaVersion`, `getBlueprint`, `upgrades`

---

## Tests

- **Jest** + **React Testing Library** (`@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`)
- Structure: `describe` / `it` blocks
- `jest.mock()` calls at top of file, before any imports that depend on them
- Test file locations:
  - `__tests__/*.test.{js,ts,tsx}` in parent directory
  - `*.test.{js,ts,tsx}` colocated with source
- **Integration tests**: `__integration_tests__/*.itest.ts`
- **Snapshot tests**: `__snapshots__/*.snap` — exist but soft-warned (`no-snapshot-testing` is warn, not error)
- Redux test stores via `configureStore` from RTK
- Scorecard-specific: `scorecardTestWrapper.js` provides shared test setup

**Mocking pattern (from actual codebase):**
```typescript
jest.mock('~/features/training/trainingShared/hooks/useFetchItem/useFetchItem');
jest.mock('react-router-dom', () => ({
  useParams: () => ({ scenarioId: 'scenario-123' }),
}));
jest.mock('../../hooks/useFetchScenario');
```

---

## Formatting (Prettier)

- `printWidth: 120`
- `singleQuote: true`
- `trailingComma: 'es5'`
- `arrowParens: 'always'`
- Applied to: `*.{ts,tsx,js,jsx,md,scss,css,graphql}`

---

## Naming Conventions

**Files:**
- Components: `PascalCase.tsx` / `PascalCase.js` (e.g., `BlueprintChart.js`, `ScenarioProvider.tsx`)
- Hooks: `useCamelCase.ts` / `useCamelCase.js` (e.g., `useChartTooltip.js`, `useFetchPersonas.ts`)
- Helpers: `camelCase.helpers.ts` / `camelCase.helpers.js` (e.g., `regenerate.helpers.js`, `header.helpers.ts`)
- Constants: `camelCase.constants.ts` or `PascalCase.constants.ts` (e.g., `Scorecard.constants.ts`)
- Strings: `camelCase.strings.ts` (i18n string definitions)
- Types: `camelCase.types.ts` or `PascalCase.types.ts`

**Folders:**
- Feature folders: `camelCase` (e.g., `autodocs`, `training`, `scorecards`)
- Component folders: `PascalCase` (e.g., `ScenarioProvider`, `AutodocRegenerate`)

**Variables:**
- `camelCase` for regular variables
- `PascalCase` for React components, types, interfaces
- `UPPER_SNAKE_CASE` for constants
- Minimum identifier length: 2 characters (ESLint `id-length` rule)

---

## SCSS / CSS Modules

- CSS Modules use `*.module.scss` extension
- Import as default: `import styles from './Foo.module.scss'`
- Reference: `className={styles.myClass}`

---

## i18n

- Use `Intl.t('key', 'Default text')` for translatable strings
- Translation keys are short alphanumeric strings (e.g., `'uErquslV'`)
- Locale files at `web/public/js/locales/hs.locale.<lang>.js`

---

## Logging

- Use `@highspot/logger` instead of `console.log`
- Segment analytics via `~/helpers/SegmentLogger/`

---

## Ruby / RSpec (Backend Tests)

> This section applies **only when fixing Ruby backend files** (`web/app/`, `web/api/`, `web/common/`). It is irrelevant for frontend fixes.

### Test directory convention

Spec files mirror the source tree under `web/spec/`:

| Source | Spec |
|--------|------|
| `web/app/models/foo.rb` | `web/spec/models/foo_spec.rb` |
| `web/app/services/bar_service.rb` | `web/spec/services/bar_service_spec.rb` |
| `web/api/controllers/v1/baz_controller.rb` | `web/spec/api/controllers/v1/baz_controller_spec.rb` |
| `web/common/lib/utils.rb` | `web/spec/common/lib/utils_spec.rb` |

### File header

Every spec file must begin with:

```ruby
# frozen_string_literal: true

require 'rails_helper'
```

Do **NOT** add `require_relative` or additional `require` calls — `rails_helper` handles all loading.

### Block structure

```ruby
RSpec.describe ClassName, type: :model do      # type: :model | :request | :service | :job | :worker
  describe '#instance_method' do               # or '.class_method' for class methods
    let(:user)   { FactoryBot.create(:user) }
    let(:record) { FactoryBot.create(:model_name, user: user) }

    context 'when <specific condition>' do
      it '<describes the expected outcome in plain English>' do
        result = record.instance_method(args)
        expect(result).to eq(expected_value)
      end
    end
  end
end
```

- `RSpec.describe` — always the top-level wrapper; never bare `describe`
- `describe '#method'` — one block per method under test
- `context 'when ...'` — one block per meaningful precondition variation
- `it '...'` — one observable outcome per block; description starts with a verb or noun, never "should"

### `let` vs `let!`

- **`let`** (lazy) — use by default; value is memoized and created on first access
- **`let!`** (eager) — use only when the record must already exist in the DB before the test body runs (e.g., testing `.where` queries or callbacks that fire on create)

### Assertions

```ruby
expect(result).to eq(expected)                                   # value equality
expect(result).to be_truthy / be_falsey / be_nil
expect(collection).to include(item)
expect(collection).to match_array([a, b, c])                     # order-insensitive equality
expect { action }.to change { Model.count }.by(1)
expect { action }.to change { record.reload.attribute }.from(old).to(new)
expect { action }.to raise_error(ErrorClass, /message pattern/)
expect { action }.not_to raise_error
```

### Mocking (use `allow/receive`, never `stub`)

```ruby
# Stub return value
allow(ExternalService).to receive(:call).and_return(double(success?: true))
allow(object).to receive(:method_name).with(specific_arg).and_return(value)

# Verify a message was sent (use sparingly — prefer state-based assertions)
expect(Mailer).to receive(:deliver_now).once

# Stub multiple calls with different return values
allow(service).to receive(:fetch).and_return(first_val, second_val)
```

**Never use** `stub`, `stub_chain`, or `any_instance` — these are deprecated RSpec patterns.

### FactoryBot

```ruby
FactoryBot.create(:user)                          # persisted record
FactoryBot.build(:user)                           # in-memory only (faster, use when DB not needed)
FactoryBot.create(:user, email: 'x@example.com') # trait override
FactoryBot.create_list(:item, 3, owner: user)     # multiple records
```

**Never modify factory definition files** (`web/spec/factories/`) — factories are shared across thousands of tests.

### Isolation rules

- Each `it` block must set up all its own state — never rely on side effects from a previous `it`
- Use `let` / `before` for shared setup within a `describe`/`context` scope only
- Never use instance variables (`@var`) — use `let` instead
- `DatabaseCleaner` (or `use_transactional_fixtures`) handles DB teardown automatically — do not call `.destroy_all` in tests

### Time-dependent tests

```ruby
# Freeze time to a fixed point
travel_to Time.zone.parse('2026-01-15 12:00:00') do
  result = subject.call
  expect(result.created_at).to eq(Time.zone.parse('2026-01-15 12:00:00'))
end
```

Never use `sleep` — use `travel_to` (Rails) or `Timecop.freeze` if `travel_to` is not available.

---

## DO NOT (Critical Rules for AI-Generated Fixes)

1. **Do NOT refactor or reformat** unrelated code — only change what fixes the bug
2. **Do NOT change file extensions** (`.js` -> `.ts`) as part of a bug fix
3. **Do NOT convert class components** to functional components
4. **Do NOT reorder imports** in files you didn't meaningfully change
5. **Do NOT add JSDoc** to trivial functions
6. **Do NOT use `console.log`** — use `@highspot/logger`
7. **Do NOT introduce `var`** — use `const`/`let` (but if existing code uses `var`, leave it)
8. **Do NOT change test infrastructure** (jest config, test utils) unless the bug is in the test
9. **Do NOT exceed 50 lines changed** without logging a warning explaining why
10. **Do NOT guess** — if uncertain, request more info rather than generating a wrong fix
