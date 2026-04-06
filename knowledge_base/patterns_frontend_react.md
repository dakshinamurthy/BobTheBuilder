# Highspot Frontend React — Validation Patterns
> Generated: 2026-04-03 | Source: nutella/web/client
> Cross-reference: patterns_backend_ruby.md, patterns_testing.md

---

## Architecture Overview — Three Separate Validation Systems

Highspot uses **three distinct, non-interchangeable** validation systems on the frontend:

| System | Where used | Library |
|--------|-----------|---------|
| **Formik + Yup** | Modal forms, settings, wizards | `formik`, `yup` |
| **Valibot** | Block settings parsing (AutoDocs designer) | `valibot` (`v`) |
| **Class-based getPropertyErrors** | AutoDocs designer validation pipeline | Custom Redux/class |

Understanding which system applies is critical for bug investigation.

---

## 1. Formik + Yup — Modal Forms & Wizards

### 1a. Standard shape

```tsx
<Formik
  initialValues={...}
  validationSchema={validationSchema}    // Yup schema (often a function)
  validate={(values) => customErrors}    // Additional cross-field validation
  validateOnBlur                         // Validate when field blurs
  validateOnChange                       // Validate on every keystroke
  validateOnMount                        // Validate immediately on render
  onSubmit={handleSubmit}
>
```

**File**: `web/client/components/Form/Form.js` — generic wrapper

### 1b. Yup schema patterns

**Required string (trim)**:
```ts
title: Yup.string().trim().required(Fields.strings.required(strings.titleLabel))
```

**Conditional / cross-field (`when`)**:
```ts
startDate: Yup.date().when('mode', {
  is: 'scheduled',
  then: Yup.date().required('Start date required'),
  otherwise: Yup.date().notRequired()
})

// Multi-field when
secret: Yup.string().when([configFields.ssoProtocol, configFields.otherField], {
  is: (protocol, other) => protocol === 'oidc' && !other,
  then: Yup.string().required('Secret required')
})
```

**Custom async `.test()`**:
```ts
contactUser: Yup.array().test('contactUser', '', async function(value) {
  const result = await validateUsers(value);
  return result.valid || this.createError({ message: result.message });
})
```

**Nested schemas**:
```ts
personas: Yup.array().of(
  Yup.object({
    name: Yup.string().required(),
    voice: Yup.string().required()
  })
)
```

**Exported fragment pattern** (autogen wizard steps merge schemas):
```ts
// In Voice.tsx
export function voiceValidationSchema() {
  return { voice: Yup.string().required(strings.voiceRequired) }
}

// In wizard
const validationSchema = () => Yup.object().shape({
  ...voiceValidationSchema(),
  ...languageValidationSchema(),
  ...presenterValidationSchema(),
})
```

### 1c. Formik + custom validate combined

`SmartContentGenerationWizard.tsx` — uses BOTH:
```tsx
<Formik
  validationSchema={validationSchema}
  validate={(values) => validateEnhancedForm(values).errors}
  validateOnBlur
  validateOnChange
  validateOnMount
>
```

`validateEnhancedForm` checks language type compatibility separately from Yup.

### 1d. `ModalForm` submit guard (auto-disabled button)

**File**: `web/client/components/Modals/Modal/ModalForm.js`

When `validationSchema` + `setDisabled` are provided (but no custom `validate`), `ModalForm` auto-wires an async validity check:
```js
const validate = (values) => {
  validationSchema().isValid(values).then(valid => setDisabled(!valid));
  return {};
};
```

**Consequence**: Changing `validateOnBlur` to `true` in `formikOptions` will trigger Yup on blur — which is what caused HCL-8738 (KB P021 territory).

### 1e. `Fields` helper

From `@highspot/legacy-components` (re-exported):
```ts
Fields.getErrors(form, 'fieldName')  // { error: true, errorText: string } or {}
Fields.strings.required(label)        // "Label is required"
Fields.strings.maxLength(label, max)  // "Label must be less than N characters"
```

---

## 2. Valibot — Block Settings Parser

### 2a. Why Valibot

Settings objects stored in MongoDB can have **missing or wrong-type fields** (from schema migrations, old data). Valibot parses them safely with defaults rather than crashing.

**File**: `web/client/pagedesigner/components/blocks/settingsParser.ts`

```ts
export function safeParseWithDefaultsAndLog<TInput, TOutput>(
  schema: v.BaseSchema<TInput, TOutput, any>,
  input: any,
  blockId: string
): TOutput {
  const { output, fieldIssues } = safeParseWithDefaults(schema, input);
  if (fieldIssues?.length > 0) {
    Logger.error(`Failed to parse block settings for blockId: ${blockId}`, ...);
  }
  return output;  // always returns something usable, never throws
}
```

**Called in every AutoDocs form block's Properties.tsx**.

### 2b. Form block schema pattern

**File**: `web/client/features/autodocs/formBlocks/FormInput/types.ts`

```ts
const InputDefaultSchema = object({
  kind: union([literal('values'), literal('expression')]),
  values: optional(nullable(string())),
  expression: optional(object({
    value: nullable(string()),
    valid: nullable(boolean()),
  }))
})

export const FormInputSettingsSchema = object({
  layout: object({}),
  bands: optional(array(object({})), []),
  form: FormInputSchema,
  id: string(),
  name: string(),
})
```

**Each form block has its own `types.ts`**: FormInput, FormChoice, FormContent, FormToggle, FormSlides.

### 2c. The `safeParseWithDefaults` fallback strategy

If a field fails validation, the parser **replaces it with the schema default** and logs — it does NOT throw. This means:
- Old data always loads (graceful degradation)
- Errors are surfaced in logs/New Relic, not as crashes
- The designer shows the block in its default state

---

## 3. Class-based `getPropertyErrors()` — AutoDocs Designer Validation

### 3a. Architecture

```
Redux store (page_design)
      │
      ▼
validateAllAutoDocBlocks (middlewareUtils.ts)
      │
      ▼  for each block:
FormBlockPropertiesResolver.getBlockProperties(block)
      │
      ▼
FormInputBlockProperties / FormChoiceBlockProperties / etc.
      │
      ▼
getPropertyErrors() → Record<path, errorMessage>
      │
      ▼
selectFormBlockPropertyErrors(blockId) → useValidation hook → ErrorSummary UI
```

### 3b. Base class — common errors

**File**: `web/client/features/autodocs/formBlocks/FormBlockProperties.ts`

```ts
protected getCommonErrors(): Record<string, any> {
  // Label required
  if (!form.label.trim()) errors[LABEL] = strings.labelRequired;
  
  // Identifier required, format, reserved words, duplicates
  if (!form.identifier.trim()) errors[IDENTIFIER] = strings.identifierRequired;
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(form.identifier)) errors[IDENTIFIER] = strings.invalidIdentifier;
  if (RESERVED_KEYWORDS.includes(form.identifier)) errors[IDENTIFIER] = strings.reservedKeyword;
  if (autodocIdentifiers.includes(form.identifier)) errors[IDENTIFIER] = strings.duplicateIdentifier;
  
  // Visibility condition expression errors
  // Value-when-hidden errors
}
```

### 3c. Per-block extension

| Block | Extra validations |
|-------|------------------|
| **FormInput** | Default value type (email/number format), expression validity, read-only+required needs default |
| **FormChoice** | Non-empty options list, no duplicate option values, expression empty/invalid, default in option list |
| **FormSlides** | Source type vs template type (Word needs document kind), required slide sets, expression requires AutoDoc+ license |
| **FormToggle** | Expression default empty check, read-only+required default |
| **FormContent** | Spreadsheet needs AutoDoc+ license, Document needs text-range FF + Word template, expression validity |

### 3d. `useValidation` hook

**File**: `web/client/pagedesigner_thirdparty_blocks/autodocs/hooks.ts`

```ts
export const useValidation = (blockId: string) => {
  const { errors } = useAppSelector(selectFormBlockPropertyErrors(blockId));
  const formattedErrors = groupErrorsBySection();  // uses FORM_ERRORS_SUMMARY_CONFIG
  return { errors, formattedErrors, hasErrors: Object.keys(errors).length > 0 };
};
```

**This is NOT Formik** — it reads from Redux, not a form context.

### 3e. Error paths (FORM_INPUT_PATHS etc.)

```ts
export const FORM_INPUT_PATHS = {
  LABEL:                  'form.label',
  IDENTIFIER:             'form.identifier',
  INPUT_KIND:             'form.input.kind',
  INPUT_DEFAULT_VALUES:   'form.input.default.values',
  INPUT_DEFAULT_EXPRESSION: 'form.input.default.expression',
  INPUT_DEFAULT_KIND:     'form.input.default.kind',
  VISIBILITY_CONDITION:   'form.visibility.condition',
  VISIBILITY_VALUE_WHEN_HIDDEN: 'form.visibility.valueWhenHidden',
}
```

Paths used as keys in `errors` dict, and mapped to UI sections via `FORM_INPUT_ERROR_SUMMARY_CONFIG`.

---

## 4. Runtime End-user Form Validation

When a user fills in the AutoDoc generate form (not the designer):

**File**: `web/client/features/autodocs/formBlocks/FormInput/utils.ts`

```ts
export const validateValue = (value: string, kind: string, form) => {
  const parsedValue = value?.trim();
  if (form.required && !parsedValue) return strings.formValueIsRequired(form.label);
  if (!form.required && !parsedValue) return null;
  switch (kind) {
    case 'email':  return validateEmail(parsedValue);
    case 'number': return validateNumber(parsedValue, form.label);
    default:       return null;
  }
};
```

**Pattern**: Returns error string or null. Component calls `updateFormValue({ valid, error })` to update Redux.

**`validateValueWithKind`** (in `autodocs.helpers.js`): validates default and visibility value-when-hidden strings — same email/number pattern.

---

## 5. Error Display Patterns

| Pattern | Component | When used |
|---------|-----------|-----------|
| **Inline field** | `<FieldError errors={[...]} />` | Per-field errors in AutoDocs properties |
| **`invalidMessage` prop** | Polar UI inputs | Formik `meta.error` after touch |
| **Modal banner** | `<MessageBanner>` in ModalForm | Form-level errors |
| **ErrorSummary** | `<ErrorSummary errors={sectionErrors} />` | AutoDocs block property panel |
| **Preview banner** | `<Banner>` | AutoDoc preview incomplete state |
| **Toast / Notification** | `Notifications.show(...)` | Success/failure, not field validation |

**ErrorSummary** groups errors by section (Configuration, Properties, Visibility) using `FORM_ERRORS_SUMMARY_CONFIG`.

---

## 6. Pitches — Different Hook

**File**: `web/client/features/pitches/hooks/useValidationProps.js`

Delays `validateOnChange` until first submit attempt. **Different from `useValidation`** (AutoDocs). Used in DSR/share flows.

---

## 7. Cross-system Integration

### When backend and frontend validation must align

**Example — AutoDocs form required field**:
- **Backend** (`form_input.rb`): `raise ValidationError if is_required && form_input.to_s.strip.empty?`
- **Frontend** (`utils.ts`): `if (form.required && !parsedValue) return strings.formValueIsRequired(label)`

Both check the same `form.required` setting. If the frontend check is missing, the user gets a raw `ValidationError` from the API instead of a friendly field message.

**Pattern**: Frontend validates first (UX), backend validates again (security). Both must enforce the same rules.

### Error message parity

Frontend uses `Intl.t('hash', 'Default')` to match backend's `Hspt::Intl.t('hash', 'Default')` — same hash keys, consistent messages across layers.

---

## 8. Quick-Reference: Which System to Use When

```
Is this a MODAL FORM or WIZARD?
  → Formik + Yup (validationSchema + optional validate function)

Is this LOADING BLOCK SETTINGS from DB/store?
  → Valibot (safeParseWithDefaultsAndLog)

Is this VALIDATING BLOCK PROPERTIES in the AutoDocs designer?
  → getPropertyErrors() → Redux → useValidation hook

Is this VALIDATING A RUNTIME FORM FIELD filled by an end user?
  → validateValue() / validateValueWithKind() → updateFormValue({ valid, error })

Is this showing errors to the author IN THE DESIGNER PANEL?
  → ErrorSummary → useValidation

Is this showing errors IN A MODAL?
  → FieldError / invalidMessage / MessageBanner
```
