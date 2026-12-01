# Design Systems and Fidelity

Part of `bob-ui-mock`; steps named here without a file are in `../SKILL.md`.

## Option DS: Project design system

Research the product's own design system from the codebase (and the knowledge base's style guide, if loaded):

1. **Brand tokens**: find where colours, brand variables and theme tokens are defined (SCSS/CSS variable files, a theme object, a tokens package) and use those values.
2. **Typography and spacing**: the font family, type scale, spacing scale and border radii the app uses.
3. **Components**: find the component library the app uses (an internal package or a third-party one) and read the components this feature needs (button, dialog, badge, notification, progress, text field, select) for their API and styling.
4. **Application shell**: find the top navigation and page layout so the mock sits in the real chrome.
5. **Feature-specific chrome**: find the page or view where this feature lives and the UI around it (sidebar, toolbar, panels, content area).

Record the file each token or component came from, so reviewers can check it.

## Option GN: Generic / Modern

Use a clean, professional default design system with no codebase dependency:

1. **Font**: Inter (Google Fonts) or system font stack (`-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`).
2. **Colors**: Neutral gray scale (`#111`, `#333`, `#666`, `#999`, `#e5e7eb`, `#f9fafb`) with a single accent blue (`#2563eb`) and semantic colors (green `#16a34a`, amber `#d97706`, red `#dc2626`).
3. **Spacing**: 4px grid (`4, 8, 12, 16, 24, 32, 48`).
4. **Radii**: `4px` for controls, `8px` for cards, `12px` for dialogs.
5. **Components**: Standard HTML patterns — no specific component library to replicate. Use clean borders, subtle shadows (`0 1px 3px rgba(0,0,0,.1)`), and consistent padding.
6. **Application shell**: Simple top bar (height 56px, white background, bottom border) with logo text + breadcrumb. No sidebar unless the feature requires one.

## Component mapping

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

## Fidelity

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
