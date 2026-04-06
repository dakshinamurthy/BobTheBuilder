# Fix Knowledge Base

> Index: see `kb_index.json` for keyword / code-area / crew / category lookups.
> Patterns: 48 | Last updated: 2026-04-03
> Extended pattern files: patterns_backend_ruby.md, patterns_frontend_react.md, patterns_magma_analytics.md, patterns_testing.md, patterns_validation_complete.md

---

## Batch Grouping Guide

When processing multiple tickets, use these grouping signals to cluster related bugs before investigating. Fixing a group together (one branch, one commit) is always preferred over fixing one at a time.

### Signal 1 — KB Pattern Match (strongest signal)
Look up symptom keywords in `kb_index.json → by_keyword`. If two or more tickets map to the same pattern ID, they very likely share a root cause. Fix them together.

**Examples from session history:**
- HCL-8801 + HCL-8738 → both matched `form_block_state` patterns → batched into `fix/batch-hcl-8801-hcl-8738`
- HCL-9652 + HCL-9313 → both matched `ui_completeness` and `mobile_ui` → batched into `fix/hcl-9652-hcl-9313`
- HCL-10062 + HCL-10414 + HCL-10090 + HCL-3083 → all matched `accessibility` pattern → batched into `fix/accessibility-batch`

### Signal 2 — Same Title Token
Tickets with the same `[Feature]` or `[Component]` bracket token share a code area. Group them for investigation even if the specific bugs differ, to reduce repeated codebase searches.

Look up tokens in `agentic-fix/title_token_map.json`.

### Signal 3 — Same Error String
If two tickets mention the same JavaScript error, Ruby exception, or NR error message, their root cause is likely the same code path. Fix together.

### Signal 4 — Same Jira Status Pattern
Before grouping for fixes, segregate by Jira status first:
- **Skip group**: In Progress, Code Review, Ready for Test, Deploy & Follow Up, Framing, Blocked
- **Triage group**: Untriaged, To-Do, Open
- **Resume group**: tickets where clarification was previously posted and answers have arrived

### Signal 5 — Same Crew + Same Component
If two tickets from the same crew both reference the same component in their title or description, treat them as a soft group even without KB or token matches.

### Anti-pattern: Forced grouping
Do NOT force tickets into a group just to reduce branch count. If investigation reveals different root causes, split into separate branches. A wrong batched fix is worse than two separate correct fixes.

---

## P031: Already-In-Progress Ticket Detection (Batch Triage)
- **Crews**: All
- **Code Area**: N/A (batch triage pattern)
- **Category**: triage
- **Symptom Keywords**: in progress, code review, ready for test, framing, blocked, deploy follow up, already deployed, being worked, someone else working
- **Root Cause**: When processing a batch of tickets, tickets with certain Jira statuses are being actively handled by the engineering team and should not be touched by the AI agent. Investigating or generating fixes for these would cause duplicate work and potentially conflict with in-progress changes.
- **Fix Pattern**: Skip entirely — post no Jira comment, generate no branch. Simply note the ticket's status in the batch classification output. Only process tickets in Untriaged, To-Do, or Open state.
- **Statuses to skip**: `In Progress`, `Code Review`, `Ready for Test`, `Deploy & Follow Up`, `Framing`, `Blocked`, `Closed`, `Won't Fix`, `Duplicate`
- **Statuses to process**: `Untriaged`, `To-Do`, `Open`
- **Key distinction from P017 (Wrong Crew)**: P017 = ticket is in the right state but assigned to the wrong team. P031 = ticket is in the right team but already being worked — skip it regardless of crew assignment.
- **Example Tickets**: HS-157820 (In Progress), HS-143372 (Code Review), HS-159003 (Ready for Test), HS-158358 (Deploy & Follow Up)

---

## P001: Tooltip Cross-Chart Coordination
- **Crews**: Scorecards (any crew using ChartTooltips)
- **Code Area**: `Scorecard/components/Charts/ChartTooltips/`
- **Category**: chart_rendering
- **Symptom Keywords**: tooltip, dismiss, multiple tooltips, mouseOut, obstruct, remain visible, hover, chart navigation
- **Root Cause**: `useChartTooltip.js` creates independent state per chart instance. No cross-chart coordination means hovering a new chart doesn't dismiss the previous tooltip. The 250ms mouseOut delay allows multiple tooltips to overlap.
- **Fix Pattern**: Add a module-level `activeTooltipDismiss` variable in `useChartTooltip.js`. In the positioner callback, call the previous tooltip's dismiss function before setting the new active one.
- **Example Tickets**: HS-90244 (Scorecards, FIXED), HS-145857 (duplicate), HS-85752 (duplicate)
- **Key Files**: `useChartTooltip.js`, `ChartTooltipV2.tsx`, `HighspotChart.js`

---

## P002: Stacked Bar Tooltip Positioning
- **Crews**: Scorecards (any crew using StackedBarChartWithDrillDown)
- **Code Area**: `Scorecard/components/Charts/`
- **Category**: chart_rendering
- **Symptom Keywords**: tooltip, stacked bar, positioning, first segment, wrong position, left side, bar chart
- **Root Cause**: `StackedBarChartWithDrillDown.js` is missing `customOptions.useLastTooltipPosition: true`. The base `StackedBarChart.js` has it (added in a 2021 fix for HS-33099) but the drilldown variant was never updated. Without this flag, the default positioner uses first-point coordinates.
- **Fix Pattern**: Add `customOptions: { useLastTooltipPosition: true }` to `StackedBarChartWithDrillDown.js`, matching the pattern in `StackedBarChart.js`.
- **Example Tickets**: HS-145864 (Scorecards, FIXED)
- **Key Files**: `StackedBarChartWithDrillDown.js`, `StackedBarChart.js`, `useChartTooltip.js`

---

## P003: Missing Drilldown Sort Config
- **Crews**: Scorecards, Autodocs (likely), Training (likely)
- **Code Area**: `blueprints/scorecards/*/dataViews/*.ts`
- **Category**: drilldown_config
- **Symptom Keywords**: drilldown, sort, sorting, column order, defaulting to Item, wrong sort, sort not working
- **Root Cause**: Drilldown configs in `dataViews.*.ts` files are missing the `sort` property. When omitted, the drilldown defaults to sorting by the first column (typically "Item"), not the intended column like "Updated At" or "Date".
- **Fix Pattern**: Add `sort: [{ fieldName: SORT_ORDER.DESC_NULLS_LAST }]` to the drilldown config object. Use the appropriate field name (e.g., `updatedAt`, `createdAt`). Check other scorecards for the correct pattern.
- **Example Tickets**: HS-141118 (Scorecards, FIXED — Autodocs scorecard dataViews)
- **Key Files**: `dataViews.autodocs.ts` (v1.0.0 and v1.1.0)

---

## P004: Locale Typo Pattern (en-GB)
- **Crews**: Scorecards, Training (any crew with UK English locale strings)
- **Code Area**: `web/public/js/locales/`, scorecard string files
- **Category**: localization
- **Symptom Keywords**: locale, en-GB, UK English, spelling, enrolment, enrollment, enroled, enrolled, British, translation
- **Root Cause**: The `hs.locale.en-gb.js` file contained systematic typos — `enroled` instead of the correct UK English past tense `enrolled` (which doubles the L). These affected Course and Learning Path scorecards.
- **Fix Pattern**: Search `hs.locale.en-gb.js` for the misspelled term and replace all instances. UK English rules: enrol/enrolment (present/noun) but enrolled/enrolling (past tense/gerund double the L).
- **Example Tickets**: HS-137340 (Scorecards, FIXED — Learning Path), HS-137312 (duplicate, same fix)
- **Key Files**: `web/public/js/locales/hs.locale.en-gb.js`

---

## P005: Axis Label Clipping (overflow:allow)
- **Crews**: Scorecards (any crew using BlueprintChart with percent stacking)
- **Code Area**: `Scorecard/components/Charts/`, `BlueprintChart.js`
- **Category**: chart_rendering
- **Symptom Keywords**: label, clipping, cut off, truncated, 100%, overflow, axis, percent, chart edge
- **Root Cause**: `highchartsAxisLabelsFormatter` in `BlueprintChart.js` was missing `overflow: 'allow'` on percentage axis labels. When `swapXAndY: true` (horizontal bar chart), the rightmost 100% label gets clipped by the chart boundary.
- **Fix Pattern**: Add `overflow: 'allow'` to the label config returned by `highchartsAxisLabelsFormatter` for percentage-type axes. Reference pattern: `chartStyles.ts` spider chart already uses `overflow: 'allow'`.
- **Example Tickets**: HS-138274 (Scorecards, FIXED — Course Scorecard progress chart)
- **Key Files**: `BlueprintChart.js`

---

## P006: Chart Axis Misalignment (useHTML label height)
- **Crews**: Scorecards (any crew with side-by-side charts with different label lengths)
- **Code Area**: `Scorecard/components/Charts/`, `BlueprintChart.js`
- **Category**: chart_rendering
- **Symptom Keywords**: chart alignment, misaligned, different height, label wrapping, 2 lines, axis height, side by side, grid layout
- **Root Cause**: `highchartsAxisLabelsFormatter` default case uses plain SVG text labels for string-type categories with no height control. Sibling charts in the same grid row auto-size X-axis label area independently. When one chart wraps labels to 2 lines and another doesn't, plot areas become misaligned.
- **Fix Pattern**: Switch to `useHTML: true` with `min-height: 2.4em` (consistent 2-line height), `-webkit-line-clamp: 2` (truncation after 2 lines), and `word-break: break-word` (consistent wrapping).
- **Example Tickets**: HS-135240 (Scorecards, FIXED — Initiative Business Drivers charts)
- **Key Files**: `BlueprintChart.js`

---

## P007: Drilldown Missing Group By
- **Crews**: Scorecards, Training (any crew with drilldown tables that should group rows)
- **Code Area**: `blueprints/scorecards/*/dataViews/*.ts`
- **Category**: drilldown_config
- **Symptom Keywords**: drilldown, group by, flat table, no grouping, assessment type, grouped rows, table grouping
- **Root Cause**: The drilldown config's `groups` array doesn't include a field that the parent table groups by. The field exists as a flat column in the drilldown but not as a group-by dimension. This causes the drilldown to show a flat table instead of grouped rows.
- **Fix Pattern**: Move the field from the `columns` array to the `groups` array in the drilldown config. Verify the parent table's groups and ensure the drilldown mirrors them.
- **Example Tickets**: HS-145111 (Scorecards, FIXED — Skill Coaching assessments table, 4 dataView files)
- **Key Files**: `dataViews.skillCoaching.ts` (teamScorecard v1.1.0, v1.2.0; repScorecard v1.0.0, v1.1.0)

---

## P008: Undefined/NaN Display Guard
- **Crews**: Scorecards (any crew using ratio/shorthand transforms)
- **Code Area**: `Scorecard/components/helpers/`
- **Category**: data_display
- **Symptom Keywords**: undefined, NaN, shows undefined, tile shows undefined, display bug, ratio, shorthand, formatNumber
- **Root Cause**: `as_shorthand` in `ratioTransforms.js` has no NaN guard. When the input value is undefined, `Number(undefined)` returns NaN, which fails all comparisons, leaving `amount` as undefined. The template literal then renders the string "undefined".
- **Fix Pattern**: Add NaN guards to `as_shorthand` and `as_ratio` transform functions. Return a `0` fallback (or appropriate default) when the input is NaN or undefined.
- **Example Tickets**: HS-152342 (Scorecards, FIXED — Item scorecard tiles)
- **Key Files**: `ratioTransforms.js`

---

## P009: Division Measure Type Handler
- **Crews**: Scorecards (any crew using division-type measures in drilldowns)
- **Code Area**: `QueryBuilder/common/measures/`
- **Category**: drilldown_config
- **Symptom Keywords**: division, measure, drilldown error, Unexpected record measure function type, win rate, expression, count
- **Root Cause**: `toMeasureRecordData` in `measures/index.ts` only handles the `totalCount` function type in its switch statement, but entity-defined division operands use `count` with `field: '*'`. When a drilldown triggers with a division measure (e.g., Win Rate), the `count` case is missing and throws "Unexpected record measure function type".
- **Fix Pattern**: Add a `case 'count':` to the switch in `toMeasureRecordData` that returns `value: 1` per record row (same semantics as `totalCount` for record-level data).
- **Example Tickets**: HS-112804 (Scorecards, FIXED — Business Outcomes Win Rate drilldown)
- **Key Files**: `web/client/analytics/QueryBuilder/common/measures/index.ts`

---

## P010: Drilldown Entity DataSource Override
- **Crews**: Scorecards, Training (any crew with drilldowns accessing to_n relations)
- **Code Area**: `blueprints/scorecards/*/dataViews/*.ts`
- **Category**: drilldown_config
- **Symptom Keywords**: sort not working, drilldown sort, to_n relation, entity, dataSource, completion score, course member
- **Root Cause**: Drilldown inherits the parent tile's entity as its data source. When a column is accessed through a `to_n` (one-to-many) relation, the backend cannot sort through `to_n` relations. Clicking ASC/DESC has no effect on row order.
- **Fix Pattern**: Override the drilldown's `queryOptions` to use a different `dataSource` entity where the target relation becomes `to_1`. Add appropriate `groups` to maintain correct row identity. Match the pattern from similar drilldowns that work (e.g., progress tab drilldowns use `courseMembers` entity).
- **Example Tickets**: HS-126767 (Scorecards, FIXED — Course Scorecard enrolled learners drilldown)
- **Key Files**: `dataViews.enrollAndGovern.ts`

---

## P011: Highcharts Numeric Symbol Override
- **Crews**: Scorecards (any crew using Highcharts for large numbers)
- **Code Area**: `web/client/analytics/hooks/`
- **Category**: chart_rendering
- **Symptom Keywords**: billion, G, Giga, abbreviation, large numbers, numericSymbols, unit, chart label
- **Root Cause**: Highcharts defaults `numericSymbols` to metric prefixes where G = Giga (10^9) instead of the financial convention B = Billion. Charts displaying values in the billions show "G" instead of "B".
- **Fix Pattern**: Add a custom `numericSymbols` array with `'B'` for billion to `DEFAULT_HIGHCHART_CONFIG` in `useHighcharts.enums.js`.
- **Example Tickets**: HS-153565 (Scorecards, FIXED)
- **Key Files**: `web/client/analytics/hooks/useHighcharts.enums.js`

---

## P012: Already-Fixed Ticket Detection
- **Crews**: All
- **Code Area**: N/A (process pattern, not code pattern)
- **Category**: triage
- **Symptom Keywords**: already fixed, duplicate, deployed, clone, same bug, regression fixed
- **Root Cause**: Multiple tickets report the same bug, or a bug was already fixed via a sibling/clone ticket. The current code on `main` no longer exhibits the issue.
- **Fix Pattern**: Before generating a fix, always (1) search for related/cloned tickets via Jira, (2) check if any are marked Deployed, (3) verify the current code on `main` still has the bug by reading the relevant file. If already fixed, mark CANNOT_FIX and post an informational Jira comment referencing the fix ticket/PR.
- **Example Tickets**: HS-144913 (via HS-144914), HS-137312 (via HS-137340), HS-151324 (via HS-153303), HS-144907 (code already correct), HS-141553 (code correct after related fixes), HS-158869 (via HS-158358 toggle desync fix, v26.1.5)
- **Key Files**: N/A

---

## P013: Disabled UI Action for Degraded Resource State
- **Crews**: Autodocs (SpotControl, potentially other settings UIs)
- **Code Area**: `features/autodocs/pages/AutoDocEditor/Settings/components/SpotControl/`
- **Category**: ui_interaction
- **Symptom Keywords**: disabled, not clickable, can't delete, can't remove, no access, lost access, spot control, greyed out, delete icon
- **Root Cause**: UI actions (delete, remove, edit) are incorrectly disabled when a resource enters a degraded state (e.g., user lost access to a spot). The `disabled` prop and `notAllowed` CSS class are conditionally applied based on `NO_VIEW_ACCESS` status, preventing cleanup of stale resources.
- **Fix Pattern**: Remove the `disabled` condition from action buttons that should remain available for cleanup purposes. Keep warning/error messages visible but allow the action. The principle: users must always be able to remove a resource from a list, even if they can no longer access that resource.
- **Example Tickets**: HS-154042 (Autodocs, FIXED — SpotControl delete button)
- **Key Files**: `SpotControl.js`, `SpotControl.enums.js`

---

## P014: AutoDoc Preview Pipeline Architectural Limitation
- **Crews**: Autodocs
- **Code Area**: `web/common/autodocs/preview.rb`, `web/common/autodocs/page_preview.rb`, DAS pipeline
- **Category**: architecture_limitation
- **Symptom Keywords**: preview, page number, slide number, slidenum, thumbnail, always shows 1, wrong page number, preview mode
- **Root Cause**: `Preview.set_presentation_bindings` creates individual `PagePreview` per slide and queues the `autodocs_v1` pipeline job. The DAS pipeline (compiled Java) extracts each slide into a standalone single-slide PPTX for thumbnail rendering. PowerPoint's built-in `slidenum` dynamic field resolves to the slide's position within its deck — always 1 for a single-slide deck.
- **Fix Pattern**: CANNOT_FIX in web layer. Requires modifying the DAS pipeline service (Java) to replace dynamic `slidenum` fields with static text before slide extraction. Mark as CANNOT_FIX and explain the architectural limitation.
- **Example Tickets**: HS-146402 (Autodocs, CANNOT_FIX — page number always 1 in preview)
- **Key Files**: `web/common/autodocs/preview.rb`, `web/common/autodocs/page_preview.rb`, `web/common/autodocs/das/`

---

## P015: FormBlock Value Reset on Dynamic Mount
- **Crews**: Autodocs
- **Code Area**: `features/autodocs/formBlocks/FormChoice/`, `features/autodocs/formBlocks/FormInput/`, `features/autodocs/formBlocks/FormToggle/`
- **Category**: form_block_state
- **Symptom Keywords**: default value, not working, reset, dynamically added, choice block, form block, options, initial value, wiped, reverted
- **Root Cause**: `useEffect` hooks that watch options/value changes (e.g., in `FormChoice.tsx`) unconditionally reset the form value when options load for the first time. For dynamically added bands that have a pre-configured default value, this initial options-load triggers the reset, wiping the configured default before the user sees it.
- **Fix Pattern**: Add a guard (e.g., `hadPreviousOptions` ref) to distinguish between the first options-load (mount) and subsequent option changes. Only reset the value on actual option changes, not on initial mount when a default was already configured. Check `form_choice.rb` backend defaults and `FormChoiceBlockProperties.ts` schema for expected defaults.
- **Example Tickets**: HS-156373 (Autodocs, FIXED — Choice block default value wiped on dynamic add)
- **Key Files**: `FormChoice.tsx`, `FormChoiceBlockProperties.ts`, `util.ts` (getFormInitialValue), `defaults.ts`

---

## P016: Empty/Placeholder Ticket Detection
- **Crews**: All
- **Code Area**: N/A (process pattern, not code pattern)
- **Category**: triage
- **Symptom Keywords**: empty description, placeholder, no STR, no steps, no attachments, blank, template only
- **Root Cause**: Tickets filed as placeholders or with completely empty description fields (all panels blank — environment, STR, actual/expected result). No actionable information to analyze.
- **Fix Pattern**: Immediately mark as CANNOT_FIX with score 0.0. Post a Jira comment requesting the reporter fill in bug details. Do not waste analysis time attempting to locate code. Check if parent epic provides context; if not, move on.
- **Example Tickets**: HS-114490 (Autodocs, CANNOT_FIX — explicit "Place holder for HCL bugs"), HS-144705 (Autodocs, CANNOT_FIX — wrong crew + empty description)
- **Key Files**: N/A

---

## P017: Wrong Crew Assignment Detection
- **Crews**: All
- **Code Area**: N/A (process pattern, not code pattern)
- **Category**: triage
- **Symptom Keywords**: wrong crew, autogen, wrong feature, outside scope, different feature area
- **Root Cause**: Tickets assigned to the wrong feature crew (e.g., an Autogen/VoiceOver ticket routed to Autodocs queue). The feature code exists outside the crew's `scope_dirs`, making analysis futile.
- **Fix Pattern**: Check if the described feature maps to the crew's `scope_dirs` and `key_area_hint` in `crew_config.json`. If the feature is clearly outside scope (e.g., `web/client/features/autogen/` for Autodocs crew), mark CANNOT_FIX and post a Jira comment explaining the misrouting. Suggest the correct crew if identifiable.
- **Example Tickets**: HS-144705 (filed under Autodocs but is about Autogen VoiceOver generate button), HS-144224 (filed under Autodocs but is Autogen speech synthesis polling)
- **Key Files**: N/A (check `crew_config.json` → `scope_dirs`)

---

## P018: Alert Email Subject/Preheader Too Long
- **Crews**: Training Integrations (any crew with alert email definitions in `alert_commands.rb`)
- **Code Area**: `web/common/models/commands/alerts/alert_commands.rb`
- **Category**: email_content
- **Symptom Keywords**: email subject, preheader, too long, alert_commands, email notification, subject line, long subject, email template
- **Root Cause**: The `:subject` and `:preheader` lambdas for certain alert types reuse the exact same `Intl.t` translation key and full-length text as the `:message` body (~200 characters). Email subjects should be concise summaries (~50-70 characters) matching the pattern used by neighboring alerts in the same file (e.g., "Reminder: Course [{item}] is due on [{due_date}]").
- **Fix Pattern**: Replace the `:subject` and `:preheader` lambdas with shorter summary text using new `Intl.t` translation keys. Keep the `:message` and `:messages` fields unchanged. Reference other alert types in `alert_commands.rb` for appropriate subject length. Use new unique translation keys (8-char alphanumeric) so the shorter text doesn't conflict with existing translations of the long-form message.
- **Example Tickets**: HS-158168 (Training Integrations, FIXED — `course_in_learning_path_ending_soon` and `course_in_learning_path_ended` subjects shortened)
- **Key Files**: `web/common/models/commands/alerts/alert_commands.rb`

---

## P019: Polar Icon Sizing — CSS vs size Prop
- **Crews**: Autodocs (any crew using `@highspot/polar` or `@highspot/polar-ui` Icon components)
- **Code Area**: Any `.js`/`.tsx` file that imports `Icon` from `~/components/Icon`
- **Category**: ui_rendering
- **Symptom Keywords**: icon small, icon blurred, icon wrong size, trash icon, polar icon, css size, size not right
- **Root Cause**: `~/components/Icon` re-exports `@highspot/polar`'s SVG `Icon` component, which must be sized via its `size` prop (values: `"xsmall"`, `"small"`, `"medium"`, `"large"`). Applying CSS `width/height` overrides (especially with `!important`) causes an SVG viewport mismatch — the icon renders cropped or blurred at the wrong dimensions.
- **Fix Pattern**: (1) Add `size="small"` (or appropriate size) to the `<Icon>` component. (2) Remove the CSS class that applies `width` and `height` directly to the icon — it becomes dead code. Reference: `RemoveAnnotationCTA.js` shows the correct pattern (`size="large"`). The CSS `$spacing-medium = 16px` maps to `size="small"`.
- **Example Tickets**: HCL-5307 (Autodocs, FIXED — trash icon on annotation binding rows)
- **Key Files**: `AnnotationPropertyBindings.js`, `AnnotationPropertyBindings.module.scss`

---

## P020: Polar DatePicker moment Object Type Mismatch
- **Crews**: Autodocs (any feature using `DatePicker` from `@highspot/polar-ui`)
- **Code Area**: `web/client/pagedesigner/legacy/bands/autodocs/components/FormInput.js`
- **Category**: ui_interaction
- **Symptom Keywords**: date not showing, date picker empty after selection, date format wrong, polar date picker, date disappears, selected date not visible, mm/dd/yyyy
- **Root Cause**: The Polar `DatePicker` (`@highspot/polar-ui`) internally calls `useConvertToJSDate()` which only handles `Date | string | number`. If the `value` prop is a Moment.js object (returned by `getValue()` when `smartpages_v2_autodocs_only` is enabled), `useConvertToJSDate` returns `undefined`, resetting the picker's controlled value on every re-render and making the selected date disappear.
- **Fix Pattern**: In `getValue()`, return `parsedMoment.toDate()` (a JS `Date`) instead of `parsedMoment` when `isFeatureEnabled('autodocs_polar_date_picker')` is true. The legacy `DatePicker` path still receives a moment object (unchanged). Gate the conversion on the feature flag.
- **Example Tickets**: HCL-10168 (Autodocs, FIXED — date disappears after selection in mm/dd/yyyy format)
- **Key Files**: `web/client/pagedesigner/legacy/bands/autodocs/components/FormInput.js`

---

## P021: React Stale Closure in Formik Validation Callback
- **Crews**: Autodocs, any crew using Formik's `validate` option alongside React `useState`
- **Code Area**: `web/client/features/content/CreateAutoDocModal/CreateAutoDocModal.js`
- **Category**: form_block_state
- **Symptom Keywords**: button stays disabled, generate button disabled, save button stuck, all fields filled but button disabled, spot selection disabled button, stale state, race condition
- **Root Cause**: Formik's `validate` callback (set via `formikOptions.validate`) captures React state variables from its closure. When the user changes a field (e.g., selects a spot), Formik fires `validate` before React processes the `setState` call, so the captured state is stale. The callback then computes an incorrect validation result (e.g., `spotData = undefined`) and calls `setDisabled(true)`, overriding the correct `setDisabled(false)` from the direct event handler.
- **Fix Pattern**: In Formik's `validate(values)` callback, read field values from `values` (Formik's own current-values object, always fresh) rather than from external React state. Example: replace `findSpotById(spots, selectedSpotId)` with `findSpotById(spots, values.targetSpot)`. The React state setter can still be called (for other purposes) but its getter should not be read inside `validate`.
- **Example Tickets**: HS-88483 (Autodocs, FIXED — Generate button stays disabled after spot selection in Save As modal)
- **Key Files**: `web/client/features/content/CreateAutoDocModal/CreateAutoDocModal.js`

---

## P022: AutoDocs FormInput Default Expression Retained on Type Change
- **Crews**: Autodocs
- **Code Area**: `web/client/features/autodocs/formBlocks/FormInput/Properties.tsx`
- **Category**: form_block_state
- **Symptom Keywords**: expression retained, type change, default expression, error on type change, expression error, kind change, form input type, expression not cleared
- **Root Cause**: When the user changes the input type (`case 'type'` in `handleChange`), the code resets `values: ''` but does not reset `input.default.kind`. If the user had previously selected `kind: 'expression'`, the expression editor remains visible and its validation runs, producing a stale "Invalid expression" error. A previous fix attempt removed the expression clearing entirely (to stop the error), but this left the expression retained — also wrong.
- **Fix Pattern**: Set `kind: 'values'` in the type-change reset block. This hides the `Expression` component (rendered only when `defaultSourceKind === 'expression'`) and bypasses the expression validation branch in `FormInputBlockProperties.ts`. The expression object itself need not be cleared — hiding the kind is sufficient.
  ```typescript
  updatedFormData.input.default = {
    ...updatedFormData.input.default,
    kind: 'values',  // ← key addition
    values: '',
  };
  ```
- **Example Tickets**: HS-159615 (Autodocs, FIXED — expression retained with error after input type change; corrected prior incomplete fix)
- **Key Files**: `web/client/features/autodocs/formBlocks/FormInput/Properties.tsx`, `FormInputBlockProperties.ts`

---

## P023: Missing Placeholder Text in Modal Input Fields
- **Crews**: Autodocs (and any crew with input-heavy modals)
- **Code Area**: `web/client/features/content/CreateAutoDocModal/`
- **Category**: ui_completeness
- **Symptom Keywords**: placeholder, no placeholder, blank field, empty field, placeholder text missing, input hint, enter title, enter description
- **Root Cause**: Input fields rendered with `<Input label={...} />` or `<MarkdownInput label={...} />` simply have no `placeholder` prop passed. Both components support the `placeholder` prop but it was omitted during initial implementation.
- **Fix Pattern**: (1) Add `titlePlaceholder: Intl.t('kurww2xm', 'Enter title')` and `descriptionPlaceholder: Intl.t('aUlKf6k8', 'Enter description')` to the modal's `strings.js`. Both are pre-existing registered i18n keys used elsewhere in the codebase (look them up rather than inventing new keys). (2) Pass `placeholder={strings.titlePlaceholder}` and `placeholder={strings.descriptionPlaceholder}` to the respective components.
- **Example Tickets**: HCL-9475 (Autodocs, FIXED — CreateAutoDocModal title and description fields)
- **Key Files**: `CreateAutoDocModal.js`, `strings.js`
- **Key i18n Keys**: `'kurww2xm'` = "Enter title"; `'aUlKf6k8'` = "Enter description"

---

## P024: Success Notification Omitted After Async Creation
- **Crews**: Autodocs, Autogen (any crew using `ItemModel.ajaxStartAutogen` or similar async creation)
- **Code Area**: `web/client/features/autogen/modals/SmartContentGenerationModal/SmartContentGenerationWizard.tsx`
- **Category**: ui_completeness
- **Symptom Keywords**: no success popup, no confirmation, no toast, created but no message, success message missing, no notification after create
- **Root Cause**: The `onSuccess` callback of `ItemModel.ajaxStartAutogen` calls only `closeModal()` with no `Notifications.show()` call. The equivalent flow in `CreateAutoDocModal.js` correctly calls `Notifications.show(Notifications.createAutoDocSuccess)` before closing.
- **Fix Pattern**: Import `Notifications from '~/helpers/Notifications'` (which re-exports `@highspot/notifications`). Add `Notifications.show(Notifications.createAutoDocSuccess)` immediately before `closeModal()` in the `onSuccess` callback. `Notifications.createAutoDocSuccess = { type: 'success', message: 'AutoDoc Created' }` is already registered in `web/packages/notifications/src/Notifications.js`.
- **Example Tickets**: HCL-9652 (Autogen, FIXED — no popup after Voice Over / Audio Podcast creation)
- **Key Files**: `SmartContentGenerationWizard.tsx`, `web/packages/notifications/src/Notifications.js`

---

## P025: Informational Banner Text Truncation on Mobile (white-space: nowrap)
- **Crews**: Autodocs (any crew with banner/alert components used on mobile)
- **Code Area**: `web/client/features/content/AutoDocPreviewModal/Banner/Banner.module.scss`
- **Category**: mobile_ui
- **Symptom Keywords**: truncated, mobile, truncating, preview message, banner, text cut off, ellipsis, mobile device, narrow screen, Samsung Galaxy, iOS
- **Root Cause**: The `.description` class inside both `.banner` and `.banner-error-ui` blocks in `Banner.module.scss` has `white-space: nowrap; text-overflow: ellipsis`. This forces long messages onto a single line and truncates them with `...` when the container is narrower than the text. On mobile screens (< ~600px wide), long informational messages like "Preview may be incomplete due to unfilled required form fields or other form field errors" are severely truncated.
- **Fix Pattern**: Remove `white-space: nowrap` and `text-overflow: ellipsis` from the `.description` rule in BOTH style blocks (`.banner` and `.banner-error-ui`). Retain `overflow: hidden`. The text will then wrap naturally on narrow screens. No layout changes are needed since the banner container has no fixed height.
- **Example Tickets**: HCL-9313 (Autodocs, FIXED — preview incomplete banner truncated on Samsung Galaxy S24)
- **Key Files**: `web/client/features/content/AutoDocPreviewModal/Banner/Banner.module.scss`

---

## P026: Ruby Expression Validation Skips nil-Values Identifiers
- **Crews**: Autodocs (backend expression evaluation)
- **Code Area**: `web/common/autodocs/expression.rb`
- **Category**: backend_validation
- **Symptom Keywords**: condition lost, conditional empty, condition disappears, expression condition missing, identifier condition, toggle to input, identifier type change, annotation condition missing
- **Root Cause**: `InvokeExpression#validate_value` in `expression.rb` had `return if values.nil?`, which silently exited without pushing any error when an identifier's values domain was nil (e.g., Input blocks: `kind='string', values=nil`). The frontend's condition dropdown already filters such identifiers out (`values !== null && kind !== 'any'` in `AnnotationCondition.js`), but since no backend error was emitted, the frontend had no way to show the condition in a disabled/error state — it simply disappeared silently.
- **Fix Pattern**: Replace `return if values.nil?` with a block that pushes `ExpressionError.unknown_identifier(self.arguments[0])` when `values` is nil. This causes the frontend's existing `ConditionErrorConfig` handler (for `expression_unknown_identifier`) to render the identifier as a disabled option with "Identifier does not exist" rather than silently losing the condition.
  ```ruby
  if values.nil?
    errors.push(ExpressionError.unknown_identifier(self.arguments[0]))
    return
  end
  ```
- **Example Tickets**: HS-88284 (Autodocs, FIXED — conditional binding lost when Toggle identifier moved to Input block)
- **Key Files**: `web/common/autodocs/expression.rb` (`InvokeExpression#validate_value`), `web/client/features/autodocs/pages/AutoDocAnnotations/components/AnnotationCondition/AnnotationCondition.js`

---

## P028: Custom role="button" Element Missing Keyboard Support
- **Crews**: All (any crew using `<div role="button">` or `<span role="button">`)
- **Code Area**: Any component using custom interactive elements instead of native `<button>`
- **Category**: accessibility
- **Symptom Keywords**: not keyboard accessible, can't activate with keyboard, button not reachable, tab skips button, duplicate button keyboard, delete button keyboard, expand button keyboard, keyboard navigation missing, jsx-a11y disabled, interactive-supports-focus suppressed, click-events-have-key-events suppressed
- **Root Cause**: A `<div role="button">` or `<span role="button">` element has an `onClick` handler but is missing two required attributes: (1) `tabIndex={0}` — without this the element is skipped by Tab navigation entirely; (2) an `onKeyDown` handler for Enter and Space — without this pressing Enter or Space does nothing. Often the gap is hidden because `eslint-disable` comments suppress the `jsx-a11y/interactive-supports-focus` and `jsx-a11y/click-events-have-key-events` rules that would otherwise flag it. The ESLint suppression itself is a signal to look for this pattern.
- **ARIA Rule**: Per APG Button Pattern — `role="button"` must respond to both **Enter** (activates) and **Space** (activates, must call `e.preventDefault()` to prevent page scroll). Native `<button>` handles both automatically; custom elements do not.
- **Fix Pattern**:
  1. Remove any `/* eslint-disable jsx-a11y/interactive-supports-focus */` and `/* eslint-disable jsx-a11y/click-events-have-key-events */` comments — fix the root cause instead.
  2. Add `tabIndex={0}` to the element.
  3. Add `onKeyDown` that checks `e.key === 'Enter' || e.key === ' '`, calls `e.preventDefault()`, and fires the same handler as `onClick`.
  4. If the same handler is used in multiple elements, extract it into a named `handleXxxKeyDown` function rather than repeating the inline block.
  ```tsx
  <div
    role="button"
    tabIndex={0}
    onClick={handleAction}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleAction();
      }
    }}
    aria-label="descriptive label"
  >
  ```
- **Example Tickets**: HCL-3083 (Autodocs, FIXED — Duplicate/Delete/Expand block controls not keyboard accessible; two jsx-a11y rules suppressed)
- **Key Files**: `web/client/pagedesigner/components/Column/BlockActions/BlockControls/BlockControls.tsx`

---

## P029: role="switch" Missing Enter Key Handler
- **Crews**: All (any crew using `ToggleSwitch` or custom toggle components)
- **Code Area**: `web/packages/legacy-components/src/Inputs/ToggleSwitch/ToggleSwitch.js`, any component with `role="switch"`
- **Category**: accessibility
- **Symptom Keywords**: toggle enter key, toggle not activatable with enter, switch not responding to enter, enter key does nothing on toggle, toggle keyboard, generate items toggle keyboard, role switch enter, checkbox role switch
- **Root Cause**: `<input type="checkbox">` natively responds only to **Space** (browser default behavior toggles checked state). When a component adds `role="switch"` to override the checkbox semantics for screen readers, it must also explicitly handle the **Enter** key — the ARIA switch pattern requires both. Without an `onKeyDown` handler, pressing Enter on the toggle does nothing, violating WCAG 2.1 SC 2.1.1.
- **ARIA Rule**: Per APG Switch Pattern — `role="switch"` must respond to **Space** (toggles) and **Enter** (also toggles, consistent with `role="button"` conventions). Native checkbox only provides Space; Enter must be added manually.
- **Fix Pattern**: Add a `handleKeyDown` function on the `<input>` element that:
  1. Checks `e.key === 'Enter'` and that the control is not disabled.
  2. Calls `e.preventDefault()` (prevents form submission).
  3. Synthesizes an `onChange` event: `onChange({ target: { checked: !checked, name, value } })` — identical to what Space produces.
  4. Forwards all other keys to any caller-provided `onKeyDown` prop via optional chaining (`callerOnKeyDown?.(e)`).
  ```js
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !otherProps.disabled) {
      e.preventDefault();
      onChange({ target: { checked: !checked, name, value } });
    }
    callerOnKeyDown?.(e);
  };
  // On the <input>:
  // onKeyDown={handleKeyDown}
  ```
- **Example Tickets**: HCL-10090 (Autodocs/legacy-components, FIXED — ToggleSwitch in Generate Items modal could not be activated with Enter)
- **Key Files**: `web/packages/legacy-components/src/Inputs/ToggleSwitch/ToggleSwitch.js`

---

## P030: Interactive Dialog Controls Hidden from Keyboard (tabIndex=-1 / aria-hidden)
- **Crews**: All (any crew using Polar UI `Dialog` or custom modal components)
- **Code Area**: `web/packages/polar-ui/src/Dialog/Dialog.tsx`, any modal/dialog close button
- **Category**: accessibility
- **Symptom Keywords**: dialog close button not reachable, x button not keyboard accessible, close button tab skip, can't close modal with keyboard, focus escapes modal, focus leaves modal, aria-hidden interactive, tabIndex -1 button, close icon not focusable, esc not working, modal close keyboard
- **Root Cause**: An interactive control inside a dialog (typically the close/X button) has been given `tabIndex={-1}` and/or `aria-hidden="true"`. These two attributes have compounding effects:
  - `tabIndex={-1}`: Removes the element from the natural tab order — keyboard users cannot reach it by pressing Tab.
  - `aria-hidden="true"`: Hides the element from all assistive technology — screen reader users cannot discover or activate it.
  The intent is often to manage initial focus on dialog open (a valid goal), but hiding the button is the wrong approach. Per the APG Dialog Pattern, all interactive controls within a modal must remain in the tab sequence.
- **ARIA Rule**: Per APG Dialog (Modal) Pattern and WCAG 2.1 SC 2.1.1 — every interactive control in a dialog must be keyboard reachable. The correct approach for focus-on-open management is to focus the first interactive element or the dialog container itself, not to suppress the close button.
- **Fix Pattern**: Remove `tabIndex={-1}` and `aria-hidden="true"` (or `aria-hidden: 'true'`) from the close button's props. If the component lives in a shared package (e.g., Polar UI), regenerate the API report after the change:
  ```bash
  # Inside the package directory (e.g., web/packages/polar-ui/)
  CI= node ./build/api-extractor.mjs
  # This updates api-report/polar-ui.api.md — include it in the commit
  ```
  ```diff
  - closeButtonProps={{
  -   tabIndex: -1,
  -   'aria-hidden': 'true',
  -   onClick: onCancel,
  - }}
  + closeButtonProps={{
  +   onClick: onCancel,
  + }}
  ```
- **Example Tickets**: HCL-10062 (Polar UI, FIXED — Dialog X icon not keyboard accessible); HCL-10414 (FIXED — covered by same root cause, focus escaping New Smart Content modal)
- **Key Files**: `web/packages/polar-ui/src/Dialog/Dialog.tsx`, `web/packages/polar-ui/api-report/polar-ui.api.md`
- **Side Effect Warning**: Changes to Polar UI components require regenerating `api-report/polar-ui.api.md`. The build will fail with "API signature changed" if the report is stale. Always run `CI= node ./build/api-extractor.mjs` from the `polar-ui` package dir and include the updated `.api.md` file in the commit.

---

## P027: Blocked on Decision — Clear Gap, No Chosen Path
- **Crews**: All
- **Code Area**: N/A (triage/process pattern)
- **Category**: triage
- **Symptom Keywords**: blocked on decision, design decision, product decision, ambiguous expected, two valid options, no precedent, unclear requirement, needs product input, architecture decision
- **Root Cause**: The gap between actual and expected behavior is clearly confirmed in the code, but fixing it requires a choice between two or more equally valid implementations — a choice that belongs to a product owner, designer, or tech lead, not to the agent. Generating a fix without this decision would bake in an assumption that could be wrong or contradict a future design.
- **Fix Pattern**: Post the `BLOCKED_ON_DECISION` Jira comment (see `bug-fix-workflow.mdc` Phase 1.5). The comment must: (1) confirm the bug is real with code evidence, (2) state the specific decision question precisely, (3) name the blocking party (person or role — never "the team"), (4) list the options with their consequences. Do NOT make the decision and implement it. Do NOT confuse this with AMBIGUOUS (which needs the reporter to fill in missing info).
- **Distinguishing from AMBIGUOUS**: AMBIGUOUS = reporter didn't describe what they expected. BLOCKED_ON_DECISION = expected IS clear, but two implementations are equally valid without a product call.
- **Example Triggers**: "Should conditional bindings be silently cleared or show an error when identifier type changes?", "Should the cancel button go back to the item page or the spot page — both are valid for different entry points?", "Is this a UI validation error or should it be a backend rejection?"
- **Key Files**: N/A

---

## P032: Remix Item — Source State Change Architecture (NOT_A_BUG Reference)
- **Crews**: Remix (Autodocs team)
- **Code Area**: `web/client/remixer/`, item model (backend)
- **Category**: architecture_knowledge
- **Symptom Keywords**: remix update available, remix source unreadable, remix source unsupported, update flag missing remix, remix not showing update, remix source unavailable, update available not displaying remix, remix source changed
- **Core Architectural Facts** (ALWAYS check before investigating Remix + update flag tickets):
  1. **Remix slides are snapshots, not live pointers.** When a Remix is created, its selected slides are stored as an independent copy. The source item going Unreadable/Unsupported does NOT corrupt or lose the remix slides. The remix remains fully functional and viewable.
  2. **"Update Available" = source has a newer valid version.** The backend only sets `update_available = true` when the source content hash/version changes AND the source is in a readable/processable state. This guard is intentional — clicking "Update Remix" on an Unreadable source would open a broken/empty slide picker with nothing to select from.
  3. **Unreadable/Unsupported source → no "Update Available" flag.** This is working as designed. The flag does not appear because there is no valid new content for the author to incorporate. This is NOT a bug.
  4. **Version restore impact on Remix**: When the source item is restored to an older version, the remix sees a content hash change. If the restored version is valid → "Update Available" appears. If the restored version is Unreadable → no flag (by design).

- **Decision Made (Apr 2026):** When the source becomes Unreadable/Unsupported, showing NO flag is acceptable. Building a dedicated "Source Unavailable" warning banner (the alternative) was evaluated and deprioritized due to backend+frontend cost vs. limited user benefit.

- **Future consideration**: If the product direction changes and a "Source Unavailable" warning IS desired, the implementation would be:
  - Backend: add `source_unavailable` flag to remix item API response (set when `source.content_status in ['unreadable', 'unsupported']`)
  - Frontend: render a distinct warning banner in `RemixHeaderView.js` (separate from the existing "Update Available" banner)
  - Keep `update_available = false` when source is unavailable to prevent an empty slide picker

- **Example Tickets**: HCL-9045 (Remix update flag not showing after source → Unreadable — closed as Working as Expected, Apr 2026)
- **Key Files**: `web/client/remixer/RemixHeaderView.js`, item model (backend, `update_available` field)

---

## P033: Backend nil-unsafe `.empty?` on form input (ValidationError / NoMethodError)
- **Crews**: Autodocs (backend Ruby)
- **Code Area**: `web/common/autodocs/forms/form_input.rb`
- **Category**: backend_validation
- **Symptom Keywords**: Invalid form input value for text, NoMethodError empty, nil form input, NR error validation, form input nil, form_input.empty?
- **Root Cause**: `form_input.empty?` raises `NoMethodError` when `form_input` is nil (non-String). Required field check must use `form_input.to_s.strip.empty?` which is nil-safe.
- **Fix Pattern**: Replace `.empty?` with `.to_s.strip.empty?` wherever form input required checks exist.
  ```ruby
  # BEFORE (raises NoMethodError on nil):
  raise ValidationError.new("...") if is_required == true && form_input.empty?
  # AFTER (nil-safe, also catches whitespace-only):
  raise ValidationError.new("...") if is_required == true && form_input.to_s.strip.empty?
  ```
- **Example Tickets**: HS-157654 (NR Error: "Invalid form input value for: text" — FIXED, fix/hs-157654)
- **Key Files**: `web/common/autodocs/forms/form_input.rb`
- **Test Pattern**: `expect { FormInput.get_validated_form_value(nil, band, errors) }.to raise_error(ValidationError)` vs NOT raising NoMethodError

---

## P034: Formik validateOnBlur causing unexpected validation on close button
- **Crews**: Autodocs (frontend)
- **Code Area**: `web/client/features/content/CreateAutoDocModal/CreateAutoDocModal.js`
- **Category**: form_block_state
- **Symptom Keywords**: Title is required on close, validation on cancel, close button triggers validation, validateOnBlur error, modal close shows error
- **Root Cause**: `validateOnBlur: true` in Formik options causes Yup schema to validate ALL fields when ANY element (including the modal close button) loses focus. If the user never touched the title field but clicks Close, Yup runs and shows "Title is required".
- **Fix Pattern**: Remove `validateOnBlur: true` from `formikOptions`. Yup still validates on submit. Blur-driven validation should only be added deliberately per-field.
  ```js
  // BEFORE:
  const formikOptions = { validationSchema, validateOnBlur: true, ... };
  // AFTER:
  const formikOptions = { validationSchema, ... };
  ```
- **Example Tickets**: HCL-8738 (Title is required shown on close button click — FIXED, fix/batch-hcl-8801-hcl-8738)
- **Key Files**: `web/client/features/content/CreateAutoDocModal/CreateAutoDocModal.js`

---

## P035: Backend validation — imperative raise vs. Dry contract selection
- **Crews**: All (backend Ruby)
- **Code Area**: `web/common/`, `web/api/`, `web/app/`
- **Category**: backend_validation
- **Symptom Keywords**: when to raise ValidationError, when to use Dry contract, validation architecture backend
- **Root Cause (pattern knowledge)**: Two backend validation approaches exist and must not be mixed:
  1. **`raise ValidationError.new(...)`** — for single-point hard failures (parse errors, required field, type mismatch)
  2. **`Dry::Validation::Contract`** — for structured multi-field validation with cross-field rules (dates, conditional requirements)
- **Fix Pattern**:
  - Use `raise` for: parse failures, single required checks, auth guards
  - Use Dry contract for: forms with 3+ fields, conditional rules (field A required when field B = value), complex schemas
  - ALWAYS use `Hspt::Intl.t("hash", "Default")` for user-facing messages — never hardcode English
  - API layer: `rescue ValidationError => e; halt 400, json(e.errors)` — note `.errors` not `.as_json`
- **Key Files**: `web/common/models/exceptions.rb`, `web/common/contracts/base.rb`, `web/config/dry_rb_errors.rb`

---

## P036: Frontend — three validation systems must not be mixed
- **Crews**: Autodocs (frontend)
- **Code Area**: `web/client/features/autodocs/`
- **Category**: form_block_state
- **Symptom Keywords**: useValidation vs Formik, validation not showing, designer validation, form validation wrong hook, block error not displaying
- **Root Cause (pattern knowledge)**: Three completely separate validation systems exist and are NOT interchangeable:
  1. **Formik + Yup** — modal forms, wizards (uses `useFormikContext`, `meta.error`)
  2. **Valibot `safeParseWithDefaultsAndLog`** — settings loading from DB (never throws)
  3. **`getPropertyErrors()` → Redux → `useValidation`** — AutoDocs designer block properties
- **Fix Pattern**: Identify which system a bug is in BEFORE investigating:
  - If error doesn't show in designer → check `getPropertyErrors()` and `FORM_ERRORS_SUMMARY_CONFIG`
  - If modal submit doesn't block → check `validationSchema` or `validate` function in Formik
  - If block loads with wrong default → check Valibot schema and `safeParseWithDefaults`
- **Key Files**: `web/client/features/autodocs/formBlocks/FormBlockProperties.ts`, `hooks.ts`, `settingsParser.ts`

---

## P037: AutoDocs block error path mapping (`FORM_*_PATHS` and `ERROR_SUMMARY_CONFIG`)
- **Crews**: Autodocs (frontend)
- **Code Area**: `web/client/features/autodocs/formBlocks/*/index.ts`
- **Category**: form_block_state
- **Symptom Keywords**: error not showing in right section, error badge in wrong tab, validation error missing, error section Configuration vs Properties vs Visibility
- **Root Cause**: Each form block defines `FORM_ERRORS_SUMMARY_CONFIG` mapping error paths to UI sections. If a new error path is not added to this config, the error exists in Redux but the `ErrorSummary` badge doesn't appear.
- **Fix Pattern**: When adding a new validation in `getPropertyErrors()`:
  1. Add the path to `FORM_*_PATHS` constants in `index.ts`
  2. Add the path to the appropriate section in `FORM_*_ERROR_SUMMARY_CONFIG`
  3. Confirm the `useValidation` hook picks it up via `selectFormBlockPropertyErrors`
  ```ts
  // index.ts for FormInput
  export const FORM_INPUT_PATHS = {
    MY_NEW_PATH: 'form.input.myField',  // ADD HERE
  };
  export const FORM_INPUT_ERROR_SUMMARY_CONFIG = {
    Properties: [FORM_INPUT_PATHS.MY_NEW_PATH],  // ADD TO CORRECT SECTION
  };
  ```
- **Key Files**: `web/client/features/autodocs/formBlocks/*/index.ts`, `hooks.ts`

---

## P038: Valibot settings schema — always add defaults for optional fields
- **Crews**: Autodocs (frontend)
- **Code Area**: `web/client/features/autodocs/formBlocks/*/types.ts`
- **Category**: form_block_state
- **Symptom Keywords**: block settings crash on load, undefined field in block, old autodoc data crashes, settings parsing error, Failed to parse block settings
- **Root Cause**: If a new field is added to a block's Valibot schema without a default value, old saved AutoDocs that don't have this field will log an error and may render the block incorrectly.
- **Fix Pattern**: Always use `optional(type, defaultValue)` for new fields:
  ```ts
  // WRONG — old data doesn't have this field, fieldIssues logged
  const schema = object({ myNewField: string() });
  
  // CORRECT — old data gets the default, no error
  const schema = object({ myNewField: optional(string(), 'default_value') });
  ```
- **Key Files**: `web/client/features/autodocs/formBlocks/*/types.ts`, `settingsParser.ts`
- **Test**: `safeParseWithDefaultsAndLog(schema, oldDataWithoutField, 'blockId')` should not log errors

---

## P039: Test — stub `useValidation` hides error display bugs
- **Crews**: Autodocs (testing)
- **Code Area**: `web/client/features/autodocs/formBlocks/FormSlides/**/__tests__/`
- **Category**: triage
- **Symptom Keywords**: test passes but error not shown, useValidation mocked, slide block test, validation error not visible, FormSlides test
- **Root Cause**: `PagesFromDocuments.test.tsx`, `SlidesFromPresentations.test.tsx`, and `SlidesFromTemplateAnnotations.test.tsx` stub `useValidation` to `{ errors: {} }`. This means ANY bug in how these components render validation errors will NOT be caught by tests.
- **Distinguishing**: If a FormSlides error display bug is filed, check whether the test file stubs `useValidation`. If yes, the test suite has a blind spot — the fix needs to be verified manually or a new test added WITHOUT the stub.
- **Fix Pattern for test gaps**: Remove the stub and use `createPageDesignerStore` to inject real Redux state with pre-set errors:
  ```tsx
  // Instead of mocking, use the real hook with preset errors
  const store = createPageDesignerStore({
    preloadedState: { formBlockErrors: { 'block-1': { errors: { [PATH]: 'error msg' } } } }
  });
  renderWithPageDesign(<Component />, store);
  expect(screen.getByTestId('error-summary-Style')).toBeInTheDocument();
  ```
- **Key Files**: `PagesFromDocuments.test.tsx`, `SlidesFromPresentations.test.tsx`

---

## P040: Magma is external — never look for Magma validation in Nutella source
- **Crews**: All
- **Code Area**: `web/common/lib/magma_request_handler.rb`, `web/common/lib/analytics_request_handler.rb`
- **Category**: architecture_knowledge
- **Symptom Keywords**: Magma error, analytics GraphQL error, Magma validation, pipeline job failed, Magma schema, analytics report broken
- **Core Fact**: Magma is an EXTERNAL service. There is no `class Magma` or `module Magma` in Nutella. Analytics config, content processing, search, and pipeline jobs live in Magma.
- **When to investigate Magma issues**:
  - `MagmaRequestHandler` call failing → check network config, auth headers, Magma API endpoint
  - Analytics report broken → check blueprint `schemaVersion` / `minDatasetVersion` vs Magma schema version (in comments like "requires magma schema 2.28")
  - Pipeline job failed → check `item.pipeline_status` + `item.pipeline_error` in Mongo
  - Magma integration tests fail → requires `MAGMA_TEST_SERVICES_AVAILABLE=true` and running Magma instance
- **Fix Pattern**: Nutella bugs near Magma are about HOW Nutella calls Magma or interprets responses — not Magma internals. Fix the `MagmaRequestHandler` call, the response parser, or the blueprint version.
- **Key Files**: `web/common/lib/magma_request_handler.rb`, `web/common/lib/analytics_request_handler.rb`, `web/common/test/test_mode.rb`
- **Example**: `MAGMA_TEST_SERVICES_AVAILABLE` env var must be set to run magma-integration specs.

---

## P041: Training due-date schema repeated across LP / Course / Enrollment — always include range caps
- **Crews**: Training, All (frontend Yup)
- **Code Area**: `web/client/features/training/`, `trainingShared/modals/AssignDueDate/`
- **Category**: form_block_state
- **Symptom Keywords**: due date validation missing, days error missing, weeks error, dynamic mode validation, training enrollment validation, scheduled date required, timezone required
- **Root Cause**: The due-date Yup schema appears in 5+ files. Any copy that omits the range caps (max 99 weeks, 365 days) will allow invalid values through.
- **Fix Pattern**: Always include ALL four branches: mode required + scheduledAt when scheduled + timeZone when scheduled/dynamic + unit/value range when dynamic. Reference `AssignDueDate.test.tsx` as the canonical test.
  ```ts
  value: Yup.number().when('mode', {
    is: 'dynamic',
    then: Yup.number().test('range-value', strings.rangeDaysError, (val, ctx) => {
      const unit = ctx.parent.unit;
      if (unit === 'weeks') return val >= 1 && val <= 99;
      if (unit === 'days')  return val >= 1 && val <= 365;
      return true;
    })
  })
  ```
- **Key Files**: `FormSection.helpers.js`, `Settings.helpers.js`, `AssignDueDate.tsx`, `EnrollLearnersStepperModal.helpers.ts`, all files with `dueDateValidationSchema`

---

## P042: "Empty Yup" pattern — Yup.object() with no fields, child components own validity
- **Crews**: Training, Engagement, All (frontend)
- **Code Area**: `web/client/features/training/trainingShared/modals/`
- **Category**: form_block_state
- **Symptom Keywords**: submit button not disabled, enrollment validation broken, modal submit despite invalid, form validation missing, Yup.object() empty
- **Root Cause**: Many enrollment/people-picker modals use `validationSchema: () => Yup.object()` (no field rules). Validity is derived from child components via `onFormReady({ isValid })` callbacks, `ErrorBannerWithPopover`, or async API errors. The Formik schema itself validates nothing.
- **Fix Pattern**: When investigating why a form submits despite invalid state, check:
  1. Is the `validationSchema` actually empty? (`Yup.object()` with no `.shape()`)
  2. Is there a manual `isSubmitDisabled` variable combining child validity + async errors?
  3. Is `setDisabled` called from a validation callback?
- **Do NOT** add fields to the empty schema without checking if the child component already handles that validation.
- **Key Files**: `EnrollLearnersModal.js`, `AddLearningPathManagersModal.js`, `AssignReviewersModal.js`, `SkillSelectionModal.tsx`

---

## P043: Upload validation — three-layer check with inconsistent limits
- **Crews**: All (frontend + backend)
- **Code Area**: `web/client/modals/`, `web/client/helpers/chunkedUpload/`, `web/api/controllers/items.rb`
- **Category**: ui_completeness
- **Symptom Keywords**: file too large, upload fails silently, 0 byte upload, wrong file type, upload limit wrong, 20GB vs 50MB discrepancy
- **Root Cause**: Upload validation runs at three layers with DIFFERENT limits:
  1. Client (standard): `Limits.upload.file.maxSize` = **20 GB**
  2. Client (DocumentUploadModal): hardcoded **50 MB** (not using Limits constant)
  3. Client (chunkedUpload): rejects **0-byte** files with `throw new Error`
  4. Server: `WebalyticsUploadValidator` checks HMAC, save_as enum, indexed file params (up to file100)
- **Fix Pattern**: When fixing upload validation bugs:
  - Standard uploads → use `Limits.upload.file.maxSize`
  - Document uploads → `DocumentUploadModal` has its own 50MB limit (intentional design choice)
  - Closed captions → `.srt`/`.vtt` only (enforced in `CustomClosedCaptions.tsx`)
  - Empty file check → `chunkedUploadService.ts` throws before upload starts
- **Key Files**: `web/client/modals/UploadItemsView.js`, `DocumentUploadModal.js`, `chunkedUploadService.ts`, `web/packages/core/src/helpers/limits.ts`

---

## P044: Bulk share validation — warnings vs errors, user limits per operation type
- **Crews**: All (backend Ruby)
- **Code Area**: `web/common/models/commands/items/share_helpers.rb`
- **Category**: backend_validation
- **Symptom Keywords**: share limit, too many users, share warning, ValidationError status warnings, bulk share fails
- **Root Cause**: Share validation returns TWO different statuses:
  - `status: "errors"` — hard failure, share blocked
  - `status: "warnings"` — user can continue (e.g. sharing with unconfirmed users)
  User limits:
  - Single item → max **50,000** users (raises error if exceeded)
  - Multiple items → max **1,000** users (raises error if exceeded)
- **Fix Pattern**: Frontend must handle BOTH statuses from `ValidationError.errors`. The `status` field controls whether to show a blocking error or a "proceed with warning" dialog.
  ```ruby
  # Error format:
  { status: "errors"|"warnings", errors: [{ error: "CODE", name: "localized_msg" }] }
  ```
- **Key Files**: `share_helpers.rb`, `EmailPeopleModalV2.tsx`, `EmailPeopleModal.js`

---

## P045: Yup `this.createError` for dynamic contextual messages
- **Crews**: All (frontend)
- **Code Area**: Any Formik + Yup form with cross-field validation
- **Category**: form_block_state
- **Symptom Keywords**: Yup test error message, cross-field error, dynamic error message, this.parent in Yup, createError
- **Root Cause pattern**: When a Yup `.test()` needs to reference other field values or create a dynamic error message, use `this.createError()` inside the test function. The `this.parent` object contains all sibling field values.
- **Fix Pattern**:
  ```ts
  endTime: Yup.string().test('end-after-start', '', function(endTime) {
    const { startTime } = this.parent;  // access sibling fields
    if (startTime && endTime <= startTime) {
      return this.createError({
        message: `End time must be after ${formatTime(startTime)}`
      });
    }
    return true;
  })
  ```
  Note: Arrow functions `=>` do NOT work with `this` context — always use `function()`.
- **Key Files**: `SessionModalFields.helpers.js`, `validateMeetingTimeInput.js`, `AllowedAccessList.helpers.js`

---

## P046: PageDesigner block Valibot — silent coercion means no crash, wrong defaults
- **Crews**: All (frontend PageDesigner)
- **Code Area**: `web/client/pagedesigner/components/blocks/*/types.ts`, `settingsParser.ts`
- **Category**: form_block_state
- **Symptom Keywords**: block shows wrong default, block ignores settings, old block data ignored, block settings not loaded, safeParseWithDefaults silent
- **Root Cause**: Every page designer block uses `safeParseWithDefaultsAndLog` which NEVER throws. Bad fields are silently replaced with schema defaults. The block renders with default values instead of the saved values.
- **Fix Pattern**: When a block shows unexpected defaults:
  1. Check New Relic / console for `"Failed to parse block settings for blockId: ..."` — this confirms a Valibot parse failure
  2. The field was likely added to the schema without an `optional(type, defaultValue)` default for old data
  3. Fix: add `optional(type, savedValueOrDefault)` to the schema for the field
  4. Exception: `BlockRenderError.tsx` shows `MessageBanner "Schema Validation Error"` for render failures (not parse failures)
- **Key Files**: `settingsParser.ts`, `pagedesigner/components/blocks/*/types.ts`, `BlockRenderError.tsx`

---

## P047: Dead anchor link validation in PageDesigner Navigation/Banner/Image
- **Crews**: All (frontend PageDesigner)
- **Code Area**: `web/client/pagedesigner/hooks/useDeadAnchorLinkError.ts`
- **Category**: ui_rendering
- **Symptom Keywords**: broken internal link, anchor link, navigation link broken, invalid block id link, dead link smartpage, #anchor not found
- **Root Cause**: Navigation, Banner, and Image blocks support `#anchorId` internal links that reference other block IDs in the same page. When the referenced block is deleted or its ID changes, the link becomes a dead anchor. `useDeadAnchorLinkError` checks all `href="#..."` values against existing block IDs.
- **Fix Pattern**: Dead anchors produce `hasErrors: true` in the block's section summary. The UI shows an error indicator but doesn't prevent saving. Fix by:
  1. Removing the dead link from the affected block's properties
  2. OR recreating the target block with the expected ID
- **Detection**: Look for `useDeadAnchorLinkError` hook usage in Properties components. The errors surface in section-level error badges.
- **Key Files**: `pagedesigner/hooks/useDeadAnchorLinkError.ts`, Navigation/Banner/Image Properties.tsx files

---

## P048: Formik `dirty` guard prevents confirming unchanged pre-filled forms
- **Crews**: All (frontend)
- **Code Area**: Any modal/form using `!formik.dirty` in submit guard
- **Category**: form_block_state
- **Symptom Keywords**: save button disabled, cannot save without changes, edit modal submit disabled, confirm button not working, unchanged form cannot submit
- **Root Cause**: Pattern `disabled={!formik.isValid || !formik.dirty}` — the `dirty` check means a form that opens with pre-filled valid values cannot be submitted without making at least one change.
- **Fix Pattern**: This is intentional in EDIT forms (prevents no-op saves). But for CONFIRMATION dialogs or re-submit flows where re-confirming existing values is valid, `!dirty` should be removed:
  ```tsx
  // Edit form (correct — dirty required):
  disabled={isSubmitting || !isValid || !dirty}
  
  // Confirmation dialog (fix — no dirty check):
  disabled={isSubmitting || !isValid}
  ```
- **When it IS a bug**: If the user makes a change then reverts it (returns to original value), `dirty` becomes `false` again and the save button is incorrectly disabled.
- **Key Files**: Throughout training modals, scenario modals, assessment forms

