# Work Type Classification

Part of `bob-groom`; steps named here without a file are in `../SKILL.md`.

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
- **Do not move on to the interview (Step 2) until you have a file path, a directory, or a concrete description you can search against.** If the codebase location is still unclear after one follow-up, ask once more and then state: "I'll flag this as an open question and we can resolve it before impact analysis."

**Pipeline calibration by work type:**

| Work Type | Interview depth (Step 2) | Business justification | Adversarial checks | Impact analysis (Step 4) |
|---|---|---|---|---|
| New Feature | Full (all rounds) | Full challenge | Full challenge | Additive surfaces only |
| Enhancement | Full, grounded in what changes vs. today | Full challenge | Full challenge | **Primary focus** — document every behavioral delta |
| Bug Fix | Abbreviated — reproduction steps, root cause hypothesis, affected scope, regression risk | Lightweight — "why fix now" sufficient | Lightweight | Focused on blast radius and regression |
| Tech Debt | Abbreviated — scope, external-behavior contract, regression risk | Lightweight — unmaintainability is sufficient justification | Lightweight | Focused on regression risk |
| Engineering Refactoring | Abbreviated — scope, what stays the same externally, regression risk | Lightweight | Lightweight | **Primary focus** — no behavior change is the goal; any delta is a bug |

Record the selected work type in the spec front-matter table `Work Type` field.
