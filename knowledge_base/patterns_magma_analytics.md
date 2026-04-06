# Highspot Magma & Analytics — Architecture and Validation Patterns
> Generated: 2026-04-03 | Source: nutella/web, nutella/web/client/analytics
> Cross-reference: patterns_backend_ruby.md, patterns_testing.md

---

## What is Magma?

**Magma is an EXTERNAL platform service** — not a Ruby module or TypeScript class inside the Nutella codebase.

Magma handles:
- **Analytics** — canonical analytics config, EQL report definitions, GraphQL analytics API
- **Content processing** — upload, processing, virus scanning pipelines
- **Search** — Solr integration (response_provider = "magma")
- **Pipeline jobs** — background job execution (mail, virus scan, etc.)
- **Roleplay recordings** — media upload endpoint

**Never assume Magma code is in this repo.** Fix bugs by adjusting how Nutella calls/interprets Magma responses.

---

## 1. Magma Integration Points in Nutella (Ruby)

### 1a. HTTP Client

**File**: `web/common/lib/magma_request_handler.rb`

```ruby
class MagmaRequestHandler
  def post_json(path, body, headers = {})
    url = "#{G.api_url}#{path}"
    response = RestClient.post(url, body.to_json, {
      'USER-SECRET' => user.secret,
      'USER-EMAIL'  => user.email,
      'USER-DOMAIN' => user.domain_id,
      'Content-Type' => 'application/json'
    }.merge(headers))
    JSON.parse(response.body)
  end
end
```

### 1b. Analytics GraphQL Proxy

**File**: `web/common/lib/analytics_request_handler.rb`

```ruby
# Routes analytics GraphQL queries through Magma
post '/analytics/graphql', body, { 'analytics-scenario-id' => scenario_id }
```

### 1c. Test Mode Guard

**File**: `web/common/test/test_mode.rb`

```ruby
TestMode.magma_available?  # => ENV["MAGMA_TEST_SERVICES_AVAILABLE"] != "false"
```

**Pipeline client** uses this to skip mail jobs in test:
```ruby
Pipeline::Client.mail_enabled?  # => false if !TestMode.magma_available?
```

### 1d. Pipeline Enqueue Pattern

```ruby
# Nutella enqueues a job IN Magma
Pipeline::Client.enqueue_check_schema(collection: 'autodocs', mode: :monitor)
Pipeline::Client.enqueue_validate_json_schema_job(...)
```

Job types: `check_schema_v1`, `validate_json_schema_job_v1`, `virus_scan_v1`, `mail_v2`

---

## 2. Analytics Frontend — Validation Architecture

### 2a. No Valibot/Zod in Analytics

The analytics layer uses **TypeScript types** + **runtime field reference checks** — NOT Valibot or Zod.

### 2b. Blueprint / Data Contract Types

**Files**: `web/client/analytics/blueprints/types/`

```ts
// blueprint.ts
interface ReportBlueprint {
  schemaVersion: string;
  minDatasetVersion?: string;
  dataViews: DataView[];
}

// dataView.ts
interface DataView {
  queryOptions: QueryOptions;
  requirements?: Requirements;
  resultTransform?: 'as_percent' | 'as_time_amount' | ...;  // string union = compile-time contract
}
```

`resultTransform` is a **string union** — invalid transforms caught at TypeScript compile time.

### 2c. Blueprint Schema Upgrade + Field Reference Validation

**File**: `web/client/analytics/blueprints/schemaUpdate/index.ts`

```ts
updateBlueprintSchema(blueprint)    // version migration
validateReportBlueprintFieldReferences(blueprint, metadata)   // field existence check
scrubBlueprintEntityFilterArguments(blueprint)  // sanitize invalid filter args
```

**File**: `web/client/analytics/QueryBuilder/customFields/verifyFieldReferences.ts`

```ts
// Walks filters/columns/groups/sort and validates each field exists
function validateReportBlueprintFieldReferences(blueprint, metadata) {
  blueprint.dataViews.forEach(view => {
    view.queryOptions.filters?.forEach(filter => {
      if (!entityExists(filter.entity, metadata)) scrubFilter(filter);
      if (!resolveField(filter.field, metadata)) scrubFilter(filter);
    });
  });
}
```

**Pattern**: Invalid references are **scrubbed** (removed silently) rather than throwing errors — graceful degradation for saved blueprints with stale field references.

### 2d. Requirements & Dataset Version Gating

**File**: `web/client/analytics/QueryBuilder/common/requirements.ts`

```ts
function checkRequirements(blueprint, userContext): RequirementResult {
  // Check user rights/roles
  if (!userContext.can(requirement.right)) return { met: false, reason: 'insufficient_rights' };
  
  // Check feature flags
  if (requirement.featureFlag && !isFeatureEnabled(requirement.featureFlag)) 
    return { met: false };
  
  // Check dataset version (if FF enabled)
  if (isFeatureEnabled('analytics_validate_min_dataset_required')) {
    if (!minDatasetVersionMet(blueprint, datasetVersion)) 
      return { met: false, reason: 'dataset_version_too_old' };
  }
}
```

**File**: `web/client/analytics/QueryBuilder/metadata/index.ts`

```ts
function getMinDatasetVersionRequired(blueprint, columnMetadata): string {
  // Returns max(blueprint.minDatasetVersion, all column.minDatasetVersion)
  // Used to gate whether reports can be shown for a user's dataset version
}
```

### 2e. Anonymization Validation (Scorecards)

**File**: `web/client/analytics/Scorecard/hooks/useValidateScorecardBlueprint.ts`

```ts
// Validates that anonymization rules don't expose group data
const result = validateUsersAndGroupsQueryProps(blueprint, anonymizationConfig);
if (!result.valid) setValidationError(result.reason);
```

**File**: `web/client/analytics/ReportV2/hooks/useValidateUsersAndGroups.helpers.ts`

GraphQL-based validation — calls backend to verify group size thresholds.

---

## 3. Database / Schema Validation (Mongo `$jsonSchema`)

These are backend jobs that validate MongoDB documents against JSON Schema — not the Valibot/Yup frontend system.

**Files**:
- `web/common/jobs/schema/check_schema_job.rb` — scans Mongo, builds path/type maps
- `web/common/jobs/schema/validate_json_schema_job.rb` — loads JSON Schema files, validates docs
- `web/common/models/validations/validate_schema.rb` — runs Mongo `$jsonSchema` aggregation
- `db/schema_validation/schemas/` — JSON Schema definition files

**Two modes**:
- `APPLY_SCHEMA_DEFINITIONS_A` — enforces schema (rejects invalid docs)
- `MONITOR_SCHEMA_DEFINITIONS_A` — reports only (doesn't reject)

---

## 4. Magma-Specific Error Handling Patterns

### 4a. Magma response errors → Nutella `halt`

When Magma returns non-2xx:
```ruby
begin
  result = MagmaRequestHandler.new(user).post_json(path, body)
rescue RestClient::BadRequest => e
  halt 400, json(JSON.parse(e.response.body))
rescue RestClient::Unauthorized => e
  halt 403, json("Not authorized")
end
```

### 4b. Analytics GraphQL errors

The analytics proxy passes Magma GraphQL errors through transparently. Frontend handles `data.errors` array from GraphQL response.

### 4c. Pipeline job failures

Pipeline jobs (in Magma) report back via Mongo document status fields. Nutella polls or receives webhooks:
```ruby
# Check job result
item.pipeline_status  # 'processing', 'complete', 'failed'
item.pipeline_error   # error message if failed
```

---

## 5. Integration Testing (Magma-dependent)

**Files**: `web/spec/magma-integration/`

These specs require `MAGMA_TEST_SERVICES_AVAILABLE=true` and a real Magma instance.

```ruby
# In spec_helper
skip "Magma not available" unless TestMode.magma_available?
```

**Never run magma-integration specs in unit test mode** — they will be skipped automatically.

---

## 6. Key Constants & Config

| Constant | Value | Purpose |
|---------|-------|---------|
| `G.api_url` | Magma API base URL | All Magma HTTP calls |
| `G.home_base_url` | Magma home URL | Session/auth |
| `G.cdn_tunnel_magma_host` | CDN endpoint | Media delivery |
| `ENV["MAGMA_TEST_SERVICES_AVAILABLE"]` | `"false"` in unit tests | Skip Magma-dependent code |

---

## 7. Analytics Schema Version Coupling

Analytics blueprint versions are coupled to Magma schema versions. Comments in integration tests document this:

```ts
// "v1.1.0 requires magma schema 2.28"
```

**When analytics features break**: check if the blueprint `schemaVersion` or `minDatasetVersion` needs bumping to match a Magma deployment.

---

## 8. Quick Reference

```
Magma is EXTERNAL — you cannot fix Magma bugs from Nutella.
You can fix HOW Nutella calls Magma or handles its responses.

Analytics validation layers:
  1. TypeScript types → compile-time field contracts
  2. verifyFieldReferences → runtime field existence check  
  3. checkRequirements → user rights + FF + dataset version
  4. Scorecard anonymization → GraphQL-based validation
  5. Blueprint upgrade → migration on load

Pipeline validation layers:
  1. check_schema_v1 → structural Mongo scan
  2. validate_json_schema_job_v1 → $jsonSchema aggregation against static schema files
```
