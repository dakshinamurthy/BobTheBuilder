---
name: bmad-sda-user-flows
description: Identifies and documents all user flows for a feature with Mermaid diagrams and requirement traceability. Use when mapping user journeys, identifying user flows, or documenting feature interactions.
---

# User Flow Identification

Maps every user interaction path through the feature, with diagrams and requirement traceability.

## Prerequisites

- Approved `feature-spec.md` (requirements and personas)
- Approved `technical-design.md` (system architecture and API contracts)

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **user_flows** phase. Use them as follows:

- **Frontend patterns** (e.g., `patterns_frontend_react.md`): Use the error display patterns table to ensure error flows match real UI behavior — inline field errors, modal banners, ErrorSummary, toast notifications. When documenting error flows, specify which error display pattern applies (e.g., "Formik field error shown inline" vs "ErrorSummary badge in Properties panel"). Reference the three validation systems decision tree to annotate which system each flow's form uses.
- **Backend patterns** (e.g., `patterns_backend_ruby.md`): Use to understand the API error response shapes that drive frontend error flows. `ValidationError` → `halt 400, json(e.errors)` produces specific response structures; `ValidationErrorPresenter` wraps for client display. Share endpoint returns `{ error: "CODE", name: i18n }` with status in payload. Error flows should document the exact API response shape the frontend consumes.
- **Validation limits** (`patterns_validation_complete.md`): Reference the KEY CONSTANTS table when documenting form field limits in user flows. Boundary flows should use exact values (e.g., "User enters 201st character in title" → "Validation error shown"). Reference the gotchas & traps section when documenting edge case flows — known traps like `validate_required` nil bug, `EditCopyModal` limit mismatch (2000 vs 2010), or `useValidationProps` vs `useValidation` confusion should be called out as edge cases if the feature touches those areas.
- **Bug patterns** (`fix_knowledge_base.md`): Cross-reference the feature's code areas via `kb_index.json → by_code_area`. Known UX bugs (tooltip dismiss P001, stale closure P021, Formik validateOnBlur P034, a11y patterns P028-P030) should surface as edge case flows or alternative paths, ensuring the user flow documents don't just describe happy paths.
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): When the feature involves analytics dashboards, scorecards, or reporting, document flows that account for Magma availability (pipeline processing state, error states when Magma is down). Use `item.pipeline_status` / `item.pipeline_error` states as flow decision points.
- **Style guide**: Reference naming conventions to ensure flows use correct Highspot terminology consistently. Use the Blueprint/DataView conventions for any flows involving scorecards, drilldowns, or data views.
- **Repo structure**: Use to verify that component names referenced in flows correspond to real components in the codebase. Annotate flows with actual file paths where the behavior lives.

### Step 1: Read Prior Artifacts

1. Read the `feature-spec.md` -- extract all requirements (P0/P1/P2) and personas
2. Read the `technical-design.md` -- extract API endpoints, components, and sequence diagrams
3. Read the template at [templates/user-flows.md](templates/user-flows.md)

### Step 2: Identify All Flows

For each persona, identify every path through the feature:

**Primary flows** (happy path):
- The main way each persona accomplishes their goal
- One flow per major use case

**Alternative flows**:
- Different valid paths to the same outcome (e.g., keyboard shortcut vs. menu click)
- Flows for different user roles or permission levels

**Error flows**:
- What happens when validation fails
- What happens when an API call fails
- What happens when the user lacks permission
- What happens on timeout or network error

**Edge case flows**:
- Empty states (first-time use, no data)
- Boundary conditions (max items, long text, special characters)
- Concurrent actions (two users editing the same thing)
- Interrupted flows (user navigates away mid-process)

### Step 3: Document Each Flow

For each identified flow, write using the template structure:

1. **Header**: ID, name, type, trigger, preconditions, linked requirements
2. **Steps table**: Numbered steps with actor, action, system response, and state changes
3. **Mermaid flowchart**: Visual representation of the flow
   - Use `flowchart TD` for simple linear flows
   - Use `sequenceDiagram` for flows involving multiple system components
   - Include decision diamonds for branching points
4. **Decision points**: Each branch point with options and criteria
5. **Exit points**: Every way the flow can end (success, cancel, error)

### Step 4: UX / Figma Validation Against PRD

Before finalizing flows, validate the user experience against any available design artifacts:

**If Figma designs exist:**
1. Ask the user: "Are there Figma designs or mockups for this feature? If so, provide the Figma link or screenshots."
2. If provided, compare each user flow against the Figma design:
   - Does the flow's trigger match what the Figma shows (e.g., button placement, menu item, keyboard shortcut)?
   - Does the flow's step sequence match the Figma screen sequence?
   - Are there screens in Figma that don't correspond to any documented flow? (these are gaps)
   - Are there flows documented that don't have a Figma screen? (these need design)
3. Document gaps in a **PRD vs. Figma Gap Analysis** table:

| Gap ID | Type | PRD/Flow Reference | Figma Reference | Description | Impact |
|--------|------|-------------------|-----------------|-------------|--------|
| G-001 | Missing in Figma | UF-003 Error flow | N/A | Error state not designed | Needs design before implementation |
| G-002 | Missing in PRD | N/A | Screen 4 - Empty state | Empty state designed but not in spec | Add to user flows |

**If no Figma designs exist:**
1. Flag this explicitly: "No UX designs were provided. User flows are based solely on the PRD and technical design."
2. For each flow, note which screens/states would need UX design before frontend implementation.
3. Recommend: "The following flows need UX design before proceeding to test plan: [list]"

**If the feature is backend-only:**
1. Skip UX validation but document: "This feature is backend-only. No UI flows or Figma validation required."

### Step 5: Build Traceability Matrix

Create a mapping from every requirement in the feature spec to the flows that cover it:

- Each P0 requirement MUST be covered by at least one primary flow
- Each P1 requirement SHOULD be covered by at least one flow
- Flag any uncovered requirements as gaps

### Step 6: Self-Review

Verify before presenting:
- [ ] Every P0 requirement maps to at least one flow
- [ ] At least one error flow is documented
- [ ] At least one edge case flow is documented
- [ ] Every flow has a Mermaid diagram
- [ ] Every flow has defined exit points (success + at least one failure)
- [ ] Traceability matrix is complete
- [ ] Uncovered requirements (if any) are listed as gaps
- [ ] **Figma/UX validation is documented** (gap analysis table, or explicit note that no designs exist, or backend-only flag)
- [ ] **Screens needing UX design are listed** (if applicable)

Write to `<artifact_dir>/<feature-slug>/user-flows.md`.
