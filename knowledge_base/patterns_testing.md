# Highspot Testing Patterns — Validation Coverage Map
> Generated: 2026-04-03 | Source: nutella/web/spec, nutella/web/client/**/__tests__
> Cross-reference: patterns_backend_ruby.md, patterns_frontend_react.md

---

## Architecture Overview

Three test layers, each with distinct conventions:

| Layer | Location | Framework | Focus |
|-------|----------|-----------|-------|
| **Ruby unit** | `web/spec/unit/` | RSpec | Business logic, ValidationError, method behavior |
| **Ruby integration** | `web/spec/integration/` | RSpec + Rack::Test | HTTP status codes, request/response contracts |
| **JS/TS unit** | `web/client/**/__tests__/` | Jest + RTL | Component rendering, Formik/Yup, block validation |
| **Magma integration** | `web/spec/magma-integration/` | RSpec | Full Magma roundtrip (requires external service) |

---

## 1. Ruby RSpec Patterns

### 1a. No ActiveRecord `be_valid` style

```ruby
# ❌ NOT found in this codebase
expect(model).to be_valid
expect(model).not_to be_valid
expect(model.errors[:field]).to include("message")
```

```ruby
# ✅ What IS used — imperative raise/rescue
expect { SomeService.call(bad_params) }.to raise_error(ValidationError)
expect { SomeService.call(bad_params) }.to raise_error(ValidationError, /invalid date/)
```

### 1b. AutoDocs validation helper pattern

```ruby
# From autodoc_spec.rb — collect + assert errors vs valid?
def validate(user, autodoc)
  errors = autodoc.validate(user)
  all_errors = [*errors[:annotations], *errors[:forms], *errors[:templates]]
  
  valid = autodoc.valid?(user)
  expect(valid).to eq(true)  if all_errors.empty?
  expect(valid).to eq(false) if all_errors.any?
  
  all_errors
end
```

### 1c. Form validation specs

**Pattern**: Real settings hash → call → assert raise or error list:

```ruby
# form_input_spec.rb
context "when required and empty" do
  let(:settings) { { "form" => { "required" => true }, "input" => { "kind" => "text" } } }
  it "raises ValidationError" do
    expect { FormInput.get_validated_form_value("", band, errors) }
      .to raise_error(ValidationError, /Invalid form input value/)
  end
end

context "when type is number and negative" do
  it "raises ValidationError" do
    expect { FormInput.get_validated_form_value("-5", band, errors) }
      .to raise_error(ValidationError)
  end
end
```

### 1d. HTTP integration request pattern

```ruby
# Standard integration spec pattern
post "/api/v1/autodocs/#{item_id}/validate_form_values",
     request_body.to_json,
     { "CONTENT_TYPE" => "application/json" }

expect(last_response.status).to eq(200)
result = JSON.parse(last_response.body)
expect(result["identifier"]["value"]).to eq("expected_value")

# Validation failure path
expect(last_response.status).to eq(400)
expect(JSON.parse(last_response.body)["message"]).to include("expected error")
```

**Shared example for 400s** (from `scenario_controller_spec.rb`):
```ruby
shared_examples "400 with message" do |msg|
  it do
    post endpoint, body, headers
    expect(last_response.status).to eq(400)
    message_str = json_body["message"].to_s
    expect(message_str).to include(msg)
  end
end
```

### 1e. Dry contract testing

```ruby
# assessment_command_spec.rb
describe "validation" do
  subject { contract.call(invalid_params) }
  
  it "fails when content_item_id missing for content scenario" do
    expect(subject.success?).to be false
    expect(subject.errors.to_h[:content_item_id]).to include("is missing")
  end
end
```

### 1f. FactoryBot usage (rare)

```ruby
# Only appears in isolated spots — NOT the standard pattern
create(:user)
create(:user_scorm_completion, user: user, item: item)
```

**Most tests use command helpers or doubles**:
```ruby
let(:user) { instance_double(User, id: "123", domain: domain_double) }
let(:autodoc) { create_autodoc(user, settings) }  # custom helper
```

---

## 2. JavaScript/TypeScript Jest Patterns

### 2a. AutoDocs form block rendering tests

**Pattern**: Setup store → render with helpers → interact → assert

```tsx
// From FormInput/Properties.test.tsx
const setupBlock = (blockId: string, kind: BandKind) => {
  const store = createPageDesignerStore({ preloadedState: {...} });
  setStoreInstance(store);
  store.dispatch(setSelectedBlockId({ blockId }));
  renderWithPageDesign(<RenderBlockLayout />, store);
};

it('shows error when label is empty', () => {
  setupBlock('block-1', BandKind.FormInput);
  
  const labelInput = screen.getByLabelText('Label');
  fireEvent.change(labelInput, { target: { value: '' } });
  
  expect(screen.getByTestId('error-summary-Configuration')).toBeInTheDocument();
});
```

**`renderWithPageDesign`** wraps with Redux Provider + designer context.

### 2b. FormBlockProperties class tests

```ts
// FormInputBlockProperties.test.ts — tests the CLASS, not UI
it('returns error when identifier has duplicate', () => {
  const block = createBlockWithSettings({ form: { identifier: 'existing_id', ... } });
  const properties = new FormInputBlockProperties(block, existingIdentifiers);
  const errors = properties.getPropertyErrors();
  
  expect(errors[FORM_INPUT_PATHS.IDENTIFIER]).toBe(strings.duplicateIdentifier);
});
```

### 2c. Valibot parser tests

```ts
// settingsParser.test.ts
it('returns defaults for missing fields', () => {
  const result = safeParseWithDefaults(FormInputSettingsSchema, { id: 'x', name: 'y' });
  expect(result.output.form.input.kind).toBe('text');  // default
  expect(result.fieldIssues).toHaveLength(1);
});

it('logs error for invalid settings', () => {
  const consoleSpy = jest.spyOn(Logger, 'error');
  safeParseWithDefaultsAndLog(schema, { badField: 123 }, 'block-id');
  expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('block-id'), ...);
});
```

### 2d. Formik + Yup component tests

```tsx
// General pattern for forms with Yup validation
it('disables submit when title is empty', async () => {
  render(<CreateAutoDocModal {...props} />);
  
  const titleInput = screen.getByLabelText('Title');
  const submitButton = screen.getByRole('button', { name: /create/i });
  
  fireEvent.change(titleInput, { target: { value: '' } });
  fireEvent.blur(titleInput);
  
  await waitFor(() => {
    expect(submitButton).toBeDisabled();
  });
});

it('shows required error on blur', async () => {
  render(<SomeFormComponent />);
  
  const field = screen.getByLabelText('Name');
  fireEvent.blur(field);
  
  await waitFor(() => {
    expect(screen.getByText(/required/i)).toBeInTheDocument();
  });
});
```

### 2e. Mocking `useValidation` (common — and a gap)

```tsx
// From SlidesFromPresentations.test.tsx
jest.mock('~/pagedesigner_thirdparty_blocks/autodocs/hooks', () => ({
  ...jest.requireActual('~/pagedesigner_thirdparty_blocks/autodocs/hooks'),
  useValidation: () => ({ errors: {}, formattedErrors: [] }),
}));
```

**This stub means**: Validation error display is NOT tested in these components.

### 2f. RTL query conventions

```tsx
// Error discovery
screen.getByTestId('error-summary-Configuration')     // Section error badge
screen.getByTestId('error-summary-Properties')        // Properties section
within(section).getByText(/required/i)                // Inline field error
screen.getByRole('button', { name: /submit/i })       // Submit button state

// For Polar UI components
within(section).getByText('ISO (yyyy-mm-dd)')         // SelectTool selected value
selectEvent.openMenu(dropdown)                        // react-select-event helper
fireEvent.click(within(section).getByText('Date'))    // Select option
```

---

## 3. Test Coverage Gaps (Confirmed)

### Gap 1: `useValidation` hook — NOT unit tested

**Impact**: `groupErrorsBySection`, `FORM_ERRORS_SUMMARY_CONFIG` mapping, and `hasErrors` logic have no dedicated unit tests. A misconfiguration throws at runtime.

**Recommendation**: Add a `hooks.test.ts` in `pagedesigner_thirdparty_blocks/autodocs/` testing the hook with mock Redux state.

### Gap 2: FormSlides subcomponents stub validation

These files stub `useValidation` to `{ errors: {} }`:
- `PagesFromDocuments.test.tsx`
- `SlidesFromPresentations.test.tsx`
- `SlidesFromTemplateAnnotations.test.tsx`

**Impact**: Error banner rendering, error section grouping, and invalid state UI for slide-related blocks are NOT verified by tests.

### Gap 3: AutoDocs HTTP controller — thin integration coverage

`autodocs_controller_spec.rb` primarily tests:
- Auth guard (403)
- Empty body (400 + raw string)
- Happy path (200)

**Missing**:
- Malformed JSON body
- Invalid `item_id`
- Actual form validation errors (400 with structured error response)
- `validate_form_values` endpoint with specific field errors

### Gap 4: FactoryBot inconsistency

Most tests use `instance_double` + helper methods. Some use `create(:symbol)` (FactoryBot). No central factory directory.

**Impact**: Test setup patterns are inconsistent; new tests may choose the wrong approach.

### Gap 5: Submit-driven vs blur-driven validation

`FormInput.test.tsx` primarily uses `fireEvent.blur`. **Full form submission paths** (submit → all fields validate → errors shown → block submit) are less well tested.

### Gap 6: No E2E tests for AutoDocs form flows

No Playwright/Cypress tests surfaced for:
- Complete AutoDoc creation → generate → validation flow
- Multi-field form with errors → fix → resubmit

---

## 4. Test Naming Conventions

### Ruby RSpec
```ruby
RSpec.describe AutoDocs::Forms::FormInput do
  describe ".get_validated_form_value" do
    context "when required and empty" do
      it "raises ValidationError" do ... end
    end
    context "when type is email and invalid format" do
      it "raises ValidationError with email message" do ... end
    end
  end
end
```

### JavaScript/TypeScript Jest
```ts
describe('<FormInput /> Properties', () => {
  describe('when label is empty', () => {
    it('shows label required error in Configuration section', () => { ... });
  });
  describe('date type with Polar date picker', () => {
    it('passes a JS Date (not a moment object) to PolarDatePicker [HS-159615]', () => { ... });
  });
});
```

**Note**: Regression tests include ticket IDs in the test name (e.g. `[HS-159615]`) — good practice, follow it.

---

## 5. Testing Checklist for New Validation

When adding a new validation:

**Backend (Ruby)**:
- [ ] Unit test: `raise_error(ValidationError)` for invalid input
- [ ] Unit test: No error for valid input
- [ ] Unit test: Edge cases (nil, empty string, wrong type)
- [ ] Integration test: HTTP 400 response with expected error body
- [ ] Integration test: HTTP 200 for valid input

**Frontend (React)**:
- [ ] Yup schema: Static test with `.isValid()` / `.validate()` for invalid and valid values
- [ ] Component: `fireEvent.blur` shows error message
- [ ] Component: Error message absent for valid input
- [ ] Component: Submit button disabled when invalid
- [ ] Block property: `getPropertyErrors()` returns error for invalid, empty for valid
- [ ] Include ticket ID in regression test name

**Cross-layer**:
- [ ] Backend error message matches frontend error message (same `Intl.t` key)
- [ ] Backend `required` check matches frontend required check
