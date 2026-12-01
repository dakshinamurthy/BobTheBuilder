# Impact Analysis Against Existing Behavior

Part of `bob-groom`; steps named here without a file are in `../SKILL.md`.

> **[CHECKPOINT]** Before searching the codebase, state the plan: list the code areas you intend to investigate and the behavioral questions you will answer (e.g., "I'll look at `app/models/item.rb`, the authorization matrix, and the content-approval flow"). Ask: `Proceed with impact analysis? [Y / N / C]`

This is critical. Before the spec can be approved, actively investigate whether the proposed feature conflicts with or changes existing behavior.

**Knowledge Base Cross-Reference (if KB is loaded):**
Before starting codebase research, scan the KB bug pattern index for patterns related to the feature's code areas. For each match:
- Note the pattern ID, root cause, and fix — these represent known fragile areas
- Include them in the impact analysis as "Known Fragility" items
- If the feature modifies code near a known pattern, flag the risk of regression
- Use the `by_code_area` and `by_category` indexes in `kb_index.json` to find relevant patterns quickly

Research the codebase to answer:

**Behavioral impact questions:**

1. **Does this change how existing records behave?** Search the codebase for the entities, models, or components this feature touches. If the feature modifies how records are created, updated, displayed or deleted, document exactly what changes and what stays the same.

2. **Does this affect existing content rules?** If the feature adds record properties or content types, or changes record metadata:
   - Do the rules containers enforce on records (required fields, metadata, expiry, categories) still apply correctly?
   - Does a new rule need to be added?
   - Could records that pass today start failing?

3. **Does this change authorization behavior?** If the feature adds new operations or modifies existing ones:
   - Do the current roles in the project's permission model still make sense?
   - Does any role need own-record versus other's-record handling?
   - Are there new operations that need to be added to the authorization matrix?

4. **Does this affect approval workflows?** If records go through approval before going live:
   - Does this feature change what is held for approval?
   - Does this affect the approval/decline flow?
   - Are there new content kinds that need approval?

5. **Does this break existing API contracts?** If the feature changes request/response shapes:
   - Are existing API consumers affected?
   - Is this backward-compatible?
   - Do existing integrations need updates?

6. **Does this affect shared or synced copies?** If records are shared, mirrored or synced between containers:
   - Does this feature work on a shared copy?
   - Do new properties propagate to copies?

7. **Does this change feature flag gating?** If existing features are behind flags:
   - Does this feature interact with those flags?
   - Could enabling this feature break behavior for users who have related flags disabled?

**For each conflict or impact found:**
- Document the existing behavior (with file path references)
- Document how the proposed feature changes it
- Flag whether this is intentional (and justified) or unintentional (needs resolution)
- Ask the user to confirm intentional changes: "This feature would change [existing behavior]. Is this intended? If so, what is the migration plan for existing users/data?"
