# Review Phases (2b and 8)

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

These use `models.review` — a separate model from both thinking and generation — to provide an independent review perspective.

**Phase 2b — Security Review (after Technical Design / UI Mock High-Fidelity):**
1. Read `models.review` from config. If not set, ask the user.
2. Gather `feature-spec.md` (including the §11 **Security Challenge & Callouts** from groom), `technical-design.md`, `ui-mock.html` (if present), and `prompt.md` (if `ai_driven: true`).
3. Launch a sandboxed subagent with `bob-security-review` SKILL.md and all context. The subagent runs in **readonly mode** using the review model.
4. The subagent MUST **resolve or explicitly waive every `SC-NNN` groom callout** in its findings table (concern → finding ID → resolution).
5. Present the verdict (Approve / Request Changes / Block), top findings, the resolution status of each groom callout, and the explicit hand-off notes for downstream phases (user flows, test plan, implementation, code review).
6. If **Block** or **Request Changes** with high-severity findings, the user may re-run Phase 2 (design) with the security feedback before proceeding. For AI-driven features, this typically includes refining `prompt.md` (system prompt, untrusted-content wrapping, tool definitions, refusal rules).
7. Once approved, the orchestrator passes `security-review.md` (especially the **Hand-Off Notes** section) and the *hardened* `prompt.md` into every subsequent phase.

**Phase 8 (Review Code):**
1. Read `models.review` from config. If not set, ask the user.
2. Gather all prior artifacts plus the feature's changed source and test files (the feature-branch diff in each non-skipped repo).
3. Launch a sandboxed subagent with `bob-code-review` SKILL.md and all context.
4. The subagent runs in **readonly mode** using the review model. The reviewer MUST consult `security-review.md` and explicitly call out security findings (traditional + AI / LLM) in its report (see `bob-code-review` Step 4 / Step 5).
5. Present the verdict and findings. If "Request Changes" or "Block", the user may re-run Phase 7 for the affected tasks.
