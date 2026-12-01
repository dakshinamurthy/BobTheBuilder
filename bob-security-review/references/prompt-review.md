# Reviewing `prompt.md`

Part of `bob-security-review`; steps named here without a file are in `../SKILL.md`. AI features only.

- Treat the system prompt, user prompt template, untrusted-content wrapping, and tool definitions as **Phase 2b's primary AI-surface target**.
- Walk every prompt for: instruction leakage, role confusion, missing untrusted-content delimiters, ambiguous refusal instructions, missing output-format constraints, secrets in prompt, customer data in prompt.
- For tool definitions, verify least-privilege scopes, server-side schema validation requirements, and human-approval requirements for destructive tools.
- Findings here MUST surface in Step 5 (LLM01a–LLM10) **and** in Step 7 hand-off notes as concrete edits to `prompt.md`.
