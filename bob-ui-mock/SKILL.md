---
name: bob-ui-mock
description: >-
  Generates interactive HTML UI mocks themed to the project's design system.
  Runs twice in the SDLC pipeline: after feature spec (wireframe fidelity) and
  after technical design (high fidelity with real component mapping). Use when
  generating UI mockups, creating HTML prototypes, visualizing feature screens,
  or when the user says "UI mock", "mock screen", or "generate mock".
---

# UI Mock Generation

Produces a standalone HTML file that visualizes all key screens and states for a feature, themed to the project's actual design system.

## When this skill runs

This skill is **only invoked when the user picked `generate` as the UI mock source** for the relevant phase (see `bob-orchestrate/resources/ui-mock-sources.md`). The user has three other options at Phase 1a (Wireframe) and Phase 2a (High-Fidelity):

| User-selected source | Who handles the phase | This skill runs? |
|----------------------|----------------------|------------------|
| `generate` | This skill, sandboxed | **Yes** |
| `html` | Orchestrator copies the user's HTML to `<feature-dir>/ui-mock.html` | No |
| `figma` | Orchestrator records the user's Figma URL in `progress.yaml.ui_mock.figma_url` | No |
| `skip` | Orchestrator marks the phase `skipped` | No |

If you are reading this inside a sandbox invocation, the orchestrator has already verified the source is `generate`. Proceed with the instructions below.

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Prerequisites

- An approved `feature-spec.md` (for wireframe-fidelity mocks)
- A `technical-design.md` (for high-fidelity mocks — optional, triggers enhanced output)
- Access to `.sdlc/config.yaml` for project details

## Fidelity Modes

This skill runs at two fidelity levels depending on where it is in the pipeline:

| Mode | Trigger | Input Artifacts | Output |
|------|---------|-----------------|--------|
| **Wireframe** | After feature spec (Phase 1a) | `feature-spec.md` | Layout, flows, and states with placeholder components |
| **High-Fidelity** | After technical design (Phase 2a) | `feature-spec.md` + `technical-design.md` | Pixel-accurate component mapping with real design tokens |

The orchestrator passes a `fidelity` parameter (`wireframe` or `high-fidelity`) to indicate which mode.

## Instructions

### Step 1: Read Context

1. Read the feature spec (`feature-spec.md`) to understand:
   - User personas and their workflows
   - P0/P1 requirements that have UI implications
   - Acceptance criteria (these define the states to mock)
   - Edge cases and error states
2. If `technical-design.md` exists (high-fidelity mode), also read:
   - API contracts (to show realistic data shapes in the mock)
   - Frontend component architecture (to map to real components)
   - Sequence diagrams (to understand state transitions)

### Step 2: Choose the Design System

Before generating any HTML, ask the user which design system to use. Present this choice using the AskQuestion tool:

```
Which design system should the mock use?

  [DS] Project design system — the product's own components, fonts and brand tokens, found in the codebase
  [GN] Generic / Modern     — Clean, modern UI with Inter font, neutral palette, and standard component patterns
```

If the AskQuestion tool is unavailable, ask conversationally. If the orchestrator has already specified a `design_system` parameter, skip this question and use that value.

#### Option DS: Project design system

Research the product's own design system from the codebase (and the knowledge base's style guide, if loaded):

1. **Brand tokens**: find where colours, brand variables and theme tokens are defined (SCSS/CSS variable files, a theme object, a tokens package) and use those values.
2. **Typography and spacing**: the font family, type scale, spacing scale and border radii the app uses.
3. **Components**: find the component library the app uses (an internal package or a third-party one) and read the components this feature needs (button, dialog, badge, notification, progress, text field, select) for their API and styling.
4. **Application shell**: find the top navigation and page layout so the mock sits in the real chrome.
5. **Feature-specific chrome**: find the page or view where this feature lives and the UI around it (sidebar, toolbar, panels, content area).

Record the file each token or component came from, so reviewers can check it.

#### Option GN: Generic / Modern

Use a clean, professional default design system with no codebase dependency:

1. **Font**: Inter (Google Fonts) or system font stack (`-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`).
2. **Colors**: Neutral gray scale (`#111`, `#333`, `#666`, `#999`, `#e5e7eb`, `#f9fafb`) with a single accent blue (`#2563eb`) and semantic colors (green `#16a34a`, amber `#d97706`, red `#dc2626`).
3. **Spacing**: 4px grid (`4, 8, 12, 16, 24, 32, 48`).
4. **Radii**: `4px` for controls, `8px` for cards, `12px` for dialogs.
5. **Components**: Standard HTML patterns — no specific component library to replicate. Use clean borders, subtle shadows (`0 1px 3px rgba(0,0,0,.1)`), and consistent padding.
6. **Application shell**: Simple top bar (height 56px, white background, bottom border) with logo text + breadcrumb. No sidebar unless the feature requires one.

### Step 3: Inventory the Screens

From the spec and design, enumerate every distinct screen or state that needs visualization:

1. **Entry point**: Where does the user trigger this feature? Show the existing page with the new affordance (button, menu item, link).
2. **Primary flow states**: Each step in the happy path gets its own view.
3. **Loading/progress states**: If the feature involves async operations.
4. **Success state**: The completed/confirmed view.
5. **Warning states**: Partial success, type mismatches, soft errors.
6. **Error states**: Validation failures, network errors, permission denied.
7. **Empty states**: First-time use, no data available.

Create a table mapping each state to its requirements traceability:

```
| # | State | Requirement | Description |
|---|-------|-------------|-------------|
| 1 | Entry point | R-001 | Button on the existing form field |
| 2 | Prompt input | R-001 | User describes what they want |
| 3 | Loading | R-002 | Progress with step indicators |
| 4 | Success | R-002, R-003 | Generated result with validation badges |
| 5 | Type warning | R-004 | Mismatch notification with use-anyway option |
| 6 | Error | R-002 | Runtime error with hint and retry |
```

### Step 4: Generate the HTML Mock

Write a single self-contained HTML file to `<artifact_dir>/<feature-slug>/ui-mock.html`.

**Structure requirements:**

1. **Full page chrome** — Include the application shell (nav bar, sidebar, content area, properties panel) so the feature is shown in its real context, not in isolation.

2. **Design system tokens as CSS variables** — Map every color, font, spacing, and radius token from the design system research into `:root` CSS variables. Comment the source of each token.

3. **Interactive state switching** — Add a fixed control bar (top or bottom) with a segmented control that toggles between all states. The default view should be the entry point (feature in context without modal/overlay).

4. **Component fidelity** — Map each UI element to the chosen design system:

   **If the project design system (DS):** map each need to the component found in step 2, naming it as the codebase does:

   | UI Need | Component (example) |
   |---------|--------------|
   | Modal/overlay | `Dialog` (12px radius, header/body/footer) |
   | Action buttons | `Button` with its variants (primary, secondary, destructive) |
   | Status indicators | `Badge` (success, warning, critical) |
   | Alerts/messages | `Notification` (block presentation, success/warning/critical/info) |
   | Loading spinner | `Progress` (ring appearance, indeterminate) |
   | Text fields | `TextField` / `TextArea` |
   | Dropdowns | `Select` |
   | Side panels | The app's panel or drawer component |

   **If Generic (GN):**

   | UI Need | Generic Mapping |
   |---------|----------------|
   | Modal/overlay | Centered card with backdrop, 12px radius, header/body/footer sections |
   | Action buttons | Filled (primary), outlined (secondary), red outlined (destructive) |
   | Status indicators | Pill badges with semantic background tints |
   | Alerts/messages | Bordered box with icon, semantic left border or background tint |
   | Loading spinner | CSS border-based ring animation |
   | Text fields | Standard `<input>` / `<textarea>` with focus ring |
   | Dropdowns | Standard `<select>` with custom chevron |
   | Panels | Bordered card with section dividers |

5. **Realistic data** — Use plausible data from the spec's domain (not lorem ipsum). If the spec mentions Salesforce accounts, use "Acme Corp" not "Test Company".

6. **Annotation callouts** — For the entry-point view, add subtle annotations pointing to new UI elements explaining what they are (e.g., arrow + "New AI Generate button").

7. **No external dependencies** — The HTML file must be fully self-contained. Inline all CSS. The only allowed external resource is a Google Fonts link for the project's typeface.

### Step 5: Fidelity-Specific Adjustments

**Wireframe mode** (after feature spec):
- Use grayscale palette with one accent color for interactive elements
- Component shapes should be recognizable but don't need pixel-perfect styling
- Focus on layout, flow, and state coverage
- Label components with their intended design system names (e.g., "← Dialog" annotation)
- Include a "Design Notes" section at the bottom listing assumptions about component choices

**High-fidelity mode** (after technical design):
- Full color palette from design system tokens
- Pixel-accurate component styling (borders, shadows, gradients, radii)
- Realistic API response data from the tech design's contract examples
- No component annotations (the mock should look production-ready)
- Include timing/performance indicators if the tech design specifies latency budgets

### Step 6: Self-Review Checklist

Before presenting the mock, verify:

- [ ] Every P0 requirement from the spec has at least one corresponding screen/state
- [ ] The application shell matches the real page where this feature lives
- [ ] CSS variables are sourced from the chosen design system (codebase tokens for HS, defined defaults for GN)
- [ ] Font family matches the choice (Source Sans Pro for HS, Inter/system stack for GN)
- [ ] All states are reachable via the interactive control bar
- [ ] No external CSS/JS dependencies (except Google Fonts)
- [ ] Data shown is domain-realistic (not lorem ipsum)
- [ ] Entry-point view shows the feature in full page context
- [ ] Modal/dialog overlays render on top of the actual page (not in isolation)
- [ ] The HTML file opens correctly in a browser with no console errors
- [ ] **Wireframe mode**: grayscale + annotations present
- [ ] **High-fidelity mode**: full design tokens + production-like appearance

### Step 7: Present to User

Present the mock with:
1. The artifact path
2. A table of all states/screens included with their requirement mapping
3. Any design assumptions made (component choices, layout decisions)
4. Instructions: "Open `ui-mock.html` in a browser and use the control bar to switch between states"
5. If wireframe mode: note which components will be refined in the high-fidelity pass after tech design
