---
name: bob-user-flows
description: Identifies and documents all user flows for a feature with Mermaid diagrams and requirement traceability. Use when mapping user journeys, identifying user flows, or documenting feature interactions.
---

# User Flow Identification

Maps every user interaction path through the feature, with diagrams and requirement traceability.

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Document Standard

Write the document per `templates/doc-standard.md` in BoB: TL;DR first, readable in 15–20 minutes by a junior engineer, every decision written down, MVP scope only. It outranks any step below that asks for more length.

## Prerequisites

- Approved `feature-spec.md` (requirements and personas)
- Approved `technical-design.md` (system architecture and API contracts)

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **user_flows** phase and apply them per [references/kb-guidance.md](references/kb-guidance.md).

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
