---
name: bob-user-flows
description: Identifies and documents all user flows for a feature with Mermaid diagrams and requirement traceability. Use when mapping user journeys, identifying user flows, or documenting feature interactions.
---

# User Flow Identification

Maps every user interaction path through the feature, with diagrams and requirement traceability.

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

- `feature-spec.md` and `technical-design.md`, approved
- `security-review.md` hand-off notes (abuse and failure flows) and the UX reference (`ui-mock.html` or Figma URL) when present

## Instructions

### Step 1: Read Prior Artifacts

1. Read the `feature-spec.md` -- extract all requirements (P0/P1/P2) and personas
2. Read the `technical-design.md` -- extract API endpoints, components, and sequence diagrams
3. Read the template at [templates/user-flows.md](templates/user-flows.md)

**Done when** you know every requirement, the security review's abuse and failure flows, and whether a UX reference exists.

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

**Done when** every P0 requirement has a flow, and there is at least one error flow and one edge-case flow.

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

**Done when** every flow has a Mermaid diagram and exit points for success and at least one failure.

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

**Done when** the UX check is written down: a gap table, or a note that no designs exist or the feature is backend-only, plus the screens that still need design.

### Step 5: Build Traceability Matrix

Create a mapping from every requirement in the feature spec to the flows that cover it:

- Each P0 requirement MUST be covered by at least one primary flow
- Each P1 requirement SHOULD be covered by at least one flow
- Flag any uncovered requirements as gaps

**Done when** the matrix is complete and uncovered requirements are listed as gaps. Then write `<artifact_dir>/<feature-slug>/user-flows.md`.

