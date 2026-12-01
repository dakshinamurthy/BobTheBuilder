# Refine the Golden Dataset

Part of `bob-design`; steps named here without a file are in `../SKILL.md`. AI features only.

If groom (Phase 1, Step 6) wrote `<artifact_dir>/<feature-slug>/golden-data.md` and `<artifact_dir>/<feature-slug>/golden-data.json`, refine them now that the schemas, API contracts, and data model are firm.

> **Why design owns this step**: The Output Contract for an AI-driven feature is often left as `"status": "TBD — design phase"` during groom because the assembled prompt's response shape only stabilizes once the technical design picks a chunking strategy, streaming mode, persistence layer, etc. Phase 2b (Security Review) then adds adversarial cases. By Phase 4 (Test Plan) the dataset must be complete enough that every test case can cite a `GD-NNN`.

## 1: Lock the Output Contract

For every `GD-NNN` whose `expected_output_contract.status` is `"TBD — design phase"`:

1. Replace the TBD entry with concrete **structural invariants** (required fields, value ranges, forbidden tokens) derived from the API Contracts and Data Model sections of this design.
2. Cite the exact `technical-design.md` §location (e.g., `"schema_ref": "technical-design.md#api-contracts/POST-/podcasts"`).
3. Update `expected_assertions` so they are checkable by a snapshot test (Phase 7).

## 2: Add design-driven cases

Architecture decisions made in this phase typically surface new edge / negative cases the grooming step could not anticipate. For each of the following dimensions that applies, add at least one `GD-NNN`:

- **Chunking / pagination boundaries** (e.g., "chapter spans the page boundary", "input exactly equals the chunk size", "input one token over the chunk size")
- **Streaming vs. single-shot** (e.g., "stream truncated mid-response", "abrupt provider disconnect", "first chunk arrives after timeout budget")
- **Caching paths** (e.g., "cache hit returns identical output", "cache miss falls back to provider", "stale-while-revalidate edge")
- **Tenant isolation probes** (e.g., "request crafted to read another tenant's RAG corpus → expected: empty / 403")
- **Tool-calling / agent paths** (only if the design adds any tools): one happy path per tool + one schema-violation negative per tool

## 3: Cross-check coverage against the design

Walk the Data Model and API Contracts. Every distinct shape (request body / response body / persisted entity) must have at least one happy + one edge `GD-NNN`. Flag any uncovered shape as a gap to fill before the design phase completes.

## 4: Keep the two files in lockstep

Whenever you edit `golden-data.json`, you must update `golden-data.md` to match (and vice versa). The two files are the same content in two formats; they are not the same authority — but they must agree. Bump `schema_version` and add `"refined_in_phase": "design"` to the JSON when you edit.

## 5: Backfill if missing

If `ai_driven: true` was set retroactively (legacy feature) and groom did not produce a golden dataset, generate one now using the structure documented in `bob-groom/references/golden-dataset.md`. Do NOT skip this — Phases 4, 6, and 8 all assume the dataset exists for AI-driven features.

If `ai_driven: false`, skip this step entirely (golden datasets are AI-only).
