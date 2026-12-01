# Writing Tests per Framework

Conventions for the test you write in each red step, by framework. Match the project's existing tests first; use these when the project has no precedent.

## Playwright E2E tests (when `e2e.framework: playwright`)

When the config specifies `e2e.framework: playwright`, generate Playwright test files from the Zephyr test cases in the test plan. Each ZTC becomes a Playwright `test()` block.

**File structure:**
```
<e2e.test_dir>/
  <feature-slug>/
    <feature-slug>.spec.ts          # Main feature E2E tests
    <feature-slug>.setup.ts         # Shared fixtures and setup (if needed)
```

**For each ZTC, generate a Playwright test:**

```typescript
import { test, expect } from '@playwright/test';

test.describe('<Feature Name>', () => {
  test.beforeEach(async ({ page }) => {
    // Preconditions from ZTC (login, navigation, feature flag setup)
  });

  // ZTC-001: <Test Case Title>
  // Requirement: R-001 | User Flow: UF-001
  test('<test case title>', async ({ page }) => {
    // Step 1: <Action>
    await page.goto('<base_url>/<path>');
    await expect(page.locator('<selector>')).toBeVisible();

    // Step 2: <Action>
    await page.click('<selector>');
    await expect(page.locator('<selector>')).toBeVisible();

    // Step 3: <Action>
    await page.fill('<selector>', '<test data>');

    // Step 4: <Action>
    await page.click('<selector>');
    await expect(page.locator('<selector>')).toContainText('<expected text>');
  });
});
```

**Playwright generation rules:**
- Map each Zephyr test step's **Action** to a Playwright action (`page.goto`, `page.click`, `page.fill`, `page.selectOption`, etc.)
- Map each **Expected Result** to a Playwright assertion (`expect(locator).toBeVisible()`, `.toContainText()`, `.toHaveURL()`, `.toBeEnabled()`, `.toBeDisabled()`, etc.)
- Use the **Test Data** column for specific values, selectors, and URLs
- Prefer accessible locators: `page.getByRole()`, `page.getByLabel()`, `page.getByText()`, `page.getByPlaceholder()` — fall back to `page.locator('[data-testid="..."]')` only when accessibility locators are ambiguous
- Use `base_url` from `e2e.base_url` config (Playwright config resolves this)
- Include the ZTC ID and traceability info as comments above each test
- Group related tests in `test.describe()` blocks by feature area or user flow
- Use `test.beforeEach()` for shared preconditions (login, navigation)
- Use `test.afterEach()` for cleanup if the test creates persistent data
- Tests should be independent — no cross-test state dependencies

**Precondition mapping:**
| Zephyr Precondition | Playwright Setup |
|---------------------|-----------------|
| User logged in as <role> | `await loginAs(page, '<role>')` (shared fixture) |
| Feature flag enabled | `await setFeatureFlag('<flag>', true)` (API call or config) |
| Navigate to <page> | `await page.goto('<url>')` |
| Record exists in its container | API setup call in `beforeEach` |
| Modal is open | Navigate + click trigger in test body |

**Assertion mapping:**
| Zephyr Expected Result | Playwright Assertion |
|----------------------|---------------------|
| Element is visible | `await expect(locator).toBeVisible()` |
| Text is displayed | `await expect(locator).toContainText('...')` |
| Toast/notification shown | `await expect(page.getByRole('alert')).toContainText('...')` |
| URL changed to ... | `await expect(page).toHaveURL('...')` |
| Button is disabled | `await expect(locator).toBeDisabled()` |
| Error message shown | `await expect(page.getByRole('alert')).toBeVisible()` |
| Modal closed | `await expect(locator).not.toBeVisible()` |
| API returns status | `await page.waitForResponse(resp => resp.url().includes('...') && resp.status() === 200)` |

**After generating all Playwright files**, update the Zephyr Test Case Registry in the test plan with the actual file paths in the **Playwright File** column.

## Backend tests (RSpec)

For each backend test file, generate following this structure:

```ruby
# frozen_string_literal: true

require 'spec_helper'

RSpec.describe ClassName do
  # TC-001: Test case name from test plan
  describe '#method_name' do
    context 'when [precondition from Given]' do
      let(:input) { 'value' }

      it '[expected outcome from Then]' do
        # Given: precondition setup
        # When: action
        result = described_class.new.method_name(input)
        # Then: assertion
        expect(result).to eq('expected')
      end
    end

    context 'when [error condition]' do
      it 'raises an error' do
        expect { described_class.new.method_name(nil) }.to raise_error(ArgumentError)
      end
    end
  end
end
```

**Rules for backend tests:**
- Each test case from the test plan becomes one `it` block
- Use the Given/When/Then as comments inside the test to maintain traceability
- Include the test case ID (TC-XXX) as a comment above each `context` or `it`
- Write real assertions based on the expected behavior from the test plan
- Use `let` blocks for test data setup
- For API endpoint tests, test both success (2xx) and failure (4xx, 5xx) responses
- For model tests, test validations, associations, and business logic methods

## Frontend tests (Jest)

For each frontend test file, generate following this structure:

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ComponentName } from '../ComponentName';

describe('ComponentName', () => {
  // TC-020: Test case name from test plan
  describe('when [precondition]', () => {
    it('should [expected outcome]', () => {
      // Given
      const props = { /* test data */ };

      // When
      render(<ComponentName {...props} />);

      // Then
      expect(screen.getByText('expected text')).toBeInTheDocument();
    });
  });

  // TC-021: Error state
  describe('when API call fails', () => {
    it('should display error message', async () => {
      // Given: mock API failure
      // When: render and trigger action
      // Then: error message visible
      expect(screen.getByRole('alert')).toHaveTextContent('Error message');
    });
  });
});
```

**Rules for frontend tests:**
- Each test case from the test plan becomes one `it` block
- Include the test case ID as a comment
- Use React Testing Library patterns (query by role, text, label -- not test IDs)
- Mock API calls and external dependencies
- Test both rendering and user interactions
- For hooks, use `renderHook` from `@testing-library/react-hooks`

