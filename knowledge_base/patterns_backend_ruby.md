# Highspot Backend Ruby — Validation Patterns
> Generated: 2026-04-03 | Source: nutella/web (common, api, app, hspt, common/autodocs)
> Cross-reference: patterns_frontend_react.md, patterns_testing.md

---

## Architecture Overview

Highspot's backend is **Padrino/Sinatra**, NOT Rails. This means:
- **NO** `validates :field, presence: true` (ActiveRecord style)
- **NO** `params.require(:x).permit(...)` (ActionController strong params)
- Validation is **imperative**: `raise ValidationError.new(...)` or `errors.push({...})`
- HTTP errors use **`halt <status>, json(...)`**

---

## 1. The `ValidationError` Class (Global)

**File**: `web/common/models/exceptions.rb`

```ruby
class ValidationError < StandardError
  attr_accessor :errors   # String | Hash | Array
  attr_accessor :props    # { status: 400 } etc.

  def initialize(errors = {}, props = {})
    self.errors = errors
    self.props  = props
  end

  def as_json(*args)
    { errors: errors, props: props }.as_json(*args)
  end
end
```

**Key**: `errors` can be a **String**, **Hash** (`{ field: "msg" }`), or **Array** — callers decide shape.

**Common call patterns**:
```ruby
raise ValidationError.new("Simple message string")
raise ValidationError.new(:identifier => "message")
raise ValidationError.new({ :status => "errors", :errors => errors_array })
raise ValidationError.new(result.errors.to_h, { :status => 400 })  # Dry contract
```

---

## 2. API Layer — HTTP Guards (`web/api/controllers/`)

**Pattern**: Parse body → validate → `halt 400` on failure; `rescue ValidationError`

```ruby
# Body parsing guard
begin
  input = JSON.parse(request.body.read)
rescue StandardError => e
  halt 400, json(e.message)
end

# ValidationError rescue → expose .errors to client
rescue ValidationError => validation_error
  halt 400, json(validation_error.errors)   # NOTE: .errors not full .as_json

# Service result guard
result = SomeService.call(params)
unless result[:success]
  halt 400, json(errors: result[:errors])
end
```

**Important**: API typically serializes `validation_error.errors` (the inner value) NOT the full `as_json`. Frontend receives `{ "field": "message" }` or `["error string"]`.

**File**: `web/api/helpers/validation_helpers.rb` — JWT/schema validation returning `halt 400, json({ message:, errors: })`

---

## 3. App Layer — Controller Validation (`web/app/controllers/`)

**Pattern**: `validate_params_for_*` functions building error arrays, `halt 400` if any, `rescue ValidationError`

```ruby
# Error array pattern
errors = validate_params_for_account_basics(params)
halt 400, json(errors) if errors.length > 0

rescue ValidationError => exn
  halt 400, json(exn)   # full as_json (includes props)
```

**Built-in validator helpers** (in `settings.rb`, ~11000+ lines):

| Method | Validates | Error key |
|--------|-----------|-----------|
| `validate_required(params, errors, :attr, "Label")` | Non-empty string | `{ attr:, desc: }` |
| `validate_presence(params, errors, :attr)` | `.blank?` false | `{ attr:, desc: "Required" }` |
| `validate_max_length(params, errors, :attr, max)` | Length ≤ max | `{ attr:, desc: }` |
| `validate_is_numeric(params, errors, :attr)` | Parseable number | `{ attr:, desc: }` |
| `validate_is_range(params, errors, :attr, min, max)` | Numeric in range | `{ attr:, desc: }` |
| `validate_url(params, errors, :attr)` | Valid URL | `{ attr:, desc: }` |
| `validate_phone_number(params, errors, :attr)` | Phone format | `{ attr:, desc: }` |

**Sanitization before validation**:
```ruby
params = sanitized_params_from_request          # strips dangerous chars
params = sanitized_and_trimmed_params_from_request  # + trim whitespace
SpecialCharactersHandling.apply(params[:field]) # domain-specific
```

---

## 4. AutoDocs Validation System (`web/common/autodocs/`)

### 4a. Parse-time — `ObjectReader` + `ValidationError` (hard failures)

**File**: `web/common/autodocs/object_reader.rb`

```ruby
def error(message)
  raise ValidationError.new("#{message} at #{path.join(',')}")
end

def read_string(values = nil)
  error("Value is not a string") if !is_string
  value = read_value
  error("Must be one of #{values.join(',')}") if values && !values.include?(value)
  value
end
```

**Expression parse**:
```ruby
case kind
when "literal" then ...
else raise ValidationError.new("Unexpected expression kind: #{kind}")
end
```

### 4b. Design-time — `ExpressionError` + `errors.push` (soft, collected)

**File**: `web/common/autodocs/error.rb` — Defines error classes with `kind` + `id`:

```ruby
class ExpressionError < Error
  def to_hash
    { "kind" => self.kind, "id" => self.expression.id }
  end
end
```

Error factories: `ExpressionError.unknown_identifier(expr)`, `.missing_identifier`, `.unknown_values`, `.invalid_value`

**Expression validate** (collects, returns type):
```ruby
def validate(environment, user, errors)
  type = environment[self.identifier]
  return type["kind"] if type
  errors.push(ExpressionError.unknown_identifier(self))
  Value::Type::ANY
end
```

**Cross-field validation** (`InvokeExpression#validate_value`):
```ruby
case function.kind
when EQUALS, NOT_EQUALS
  errors.push(ExpressionError.unknown_values(arguments[1], [value])) if !values.include?(value)
when CONTAINS_ALL
  unknown = value.select { |v| !values.include?(v) }
  errors.push(ExpressionError.unknown_values(arguments[1], unknown)) if unknown.length > 0
end
```

### 4c. Form validation (`web/common/autodocs/forms/`)

**Required field pattern** (`form_input.rb`):
```ruby
is_required = band.settings.dig("form", "required")
raise ValidationError.new("Invalid form input value for: #{kind}") if is_required == true && form_input.to_s.strip.empty?
```
> **Note**: `.to_s.strip.empty?` is the nil-safe pattern (P033 in KB). Original `.empty?` raised `NoMethodError` on nil (was HS-157654).

**Date coercion before validation**:
```ruby
date = Date.strptime(form_input, format)
date.strftime(output_format)
rescue ArgumentError
  errors.push({ "message" => Hspt::Intl.t("...", "Invalid date") })
```

**Item authorization validation** (`form_content.rb`):
```ruby
item = validate_item_for_content(user, item_id, content_kind)
errors.push({ "message" => Hspt::Intl.t("...", "Not authorized") }) unless item
```

**Aggregator** (`web/common/autodocs/validator.rb`):
```ruby
def validate
  {
    annotations: validate_annotations,
    forms:       validate_forms,
    templates:   validate_templates,
    settings:    validate_settings,
    functions:   validate_functions
  }
end
```

---

## 5. Dry::Validation Contracts (`web/common/contracts/`, `web/common/models/commands/`)

**Pattern**: Schema definition → `call(input)` → result → errors as Hash

```ruby
class Contracts::Base < Dry::Validation::Contract
end

contract = SomeContract.new(user: user)
result = contract.call(input.deep_symbolize_keys)
raise ValidationError.new(result.errors.to_h, { status: 400 }) unless result.success?
```

**Cross-field rules** (initiatives, assessments):
```ruby
rule(:start_date, :end_date) do
  key.failure("must be before end date") if values[:start_date] > values[:end_date]
end

rule(:content_item_id, :content_item_title) do
  if values[:scenario_type] == "content"
    key(:content_item_id).failure("is missing") if values[:content_item_id].blank?
  end
end
```

**Dry error messages** localized via `web/config/dry_rb_errors.rb`:
```ruby
"filled?"     => Hspt::Intl.t(..., "must be filled")
"inclusion?"  => Hspt::Intl.t(..., "must be one of: {list}")
"str?"        => Hspt::Intl.t(..., "must be a string")
```

---

## 6. Commands Layer — Bulk / Structured Errors

**File**: `web/common/models/commands/items/share_helpers.rb`

```ruby
errors = []
errors.push({ error: "MAXIMUM_TARGET_USERS", name: Hspt::Intl.t("...", "Max 50,000 users") })
raise ValidationError.new({ status: "errors", errors: errors }) if errors.length > 0
```

**Pattern**: errors array with `{ error: "CODE", name: "human message" }` — **error codes for frontend i18n**.

---

## 7. `ValidationErrorPresenter` — Normalizing for HTTP Response

**File**: `web/api/presenters/validation_error_presenter.rb`

Converts **String / Hash / Array** `ValidationError#errors` → `[{ attr:, desc: }]` for consistent JSON shape.

```ruby
# Input: "Simple string"
# Output: [{ attr: nil, desc: "Simple string" }]

# Input: { identifier: "too long" }
# Output: [{ attr: "identifier", desc: "too long" }]
```

---

## 8. Pipeline / Schema Validation (Mongo)

**File**: `web/common/pipeline/pipeline_client.rb` — enqueues remote jobs:
- `check_schema_v1` — scans Mongo collection, builds path/type maps
- `validate_json_schema_job_v1` — loads JSON Schema files, validates documents

**File**: `web/common/models/validations/validate_schema.rb` — uses Mongo `$jsonSchema` aggregation

**JSON Schema files**: `db/schema_validation/schemas/` — static document schemas

---

## 9. Error String Localization

All user-facing messages use `Hspt::Intl.t("hash_key", "Default English string")`:
```ruby
Hspt::Intl.t("5Fm4FQ7Q", "Required")
Hspt::Intl.t("OU9FQ3id", "{attr_label} is required", { attr_label: label })
```

**NEVER** hardcode English strings in validation messages — always use `Hspt::Intl.t`.

---

## Quick-Reference: Pattern Decision Tree

```
Is this a parse failure (invalid structure/type)?
  → raise ValidationError.new("message")

Is this a business rule violation (soft, collectible)?
  → errors.push(ExpressionError.xxx / { "message" => Hspt::Intl.t(...) })

Is this an HTTP parameter guard?
  → halt 400, json(message_or_errors)

Is this a complex schema with cross-field rules?
  → Dry::Validation::Contract → raise ValidationError.new(result.errors.to_h)

Is this a bulk operation result?
  → errors array with { error: "CODE", name: i18n_string }
```
