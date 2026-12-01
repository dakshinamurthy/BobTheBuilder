---
name: bob-groom
description: Grooms a feature from raw input into a structured feature specification with completeness scoring, business justification validation, impact analysis, AI-driven feature detection, and a lightweight security challenge that produces hand-off callouts (non-blocking) for the formal Phase 2b Security Review. Use when grooming a feature, writing a feature spec, evaluating spec completeness, or classifying a feature as AI-driven.
---

# Feature Grooming

Transforms raw feature input into a structured, scored feature specification. Validates business justification, proactively identifies conflicts with existing behavior, policies, and workflows, classifies the feature as AI-driven (or not), and surfaces early security callouts. Groom is intentionally **non-blocking** on security findings — concerns are recorded as hand-off notes and resolved in the formal Phase 2b Security Review.

## Definition of Done

The user decides when this phase is done, not you. Before any work, follow §1 of `templates/definition-of-done.md` in BoB: use the definition of done the orchestrator passed in, or ask the user for one; never draft its items yourself. Before presenting your output, report every item per §3 (met with evidence, not met, or for the user to check). The checklists and self-review in this skill are your own minimum bar; they don't count toward the user's definition of done.

## Document Standard

Write the document per `templates/doc-standard.md` in BoB: TL;DR first, readable in 15–20 minutes by a junior engineer, every decision written down, MVP scope only. It outranks any step below that asks for more length.

## Confirmation Protocol

**This skill runs in step-gated mode regardless of IDE mode (Agent or Plan).** Before executing any consequential action — advancing to the next major step, writing a file, or searching the codebase — the skill MUST:

1. **Announce the plan**: State in one or two sentences exactly what will happen next (e.g., "I'm about to run the Business Justification Validation — I'll challenge 3 claims and ask for supporting evidence.").
2. **Wait for explicit approval**: Show the prompt: `Proceed? [Y = yes / N = stop / C = change direction]`
3. **Do not auto-advance**: Even if the user has been continuously responsive, do not skip the gate. Silence or ellipsis is not approval.

Steps that require an approval gate are marked **[CHECKPOINT]** in their heading. For file writes, always state the target path and a brief summary of what will be written before touching the filesystem.

## Instructions

### Step 0: Load Knowledge Base Context

If `.sdlc/config.yaml` has a `knowledge_base` section, read the KB files mapped to the **groom** phase and apply them per [references/kb-guidance.md](references/kb-guidance.md).

### Step 0.5: Work Type Classification [CHECKPOINT]

**Before assessing the input**, identify the type of work. Do not assume based on the description alone — always ask explicitly.

Present this menu to the user:

> "Before we dive in — which best describes what you're working on?
>
> 1. **New Feature** — net-new capability that doesn't exist today
> 2. **Enhancement** — improving or extending an existing capability
> 3. **Bug Fix** — correcting unintended or broken behavior
> 4. **Tech Debt** — paying down shortcuts or legacy code without changing external behavior
> 5. **Engineering Refactoring** — restructuring code without changing external behavior (rename, extract, reorganize)
>
> (If none of these fit, describe it in your own words and I'll help classify it.)"

**Re-confirm the selection** before proceeding:
> "Got it — you're working on a **[Work Type]**, which means [one sentence paraphrase specific to what they described]. Is that right, or would you describe it differently?"

Wait for an explicit "yes" (or equivalent). Do not proceed until confirmed.

**If work type is Enhancement, Bug Fix, Tech Debt, or Engineering Refactoring — ask for existing code location:**
> "Since we're building on existing code, can you point me to where it lives? A file path, directory, module name, or component description is enough to start."

- If the user is unsure: "No problem — describe what the code does and I'll search for it. What is it called, or what does it do?"
- **Do not proceed to Step 1 until you have a file path, a directory, or a concrete description you can search against.** If the codebase location is still unclear after one follow-up, ask once more and then state: "I'll flag this as an open question and we can resolve it before impact analysis."

**Pipeline calibration by work type:**

| Work Type | Elicitation (Step 2) | Business Justification (2b) | Adversarial Validation (2c) | Impact Analysis (3b) |
|---|---|---|---|---|
| New Feature | Full (all rounds) | Full challenge | Full challenge | Additive surfaces only |
| Enhancement | Full, grounded in what changes vs. today | Full challenge | Full challenge | **Primary focus** — document every behavioral delta |
| Bug Fix | Abbreviated — reproduction steps, root cause hypothesis, affected scope, regression risk | Lightweight — "why fix now" sufficient | Lightweight | Focused on blast radius and regression |
| Tech Debt | Abbreviated — scope, external-behavior contract, regression risk | Lightweight — unmaintainability is sufficient justification | Lightweight | Focused on regression risk |
| Engineering Refactoring | Abbreviated — scope, what stays the same externally, regression risk | Lightweight | Lightweight | **Primary focus** — no behavior change is the goal; any delta is a bug |

Record the selected work type in the spec front-matter table `Work Type` field.

> **[CHECKPOINT]** State the confirmed work type and (if applicable) the existing code location. Ask: `Proceed to assess the input? [Y / N / C]`

---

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

**Round 4 - MVP boundary:**
- "What is the smallest version that solves the problem for the first users? What can wait?"
- "Does the MVP need any new integration (analytics events, dashboards, alerts, a new service or vendor)? Which requirement needs it?"
- Record anything the user doesn't need for the MVP under "Deferred". Don't propose instrumentation or integrations the user didn't ask for.

After gathering answers:

> **[CHECKPOINT]** Summarize what was learned in one short paragraph. Ask: `I have enough context to validate the business justification and run adversarial checks. Proceed to Step 2b? [Y / N / C]`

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

> **[CHECKPOINT]** State the adversarial validation outcome (claims challenged, evidence received or acknowledged). Ask: `Ready to move to Spec Evaluation / Impact Analysis. Proceed? [Y / N / C]`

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
| MVP Boundary | 5% | Is the MVP explicit, with deferred items listed? |
| Non-Functional Requirements | 5% | Are Security, Reliability, and Performance addressed? |

Score each 0-10. Report gaps as a prioritized list. Then fill in any missing sections to produce a complete spec.

### Step 3a: Product Terminology Validation

Check the spec's terminology against the product's own vocabulary per [references/product-terminology.md](references/product-terminology.md) and correct deviations.

### Step 3b: Impact Analysis Against Existing Behavior [CHECKPOINT]

Compare the spec against current behaviour, policies and data, and mark every conflict intentional or unintentional, per [references/impact-analysis.md](references/impact-analysis.md). Unintentional conflicts become blocking open questions. **[CHECKPOINT]** before continuing.

### Step 3c: AI-Driven Feature Detection

Decide whether the feature is AI-driven (`ai_driven: true | false`, with reasoning). If true, fill in the AI Surface Profile and write `prompt.md`, per [references/ai-detection.md](references/ai-detection.md).

### Step 3c.5: Golden Dataset Drafting (only if `ai_driven: true`)

Only when `ai_driven: true`: draft `golden-data.md` and `golden-data.json` (cases by category, stable `GD-NNN` IDs) per [references/golden-dataset.md](references/golden-dataset.md). Ask the user for a reference output for the main happy cases: one good answer, in their words; these anchor the evals later. Never write reference outputs yourself.

### Step 3d: Security Challenge & Callouts (Non-Blocking)

Triage security concerns category by category and record each callout (`SC-NNN`) for Phase 2b, per [references/security-callouts.md](references/security-callouts.md). This is non-blocking: grooming proceeds even with High callouts.

### Step 4: Generate the Feature Spec [CHECKPOINT]

> **[CHECKPOINT]** Before writing any files, present a summary of what will be created:
> - **`<artifact_dir>/<feature-slug>/feature-spec.md`** — the full feature spec (list the major sections and any notable decisions/conflicts captured)
> - **`<artifact_dir>/<feature-slug>/prompt.md`** *(if `ai_driven: true`)* — draft canonical prompts
> - **`<artifact_dir>/<feature-slug>/golden-data.md` + `golden-data.json`** *(if `ai_driven: true`)* — golden dataset skeleton
>
> Ask: `Ready to write the above files. Proceed? [Y / N / C]`

Do not write any file until the user confirms.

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
- **MVP Scope**: what the first release includes and a one-line-each "Deferred (not in MVP)" list. Observability and analytics appear only where the user said the MVP needs them.
- **Non-Functional Requirements**:
  - *Security*: New attack surfaces, input validation needs, authorization changes, data sensitivity
  - *Reliability*: What the user sees when something the feature depends on fails
  - *Performance*: Only limits the MVP's correctness depends on (input sizes, timeouts); load modelling is deferred unless the user requires it
- **Product Terminology**: Confirm all terminology matches the product's own vocabulary (see Step 3a)
- **AI-Driven Feature Profile**: From Step 3c. Include the AI Surface Profile table. If `ai_driven: false`, the section must contain the explicit one-line statement that no AI surface exists.
- **Security Challenge & Callouts**: From Step 3d. Even if there are zero callouts, include the section with the explicit statement "No security callouts surfaced during grooming. Phase 2b Security Review still runs."

**Companion artifacts to write (in addition to `feature-spec.md`):**

- If `ai_driven: true`: write `<artifact_dir>/<feature-slug>/prompt.md` using the structure in Step 3c. This file is the canonical draft prompt and is consumed by Phase 2 (design), Phase 2b (security review), Phase 7 (implement), and Phase 8 (code review).
- If `ai_driven: true`: write `<artifact_dir>/<feature-slug>/golden-data.md` and `<artifact_dir>/<feature-slug>/golden-data.json` using the structure in Step 3c.5. These two files are the canonical reference dataset and are consumed by Phase 2 (design refines schemas), Phase 2b (security review adds adversarial cases), Phase 4 (test plan cites every `GD-NNN`), Phase 7 (implement writes snapshot tests against the JSON sidecar), and Phase 8 (code review verifies coverage).

### Step 5: Spec Quality Gate

This is the skill's own minimum bar, separate from the user's definition of done (see **Definition of Done** above), which you check and report in Step 6. The grooming phase CANNOT be presented for approval until ALL of the following criteria are met. If any criterion is not met, the agent MUST loop back and address it before presenting for approval.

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
- [ ] **MVP Scope is explicit**: in-MVP behaviour and a Deferred list; no integration or instrumentation the user didn't ask for
- [ ] **Security NFR is addressed** (attack surface analysis, auth changes, input validation)
- [ ] **Reliability and performance are addressed at MVP depth** (failure behaviour the user sees; limits correctness depends on)
- [ ] **The spec follows `templates/doc-standard.md`**: TL;DR first, readable in 15–20 minutes, with the MVP user-journey diagram (main path and main error path)
- [ ] **Product terminology is validated** (no synonyms or misused terms)
- [ ] **Adversarial validation was performed** (user was challenged on at least 2 claims with requests for proof)
- [ ] **AI-driven detection was performed** — `ai_driven` flag is set to `true` or `false` with explicit reasoning; if `true`, the AI Surface Profile is filled in and `prompt.md` exists in the artifact directory
- [ ] **Golden dataset drafted (if `ai_driven: true`)** — both `golden-data.md` and `golden-data.json` exist in the artifact directory; every required category (happy, edge, negative, adversarial, regression) has at least one case (or an explicit one-line "category does not apply" justification); every case has a stable `GD-NNN` ID, linked requirements, inputs matching `prompt.md` placeholders, and either a concrete `expected_output_contract` or `"status": "TBD — design phase"`; the two files are byte-equivalent in content
- [ ] **Security challenge was performed** — every traditional category (and every LLM category if `ai_driven: true`) is marked N/A / No Concern / Callout; every Callout has an `SC-NNN` ID, category tag, severity hint, suggested direction, and a "For Phase 2b" flag
- [ ] **Groom does NOT block on security callouts** — even High-severity callouts proceed to design; resolution belongs to Phase 2b

**Self-review questions (the agent must answer YES to all):**
1. "If I were a skeptical tech lead reviewing this spec, would I find any unsupported claims?" — If YES, go back and challenge them.
2. "Is there any requirement that I accepted at face value without asking for evidence?" — If YES, go back and demand proof.
3. "Did I propose at least one alternative the user didn't consider?" — If NO, reconsider and propose one.
4. "Are the NFRs substantive or just boilerplate?" — If boilerplate, make them specific to this feature.

### Step 6: Present for Approval

Present the spec to the user with the **definition of done report** first (every item of the user's DoD: met with evidence, not met, or for the user to check), then:
1. A brief summary of what was produced
2. The overall completeness score
3. The business justification verdict
4. A highlighted list of any behavioral conflicts or policy impacts found (if any)
5. The MVP scope and the Deferred list
6. Any challenges raised during adversarial validation and their resolution status
7. **AI-driven status** — `ai_driven: true | false`. If true, the AI Surface Kind, planned provider/model, and the path to the draft `prompt.md`.
8. **Golden dataset summary** *(if `ai_driven: true`)* — total `GD-NNN` count and breakdown by category (happy / edge / negative / adversarial / regression), the path to `golden-data.md` + `golden-data.json`, any cases left as `"status": "TBD — design phase"`, and the explicit reminder that Phase 2 (Design) and Phase 2b (Security Review) will refine and harden the dataset before TDD consumes it.
9. **Security callouts summary** — total count, breakdown by category (traditional vs. LLM), and the explicit reminder that Phase 2b Security Review owns the formal verdict.
