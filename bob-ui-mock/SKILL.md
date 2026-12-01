---
name: bob-ui-mock
description: >-
  Generates interactive HTML UI mocks themed to the project's design system.
  Runs twice in the SDLC pipeline: after feature spec (wireframe fidelity) and
  after technical design (high fidelity with real component mapping). Use when
  generating UI mockups, creating HTML prototypes, visualizing feature screens,
  or when the user says "UI mock", "mock screen", or "generate mock".
---

# UI Mock

Produces one self-contained HTML file showing every key screen and state of a feature, in the product's own look, so people can react to the experience before it's built. It runs only when the user chose `generate` as the mock source (other sources are handled by the orchestrator; see `bob-orchestrate/resources/ui-mock-sources.md`), at one of two fidelities passed in as `fidelity`:

| Mode | When | Reads | Shows |
|------|------|-------|-------|
| **wireframe** | Phase 1a, after the spec | `feature-spec.md` | Layout, flow and states, components labelled |
| **high-fidelity** | Phase 2a, after the design | spec + `technical-design.md` | Real design tokens, components and data shapes |

## Phase Contract

Follow `templates/phase-contract.md` in BoB: the user's definition of done, the documentation standard, inputs, stacks and the knowledge base.

## Inputs

- `feature-spec.md` (approved) for a wireframe; `technical-design.md` too for a high-fidelity mock
- `.sdlc/config.yaml`

## Steps

### Step 1: Read the context

From the spec: personas and workflows, the P0/P1 requirements with UI impact, acceptance criteria (they define the states), edge and error cases. In high-fidelity mode, also the design's API contracts (realistic data), frontend components and sequence diagrams.

**Done when** you know the fidelity, the requirements to show, and the page where the feature lives.

### Step 2: Choose the design system

Unless the orchestrator passed `design_system`, ask the user: **[DS] Project design system** (the product's own tokens, fonts and components, found in the codebase) or **[GN] Generic / Modern** (a clean neutral default). Then gather the tokens and components per [references/design-systems.md](references/design-systems.md).

**Done when** the design system is chosen and, for the project design system, each token and component has its source file recorded.

### Step 3: Inventory the screens

List every screen or state to show, each mapped to its requirements: the entry point (the existing page with the new affordance), each happy-path step, loading, success, warnings (partial success, soft errors), errors (validation, network, permission denied) and empty states.

**Done when** every P0 requirement has at least one screen or state in the table.

### Step 4: Build the mock

Write `<artifact_dir>/<feature-slug>/ui-mock.html`: the real application shell around the feature; every token as a `:root` CSS variable with its source in a comment; a fixed control bar that switches between all states, opening on the entry point; each element mapped to the chosen design system's component (mapping in the reference); realistic domain data, never lorem ipsum; short annotations on new elements in the entry view; all CSS inline, with at most one font link. Apply the fidelity rules in the reference (wireframe: grayscale, labelled components, Design Notes; high-fidelity: full tokens, contract data, no annotations).

**Done when** the file is self-contained, opens in a browser without console errors, shows the entry point in the real page shell with overlays on top of it, reaches every state from the control bar, uses the chosen design system's tokens and fonts, uses realistic data, and matches its fidelity.

### Step 5: Present

Give the path, the table of states with their requirements, the design assumptions (component and layout choices), and how to open it (in a browser, switching states with the control bar). In wireframe mode, say which components the high-fidelity pass will refine.

**Done when** the user has everything they need to react to the mock.
