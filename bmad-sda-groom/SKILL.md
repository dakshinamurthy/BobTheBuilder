---
name: bmad-sda-groom
description: Grooms a feature from raw input into a structured feature specification with completeness scoring, business justification validation, and impact analysis. Use when grooming a feature, writing a feature spec, or evaluating spec completeness.
---

# Feature Grooming

Transforms raw feature input into a structured, scored feature specification. Validates business justification and proactively identifies conflicts with existing behavior, policies, and workflows.

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **groom** phase. Use them throughout this skill as follows:

- **Bug pattern index** (`kb_index.json` / `fix_knowledge_base.md`): During impact analysis (Step 3b), cross-reference the feature's code areas against known bug patterns. If the feature touches a code area with known patterns (e.g., chart rendering, form blocks, accessibility), proactively surface those patterns as risks in the spec. Also use triage patterns (P012, P016, P017, P027, P031) to improve acceptance criteria quality — ensure criteria are specific enough to avoid ambiguous or already-fixed scenarios.
- **Style guide**: During verbiage validation (Step 3a) and acceptance criteria writing, reference the style guide's naming conventions and domain terminology to ensure consistency.
- **Repo structure**: During impact analysis (Step 3b), use the repo tree to identify which directories and files the feature will touch, making impact analysis concrete rather than abstract.
- **Validation limits** (`patterns_validation_complete.md`): When grooming features that involve form fields, uploads, or sharing, reference the KEY CONSTANTS table (title 200 chars, description 2000, upload 20GB vs DocumentUploadModal 50MB, share 50k/1k users, search 512 chars). Write acceptance criteria with exact limit values, not vague "reasonable limits." Also reference the GOTCHAS & TRAPS section to surface known landmines as risks in the spec.
- **Analytics/Magma patterns** (`patterns_magma_analytics.md`): When the feature touches analytics, scorecards, or reporting, reference the Magma service boundary. Acceptance criteria should NOT assume changes to Magma internals — only Nutella's integration points. Flag `schemaVersion` / `minDatasetVersion` coupling if the feature requires new analytics data.

### Step 1: Assess the Input

Determine what the user has provided:

- **One-liner / sparse description**: Go to Step 2 (Interactive Elicitation)
- **Existing product spec / document**: Go to Step 3 (Spec Evaluation)
- **Jira ticket content**: Go to Step 3 (Spec Evaluation)

### Step 2: Interactive Elicitation

When the input is sparse, ask these questions to build up the spec. Ask 2-3 at a time, not all at once:

**Round 1 - Problem & Business Justification:**
- "What problem does this feature solve?"
- "Who are the primary users? What are their roles?"
- "Why is this needed now? What is the business driver (customer request, revenue impact, competitive pressure, tech debt)?"

**Round 2 - Requirements & Scope:**
- "What are the must-have requirements (P0)?"
- "What is explicitly out of scope?"

**Round 3 - Success & Constraints:**
- "How will we measure success? What metric moves if this ships?"
- "Are there technical constraints, dependencies, or deadlines?"
- "Are there known risks?"

**Round 4 - Observability & Instrumentation (Mandatory):**
- "What New Relic events or dashboards should this feature report to? (e.g., custom events, transaction traces, error tracking, alerting thresholds)"
- "What Amplitude events should we track? (e.g., feature_used, feature_engagement, conversion events)"
- If the user cannot answer, do NOT skip. Propose specific events based on the feature's user flows and ask for confirmation. Every user-facing feature MUST have at least one Amplitude event and one New Relic instrumentation point defined before this phase can complete.

After gathering answers, proceed to Step 2b.

### Step 2b: Business Justification Validation

Before proceeding, critically evaluate the business case. Ask follow-up questions if ANY of these are unclear or weak:

**Justification checklist -- challenge each point:**

1. **Problem validity**: Is the problem real and well-scoped, or is it a solution looking for a problem? If the problem statement is vague ("improve the experience"), push back: "Can you describe a specific scenario where a user is blocked or frustrated today?"

2. **Why now**: Is there a clear trigger? If not, ask: "What has changed that makes this urgent? Is there a customer commitment, a competitive gap, or a compliance deadline?"

3. **Who benefits and how many**: Is the impact broad enough to justify the effort? If unclear, ask: "How many users/customers are affected? Is this a top-10 request or a niche ask?"

4. **Alternative solutions**: Has the team considered simpler alternatives? Ask: "Has a workaround, configuration change, or existing feature been considered instead of building something new?"

5. **Success measurability**: Can we prove this worked? If metrics are vague, ask: "What specific number will change? By how much? In what timeframe?"

6. **Challenge the status quo**: Even if the justification seems solid, actively question it. Ask: "Is the current behavior truly wrong, or is this a preference change? What evidence do we have that users are struggling — support tickets, session recordings, NPS feedback, Amplitude funnels?" Demand proof. Do not accept anecdotal claims without data.

7. **Non-functional requirements**: Has the user considered Security, Reliability, and Performance implications? If not, ask: "What is the expected load? What happens if this feature is down — is there a graceful degradation path? Are there new attack surfaces (user input, external integrations, elevated permissions)?"

If the business justification is weak (fewer than 3 of 5 points are solid), flag it explicitly in the spec with a recommendation to strengthen before proceeding to technical design.

### Step 2c: Adversarial Validation

Before proceeding to spec generation, challenge every major claim the user has made. The agent MUST:

1. **Demand evidence**: For each assertion (e.g., "users are frustrated", "this will increase engagement"), ask: "What is your proof? Can you point to a metric, a support ticket volume, a customer quote, or an A/B test result?"
2. **Play devil's advocate**: For each requirement, ask: "What if we did nothing? What breaks? Who complains? What is the cost of inaction?"
3. **Surface hidden assumptions**: Identify assumptions the user has not stated explicitly. For each one, ask: "You seem to be assuming [X]. Is that validated? What happens if it's wrong?"
4. **Question scope creep**: If the user's requirements exceed what the stated problem demands, push back: "Requirement R-00X seems to go beyond the stated problem. Is this truly P0, or is this a nice-to-have being elevated?"

Do NOT proceed to spec generation until the user has addressed the challenges or explicitly acknowledged the risk of proceeding without evidence.

### Step 3: Spec Evaluation

When the user provides an existing spec or substantial input, evaluate it against this scorecard:

| Category | Weight | What to Check |
|----------|--------|---------------|
| Problem & Context | 10% | Is the problem clear? Is the "why now" articulated? |
| Business Justification | 10% | Is there a measurable business driver? Customer evidence? Revenue/retention impact? |
| Users & Personas | 10% | Are target users identified with needs and frequency? |
| Requirements Clarity | 15% | Are requirements prioritized (P0/P1/P2)? Do they have acceptance criteria? |
| Scope Definition | 10% | Are in-scope and out-of-scope explicit? |
| Success Criteria | 10% | Are metrics defined with targets and measurement methods? |
| Technical Specs | 10% | Is there a data model, API contracts, or architecture? |
| Edge Cases & Errors | 10% | Are error states and edge cases documented? |
| Existing Behavior Impact | 10% | Are impacts on current workflows, policies, and data documented? |
| Operational Readiness | 5% | Feature flags, rollout plan, monitoring? |
| Observability | 5% | Are New Relic and Amplitude events defined? |
| Non-Functional Requirements | 5% | Are Security, Reliability, and Performance addressed? |

Score each 0-10. Report gaps as a prioritized list. Then fill in any missing sections to produce a complete spec.

### Step 3a: Highspot Verbiage Validation

Scan the spec for terminology that does not align with Highspot's product language. Highspot has specific terms for its domain model — correct any deviations:

| Incorrect / Generic Term | Correct Highspot Term |
|--------------------------|----------------------|
| folder, directory | spot |
| document, file, asset | item |
| upload, add content | add item / upload item |
| user group, team | group |
| permission level | role (owner, manager, editor, contributor, viewer) |
| category, tag | list, list group |
| template | pitch template, smart page, page design |
| notification | activity feed / email notification |
| search | search / guided selling |
| analytics | analytics / scorecards |
| CMS, content library | spots |

Flag every instance of incorrect terminology and correct it in the generated spec. If the spec references Highspot concepts, verify the usage is consistent with how the product actually works (check the codebase if unsure).

### Step 3b: Impact Analysis Against Existing Behavior

This is critical. Before the spec can be approved, actively investigate whether the proposed feature conflicts with or changes existing behavior.

**Knowledge Base Cross-Reference (if KB is loaded):**
Before starting codebase research, scan the KB bug pattern index for patterns related to the feature's code areas. For each match:
- Note the pattern ID, root cause, and fix — these represent known fragile areas
- Include them in the impact analysis as "Known Fragility" items
- If the feature modifies code near a known pattern, flag the risk of regression
- Use the `by_code_area` and `by_category` indexes in `kb_index.json` to find relevant patterns quickly

Research the codebase to answer:

**Behavioral impact questions:**

1. **Does this change how existing items behave?** Search the codebase for the entities, models, or components this feature touches. If the feature modifies item creation, update, display, or deletion, document exactly what changes and what stays the same.

2. **Does this affect existing spot policies?** If the feature introduces new item properties, new content types, or changes to item metadata:
   - Will existing spot policy rules (internal_description, external_description, author, external_title, feedback_owner, list_membership, expiration) still apply correctly?
   - Does a new spot policy rule need to be added?
   - Could this feature cause items that currently pass policy checks to start failing?

3. **Does this change authorization behavior?** If the feature adds new operations or modifies existing ones:
   - Do the current role permissions (owner, manager, editor, contributor, viewer) still make sense?
   - Does the contributor role need special handling (own-item vs. other's-item)?
   - Are there new operations that need to be added to the authorization matrix?

4. **Does this affect content approval workflows?** If items go through content approval:
   - Does this feature change what gets staged?
   - Does this affect the approval/decline flow?
   - Are there new content kinds that need approval?

5. **Does this break existing API contracts?** If the feature changes request/response shapes:
   - Are existing API consumers affected?
   - Is this backward-compatible?
   - Do existing integrations need updates?

6. **Does this affect mirroring?** If items can be mirrored between spots:
   - Does this feature work correctly in mirroring consumer spots?
   - Do new properties propagate through mirroring?

7. **Does this change feature flag gating?** If existing features are behind flags:
   - Does this feature interact with those flags?
   - Could enabling this feature break behavior for users who have related flags disabled?

**For each conflict or impact found:**
- Document the existing behavior (with file path references)
- Document how the proposed feature changes it
- Flag whether this is intentional (and justified) or unintentional (needs resolution)
- Ask the user to confirm intentional changes: "This feature would change [existing behavior]. Is this intended? If so, what is the migration plan for existing users/data?"

### Step 4: Generate the Feature Spec

Read the template at [templates/feature-spec.md](templates/feature-spec.md).

Write the feature spec to `<artifact_dir>/<feature-slug>/feature-spec.md` following the template structure. Fill in every section with substantive content derived from the input and elicitation.

**Requirements for the output:**
- Every P0 requirement MUST have a Given/When/Then acceptance criterion
- The business justification section MUST have a clear verdict (Strong / Adequate / Weak)
- The impact analysis section MUST list every identified conflict or behavioral change
- The completeness scorecard MUST be filled in with actual scores and assessments
- Open questions should capture any unresolved ambiguities
- If evaluating an existing spec, note which gaps were filled by this process
- Unresolved impacts should be listed as blocking open questions

**Mandatory sections (do NOT omit):**
- **Observability Plan**: A table of New Relic events (custom events, transaction names, error tracking, alert conditions) and Amplitude events (event name, properties, triggers) this feature must instrument. If the user did not provide these, propose them based on the feature's flows.
- **Non-Functional Requirements**:
  - *Security*: New attack surfaces, input validation needs, authorization changes, data sensitivity
  - *Reliability*: Graceful degradation, fallback behavior, retry strategies, SLA impact
  - *Performance*: Expected load, latency budget, query complexity bounds, caching strategy
- **Highspot Verbiage**: Confirm all terminology matches Highspot's product language (see Step 3a)

### Step 5: Definition of Done Gate

The grooming phase CANNOT be marked as complete until ALL of the following criteria are met. If any criterion is not met, the agent MUST loop back and address it before presenting for approval.

**Hard requirements (blocking):**
- [ ] Problem statement is specific and actionable (not vague platitudes)
- [ ] Business justification is explicitly assessed (Strong / Adequate / Weak) with supporting evidence cited
- [ ] If justification is Weak, the user has been challenged and either strengthened it or explicitly accepted the risk
- [ ] At least one persona is defined with role, need, and usage frequency
- [ ] Every P0 requirement has a testable Given/When/Then acceptance criterion
- [ ] Scope boundaries are explicit (both in-scope and out-of-scope)
- [ ] At least one success metric has a numeric target, a measurement method, and a timeframe
- [ ] Impact analysis has been performed — every conflict is marked intentional or unintentional
- [ ] Unintentional conflicts are flagged as blocking open questions
- [ ] Completeness scorecard is filled in with actual scores (no blanks)
- [ ] **New Relic instrumentation is defined** (at least one custom event or alert condition)
- [ ] **Amplitude events are defined** (at least one user-facing event with properties)
- [ ] **Security NFR is addressed** (attack surface analysis, auth changes, input validation)
- [ ] **Reliability NFR is addressed** (degradation path, fallback, SLA impact)
- [ ] **Performance NFR is addressed** (load estimate, latency budget, query bounds)
- [ ] **Highspot verbiage is validated** (no incorrect terminology)
- [ ] **Adversarial validation was performed** (user was challenged on at least 2 claims with requests for proof)

**Self-review questions (the agent must answer YES to all):**
1. "If I were a skeptical tech lead reviewing this spec, would I find any unsupported claims?" — If YES, go back and challenge them.
2. "Is there any requirement that I accepted at face value without asking for evidence?" — If YES, go back and demand proof.
3. "Did I propose at least one alternative the user didn't consider?" — If NO, reconsider and propose one.
4. "Are the NFRs substantive or just boilerplate?" — If boilerplate, make them specific to this feature.

### Step 6: Present for Approval

Present the spec to the user with:
1. A brief summary of what was produced
2. The overall completeness score
3. The business justification verdict
4. A highlighted list of any behavioral conflicts or policy impacts found (if any)
5. The observability plan summary (NR + Amplitude events)
6. Any challenges raised during adversarial validation and their resolution status
