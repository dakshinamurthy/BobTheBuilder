# Interview Question Bank

Part of `bob-groom`; steps named here without a file are in `../SKILL.md`.

Use these to build the interview rounds in Step 2. Pick what the work type calls for (see `work-types.md`); each round asks only questions whose prerequisites are settled, each with a recommended answer.

## Elicitation rounds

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

## Business justification

1. **Problem validity**: Is the problem real and well-scoped, or is it a solution looking for a problem? If the problem statement is vague ("improve the experience"), push back: "Can you describe a specific scenario where a user is blocked or frustrated today?"

2. **Why now**: Is there a clear trigger? If not, ask: "What has changed that makes this urgent? Is there a customer commitment, a competitive gap, or a compliance deadline?"

3. **Who benefits and how many**: Is the impact broad enough to justify the effort? If unclear, ask: "How many users/customers are affected? Is this a top-10 request or a niche ask?"

4. **Alternative solutions**: Has the team considered simpler alternatives? Ask: "Has a workaround, configuration change, or existing feature been considered instead of building something new?"

5. **Success measurability**: Can we prove this worked? If metrics are vague, ask: "What specific number will change? By how much? In what timeframe?"

6. **Challenge the status quo**: Even if the justification seems solid, actively question it. Ask: "Is the current behavior truly wrong, or is this a preference change? What evidence do we have that users are struggling — support tickets, session recordings, NPS feedback, Amplitude funnels?" Demand proof. Do not accept anecdotal claims without data.

7. **Non-functional requirements**: Has the user considered Security, Reliability, and Performance implications? If not, ask: "What is the expected load? What happens if this feature is down — is there a graceful degradation path? Are there new attack surfaces (user input, external integrations, elevated permissions)?"

If fewer than three of the first five points are solid, the justification is **Weak**: say so in the spec with what would strengthen it.

## Adversarial checks

1. **Demand evidence**: For each assertion (e.g., "users are frustrated", "this will increase engagement"), ask: "What is your proof? Can you point to a metric, a support ticket volume, a customer quote, or an A/B test result?"
2. **Play devil's advocate**: For each requirement, ask: "What if we did nothing? What breaks? Who complains? What is the cost of inaction?"
3. **Surface hidden assumptions**: Identify assumptions the user has not stated explicitly. For each one, ask: "You seem to be assuming [X]. Is that validated? What happens if it's wrong?"
4. **Question scope creep**: If the user's requirements exceed what the stated problem demands, push back: "Requirement R-00X seems to go beyond the stated problem. Is this truly P0, or is this a nice-to-have being elevated?"

## Completeness scorecard (for an existing spec)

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

Score each 0–10 and report gaps as a prioritised list.
