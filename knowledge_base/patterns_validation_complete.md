# Highspot Complete Validation Pattern Reference
> Full codebase scan: Training, Engagement, Pitches, Settings, Content, Spots, PageDesigner, Reader, Digital Rooms
> Generated: 2026-04-03 | Supplements: patterns_backend_ruby.md, patterns_frontend_react.md

---

## KEY CONSTANTS — Numeric Limits

**Source file**: `web/packages/core/src/helpers/limits.ts` (re-exported via `web/client/helpers/Limits.js`)

| Constant | Value | Usage |
|---------|-------|-------|
| `Limits.item.title.maxLength` | **200** | All item title fields |
| `Limits.item.description.maxLength` | **2000** | Item descriptions |
| `Limits.item.caption.maxLength` | **1000** | Captions |
| `Limits.item.author.maxLength` | **200** | Author field |
| `Limits.item.comment.maxLength` | **1500** | Comments |
| `Limits.spot.description.maxLength` | **1000** | Spot description, email messages |
| `Limits.share.subject.maxLength` | **200** | Email share subject |
| `Limits.pitch.title.maxLength` | **256** | Pitch title |
| `Limits.upload.file.maxSize` | **20 GB** | Standard file upload |
| `Limits.upload.winApp` | **250 MB** | Windows app upload |
| `DocumentUploadModal` | **50 MB** | Document-specific upload |
| `Spot title` | **100** | Spot title max |
| `EditCopyModal.MAX_DESCRIPTION` | **2010** | **NOTE: 10 above `Limits.item.description`** |
| `Bulk share target users` | **50,000** (single item), **1,000** (multiple) | Share limits |
| `Table insert rows/columns` | **1–30** | LexicalTextEditor |
| `Reader Instant Answers input` | **512 chars** | Copilot panel |
| `Bulk items permissions` | **30 items** per request | `items.rb` constant |
| `Search query` | **512 chars** | `validate_search_query` |
| `Company display name` | **50 chars** | `validate_params_for_company_basics` |

---

## BACKEND VALIDATION — Complete Pattern Catalog

### Level 1: Settings Controller helpers (`web/app/controllers/settings.rb`)

All helpers push `{ attr: key, desc: localized_string }` onto an `errors` array. Caller does `halt 400, json(errors)`.

| Helper | What it validates | Special behavior |
|--------|------------------|------------------|
| `validate_required` | Non-nil + length ≥ 1 | Note: nil passes due to bug (use `validate_required_new` for new code) |
| `validate_required_new` | Nil OR empty string | Safer version |
| `validate_min_length` | String length ≥ min | When param present |
| `validate_max_length` | String length ≤ max | Accepts `error_key:` override for nested keys |
| `validate_presence` | `.blank?` false | Returns `{ attr:, desc: "Required" }` |
| `validate_is_boolean` | Strict `true`/`false` | |
| `validate_is_numeric` | `Numeric` type | |
| `validate_is_range` | Numeric in [lower, upper] | Caller ensures numeric |
| `validate_is_array` | `Array` type when key present | |
| `validate_is_fields_array` | Array of `{entity, field, display_name}` hashes | Used for Salesforce groupBy |
| `validate_special_chars` | No forbidden characters | Returns on first match |
| `validate_url` | Parseable URI, allowed scheme, non-blank host, optional domain suffix | Params keyword style |
| `validate_domain_for_url` | Host's last two labels match `valid_domain` | Brainshark prepends `https://` |
| `validate_phone_number` | Regex `^[\d\sA-Za-z()\+\.-]+$` | Supports `error_key:` |
| `validate_email_belongs_to_account_in_domain` | User with email exists in current domain | DB lookup |
| `validate_documotor_api_key` | Remote HTTP call to Templafy | Adds error on `RestClient` failure |

**Key rule**: `validate_required` has a nil-handling bug — `params[key] && params[key].length < 1`. If param is `nil`, the `&&` short-circuits and no error is added. Use `validate_required_new` for new code.

### Level 2: API Helpers (`web/api/helpers/validation_helpers.rb`)

These validate **existence and authorization**, not user input fields. All `halt` with HTTP status + JSON:

```ruby
validate_item(item_id)           # 404 if not found
validate_item_in_spot(...)       # 409 if not in spot
validate_spot(spot_id)           # 404/410/403
validate_pitch(pitch_id)         # 404/410/403
validate_user(account)           # 403 if no account
validate_domain(domain)          # 404/403
validate_group(group_id)         # delegates to GroupHelpers
validate_search_query(query)     # 400 if blank or >512
process_validation_result(result) # Dry result → 400 JSON
```

**Error format from `process_validation_result`**:
```json
{ "message": "Validation failed", "errors": [{"name": "field", "message": "msg"}] }
```

### Level 3: UserHelpers email validation

**File**: `web/common/models/commands/users/user_helpers.rb`

```ruby
UserHelpers.validate_email(email, options = {})
# Raises ValidationError.new(:email => message)
# Validates: downcase, nil, max length, Mail::Address parse
# Optional: MX/A lookup (skipped in tests via skip_mx_validation)
```

**Used from**: `signin.rb`, `signup.rb`, `pitches.rb`, `external.rb`

---

## FRONTEND VALIDATION — Feature-by-Feature Patterns

### Training Feature

#### Pattern: Due Date Yup Schema (repeated across LP, Course, Events, Enrollment)

Used in: `FormSection.helpers.js`, `Settings.helpers.js`, `AssignDueDate.tsx`, `EnrollLearnersStepperModal.helpers.ts`

```ts
const dueDateSchema = Yup.object({
  mode: Yup.string().required(),
  scheduledAt: Yup.date().when('mode', {
    is: 'scheduled',
    then: Yup.date().required(strings.dueDateRequired)
  }),
  timeZone: Yup.string().when('mode', {
    is: (m) => ['scheduled', 'dynamic'].includes(m),
    then: Yup.string().required(strings.timezoneRequired)
  }),
  unit: Yup.string().when('mode', { is: 'dynamic', then: Yup.string().required() }),
  value: Yup.number().when('mode', {
    is: 'dynamic',
    then: Yup.number()
      .required()
      .test('range-value', strings.rangeDaysError, function(val) {
        // max: weeks=99, days=365
      })
  })
})
```

**Tests**: `AssignDueDate.test.tsx` — tests disabled submit for missing date, zero dynamic value, days > 365

#### Pattern: Empty Yup (no field rules) + separate error state

Many enrollment modals use `validationSchema: () => Yup.object()` with no fields. Actual validation comes from child components (`AssignDueDate isValid`, `ErrorBannerWithPopover`, async API errors).

**Files**: `EnrollLearnersModal.js`, `AddLearningPathManagersModal.js`, `AssignReviewersModal.js`

#### Pattern: Session Modal cross-field time validation

**File**: `SessionModalFields.helpers.js`

```ts
endTime: Yup.object().when(['startTime', 'pastSession'], {
  is: (start, past) => start && !past,
  then: Yup.object().test('validTime', strings.endTimeValidation, function(end) {
    return isAfter(end, this.parent.startTime)
  })
})
```

**Tests**: `SessionModalFields.helpers.test.js` has a `describe('validationSchema')` block.

#### Pattern: Score validation (assessments)

**File**: `ChangeLessonScoreModal.helpers.js`

```ts
scoreChangeInputField: Yup.number()
  .when('radioValue', {
    is: 'set_percentage',
    then: Yup.number().required(strings.inputEmptyErrorMessage)
      .min(0).max(100).integer()
  })
```

#### Pattern: AI-generated wizards (`validateEnhancedForm` pattern)

Used in: `AiGeneratedCourseWizard.tsx`, `AiGeneratedLessonWizard.tsx`, `SmartContentGenerationWizard.tsx`

```ts
// Custom function outside Yup
const validateCourseForm = (values) => {
  const errors = {};
  if (!values.audience) errors.audience = strings.audienceRequired;
  // ...
  return { errors, isValid: Object.keys(errors).length === 0 };
};

// Formik
<Formik validate={(values) => validateCourseForm(values).errors} ...>
```

### Engagement & Pitches Features

#### Pattern: `useValidationProps` (pitches only)

**File**: `web/client/features/pitches/hooks/useValidationProps.js`

Defers `validateOnChange` until first submit:
```js
// Returns validationSchema function that tracks first call
// validateOnChange=false until schema is first invoked (submit attempt)
```

Used in: `DSRSettingsModal.js`, many share modals

**Tests**: `hooks/__tests__/useValidationProps.test.js`

#### Pattern: Bulk pitch step validation

**Files**: `BulkPitch/validation/step1Validation.ts`, `step2Validation.ts`, `step3Validation.ts`

```ts
// Step 2 — recipients
recipients: Yup.array()
  .min(1, 'At least one recipient required')
  .max(500, 'Maximum 500 recipients'),
unsubscribedEmails: Yup.array().test('empty', ...) // must be empty for submit

// Step 3 — conditional passcode + expiration
passcode: Yup.string().when('passcodeEnabled', {
  is: true,
  then: Yup.string().required().matches(PASSCODE_REGEX)
})
```

**Tests**: `step1Validation.test.ts`, `step2Validation.test.ts`, `step3Validation.test.ts`

#### Pattern: Server error parsing for forms

```ts
// From useBulkEmailShare.ts
function extractErrorMessages(response) {
  if (response.errors) return response.errors.map(e => e.message);
  if (response.error)  return [response.error];
  return ['Unknown error'];
}

// From DSRSettingsModal — API 400 → Formik status
JSON.parse(errorResponse).errors → setFormikFormStatus({ title, errors })
// FormSubmissionErrors renders MessageBanner + error list
```

#### Pattern: Meeting time validation

**File**: `validateMeetingTimeInput.js`

```ts
const schema = Yup.object({
  time: Yup.string().matches(TIME_REGEX, strings.timeFormatInvalid),
  endTime: Yup.string().test('end-after-start', strings.endTimeValidation, function(end) {
    return parseTime(end) > parseTime(this.parent.startTime)
  })
})
```

**Tests**: `validateMeetingTimeInput.test.js`

### Settings Feature

#### Pattern: SSO/OIDC cross-protocol validation

**File**: `OIDCConfiguration.tsx`

```ts
clientSecret: Yup.string().when([configFields.ssoProtocol, configFields.mode], {
  is: (protocol, mode) => protocol === 'oidc' && mode === 'add',
  then: Yup.string().required('Client secret required')
})
```

#### Pattern: Email domain async validation

**File**: `EmailDomainInput.js`

```ts
emailDomain: Yup.string()
  .max(MAX_LENGTH)
  .matches(DOMAIN_REGEX, { message: 'Invalid domain format' })
  .test('unique', 'Already added', (val) => !existingDomains.includes(val))
  .test('not-banned', 'Not allowed', (val) => !badEmailDomains.includes(val))
  .test('valid-domain', 'DNS lookup failed', async (val) => {
    return await isValidEmailDomainPromise(val)
  })
```

#### Pattern: Password policy range validation

**File**: `PasswordPolicy.helpers.js`

```ts
minLength: Yup.number().min(POLICY_LIMITS.min).max(POLICY_LIMITS.max)
maxAge: Yup.number().min(0).max(365)
invalidLoginAttempts: Yup.number().min(3).max(20)
```

### Content, Spots, Upload Features

#### Pattern: Upload validation layers

```
1. Client — file type check (extension/MIME whitelist)
2. Client — file size check (20GB default, 50MB for DocumentUploadModal)
3. Client — non-empty check (chunkedUploadService.ts throws for 0-byte files)
4. Server — WebalyticsUploadValidator (HMAC, save_as enum, file params)
```

**Error key insight**: `DocumentUploadModal` has hardcoded 50MB, NOT from `Limits`. Gap between client and backend limits can cause surprising errors.

#### Pattern: Share email limits (backend)

```ruby
# share_helpers.rb
if total_target_user_count > 50_000  # single item
  errors.push({ error: "MAXIMUM_TARGET_USERS", name: Intl.t(...) })
end
if total_target_user_count > 1_000   # multiple items
  errors.push({ error: "MAXIMUM_TARGET_USERS_MULTI", name: Intl.t(...) })
end
raise ValidationError.new({ status: "errors", errors: errors })
```

Frontend receives `{ status: "errors", errors: [{ error: "CODE", name: "message" }] }`.

#### Pattern: `EmailPeopleModalV2` length validation

```ts
message: Yup.string().max(Limits.spot.description.maxLength),  // 1000
subject: Yup.string().max(Limits.share.subject.maxLength),     // 200
sharedWith: Yup.array().min(1, strings.shareWithError)
```

#### Pattern: SpotPolicy cross-field validation

**File**: `content/SpotPolicy/helpers/form.ts`

```ts
feedbackOwners: Yup.array().when('feedbackType', {
  is: 'admins',
  then: Yup.array().min(1, strings.rules.feedbackOwnersRequired)
}),
expirationInterval: Yup.number().when('expirationType', {
  is: 'automatic',
  then: Yup.number().required().positive()
})
```

#### Pattern: Spot title character validation

**File**: `CreateSpotModal/CreateSpotModal.js`

```ts
title: Yup.string()
  .required(strings.required)
  .max(100)
  .test('no-special-chars', strings.specialCharsError, (val) => {
    if (!validateTitleCharacters) return true;
    return !/[<>;]/.test(val)
  })
```

### PageDesigner Blocks

#### Pattern: Valibot schema for ALL block types

Every page designer block has a `types.ts` with Valibot schema:

```ts
// Text, Html, Image, Header, Navigation, Banner, Spots, People, Divider, Spacer
// All use: safeParseWithDefaultsAndLog(blockSchema, settings, blockId)
```

**Critical rule**: `safeParseWithDefaults` NEVER throws — it substitutes defaults for bad fields. This means broken settings render the block in default state, not an error.

**Exception**: `BlockRenderError.tsx` catches render failures and shows `MessageBanner "Schema Validation Error"`.

#### Pattern: LexicalTextEditor in-editor validation

```ts
// Image dimensions
if (width <= 0 || height <= 0) showInvalidMessage('Must be > 0')

// Table size
if (rows < 1 || rows > 30 || cols < 1 || cols > 30)
  showInvalidMessage('Must be 1-30')
```

#### Pattern: Dead anchor link detection

**File**: `pagedesigner/hooks/useDeadAnchorLinkError.ts`

Checks `#anchorId` links in Banner, Image, Navigation blocks against **existing block IDs** in the page design. Invalid anchor → field error + section `hasErrors`.

#### Pattern: SaveSmartPageModal validation

**File**: `pagedesigner/components/SaveSmartPageModal/SaveSmartPageModal.js`

```ts
// Yup + Formik
title: Yup.string().required().max(200),
targetSpot: Yup.string().required(),
// Play kind requires audience min 1 entry
play: Yup.object().when('kind', {
  is: 'play',
  then: Yup.object({ audience: Yup.array().min(1) })
})
```

Server also validates type migration compatibility (`page_design_validate.ts` → `SaveSmartPageTypeWarning`).

### Digital Room Builder

#### Pattern: DocuSign envelope validation (manual, not Formik)

**File**: `CreateDocuSignEnvelopeModal.tsx`

```tsx
// Not Yup/Formik — manual showValidation state
const [showValidation, setShowValidation] = useState(false);

// On submit attempt:
setShowValidation(true);
const isValid = templates.length > 0 &&
  recipients.every(r => r.name.trim() && isValidEmail(r.email));
if (!isValid) return;
```

`invalidMessage` shown on fields only when `showValidation === true`.

#### Pattern: Digital Room Save modal

```ts
title: Yup.string().required().max(Limits.drTitle),
notes: Yup.string().max(Limits.drNotes)
```

#### Pattern: Contact block `getErrors` helper

**File**: `digitalroombuilder/components/blocks/Contact/helpers.ts`

Returns array of error objects. Properties panel checks `hasErrors` to show section-level error badge. Different from AutoDocs block validation — uses `getErrors` function not `getPropertyErrors()` class method.

---

## CROSS-CUTTING PATTERNS

### Pattern: "Empty Yup" with manual guards

Multiple features use `validationSchema: () => Yup.object()` (empty) and handle validation through:
1. Child component `onFormReady({ isValid })` callbacks
2. Manual `isValid` state derived from child validity
3. `ErrorBannerWithPopover` for server-returned errors

**Examples**: All training enrollment modals, some meeting modals, `SkillSelectionModal`

### Pattern: `isValid && dirty` submit guard

Standard pattern for edit forms:
```tsx
disabled={isSubmitting || !formik.isValid || !formik.dirty}
```

**Note**: `!dirty` means forms that open pre-filled cannot be saved without changing anything. This is intentional but can confuse users who expect to confirm without changes.

### Pattern: API 400 error mapping to Formik status

When backend returns 400:
```ts
// Formik `status` is set, not `errors`
setFormikFormStatus({ title: 'Validation failed', errors: parsedErrors })
// FormSubmissionErrors renders MessageBanner + error list
```

Used extensively in pitches share flows.

### Pattern: `createError` for contextual Yup messages

```ts
.test('custom-rule', '', function(value) {
  if (!isValid(value)) {
    return this.createError({ message: `${value} is invalid` });
  }
  return true;
})
```

`this.createError` allows dynamic messages with context from `this.parent` (other field values).

---

## TEST COVERAGE GAPS — FULL CODEBASE

| Area | Gap | Risk |
|------|-----|------|
| Due date Yup schemas (LP/Course enrollment) | `EnrollLearnersStepperModal.helpers.test.ts` tests initial values, NOT Yup rules | Range errors (maxWeeksError, maxDaysError) could regress silently |
| Assessment form UI | Tests mock `validationSchema` — real Yup matrix not asserted | Complex assessment validation schema untested |
| `useValidation` AutoDocs hook | No dedicated unit test | Error grouping config misconfiguration throws at runtime |
| FormSlides subcomponents | Stub `useValidation` → errors: {} | Error display bugs won't be caught |
| DocuSign envelope validation | No test for `showValidation` toggling | Submit-without-validation path untested |
| Session recording edit | No `__tests__` found | Video trim validation errors untested |
| Meeting topic modal | Tests exist but shallow (mock validators) | Cross-field meetingType/speaker/keyword combos untested |
| Bulk pitch step validations | **WELL TESTED** — step[1-3]Validation.test.ts | Exception: good coverage |
| Settings integration (400 responses) | `settings_controller_spec.rb` covers Salesforce, deals, passwords | SharePoint app-only, AEM service account less covered |
| Dead anchor validation | No dedicated test | Broken internal links in smart pages undetected |

---

## GOTCHAS & TRAPS

1. **`validate_required` nil bug**: In `settings.rb`, if `params[key]` is `nil`, no error is added. Use `validate_required_new` for new code.

2. **`EditCopyModal` description max 2010, not 2000**: The constant `MAX_DESCRIPTION = 2010` is 10 above `Limits.item.description.maxLength`. If you're syncing backend/frontend limits, this will cause inconsistency.

3. **Upload size: 20GB vs 50MB**: Standard upload allows 20GB; `DocumentUploadModal` is hardcoded to 50MB. The `Limits` helper is not used in `DocumentUploadModal`.

4. **Share user limit warning vs error**: Backend returns `status: "warnings"` (not `"errors"`) for limits like 50K users. Frontend must handle both statuses.

5. **`useValidationProps` vs `useValidation`**: Completely different things. `useValidationProps` (pitches) defers Formik `validateOnChange`. `useValidation` (AutoDocs) reads Redux errors. Never confuse these.

6. **`CopilotModal.validationSchema = () => true`**: Not a Yup schema. `validationSchema` receiving `true` is not standard Formik — no actual validation runs.

7. **Section `valid` flag (AutoDocs)**: `updateSectionsValidity` in `page_design.ts` is ONLY called from AutoDoc middleware, not from generic page designer column/section UI. Generic sections do not have a `valid` flag.
