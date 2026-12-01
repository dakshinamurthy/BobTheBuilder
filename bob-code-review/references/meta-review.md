# Meta-Review — Reviewing the Review

Part of `bob-code-review`; steps named here without a file are in `../SKILL.md`.

After the initial review is complete, perform a meta-review to catch blind spots in the review itself:

1. **Review the review prompt**: Re-read the prompt that was sent to the review subagent. Ask: "Did the prompt give the reviewer enough context? Were the checklist items specific enough? Could the reviewer have missed something because the prompt was too vague?"
2. **Check for false negatives**: For each checklist item marked as passing, ask: "Is there a scenario where this could still be wrong despite passing the check?" Look specifically for:
   - Security checks that only tested one attack vector (e.g., checked SQL injection but not NoSQL / GraphQL / Solr / template injection)
   - Authorization checks that tested role-based access but not item-level, group-level, or cross-tenant access (IDOR via crafted IDs)
   - Performance checks that only considered average load, not peak or spike scenarios
   - **AI / LLM checks** that only tested direct prompt injection but not **indirect** injection via every untrusted source the model reads (RAG docs, files, tool outputs, webhooks)
   - **Insecure output handling** checks that asserted XSS-safe rendering but not tool-arg schema rejection or SSRF / open-redirect filtering of model-generated URLs
   - **Excessive agency** checks that verified the human-approval gate exists, but not that *every* destructive tool call (delete, share-external, send-email, publish, pay) routes through it
   - **Slopsquatting / hallucinated APIs** — dependency review that confirmed names exist but did not check download counts / namespace plausibility, or did not verify that imported functions / classes / constants actually exist in the pinned library version
3. **Check for false positives**: For each finding raised, ask: "Is this actually a problem, or is the reviewer being overly cautious? Does the codebase convention support the reviewer's suggestion?"
4. **Identify review gaps**: Compare the list of files reviewed against the full set of changes. Ask: "Are there any files or code paths that were NOT reviewed? Are there cross-file interactions that the review missed?"

Add any additional findings from the meta-review to the report with the prefix `[META]` in the finding description.
