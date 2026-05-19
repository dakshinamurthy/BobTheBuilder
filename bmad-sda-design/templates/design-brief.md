# Design Brief — *<Feature Name>*

> **One-screen summary for peer review. Target review time: 15–20 minutes.**
>
> This brief is intentionally short. It states the chosen solution, the few decisions worth reviewer input, and the explicit risks — nothing else.
>
> For deep dives (full data model, every API contract, observability plan, NFRs, golden dataset, source-control table, deployment plan) see [`technical-design.md`](./technical-design.md). For the original problem statement see [`feature-spec.md`](./feature-spec.md).
>
> **If this brief and `technical-design.md` disagree, the long doc wins.** The brief is a derived artifact — the long doc is the canonical engineering specification.

## At a Glance

| Field | Value |
|:------|:------|
| **Feature** | *<name>* |
| **Owner** | *<author>* |
| **Reviewers** | *<comma-separated handles>* |
| **Jira** | *<EPIC / ticket>* |
| **Status** | *Draft / Ready for Review / Approved* |
| **Reviewer focus (one line)** | *e.g., "Is the gateway-level token-bucket the right rate-limit strategy given multi-tenancy?"* |

## Problem (≤ 2 sentences)

*State the user / system problem this design solves. Link to `feature-spec.md` for the full motivation; do not restate the spec here.*

## Solution (≤ 150 words)

*The chosen approach in plain prose. State it confidently — do not relitigate alternatives in this section (alternatives belong under [Key Decisions](#key-decisions) below, and the full discussion lives in `technical-design.md` § Considered Solutions).*

*Cite 2–4 concrete codebase anchors (file paths, classes, or pattern IDs) so reviewers can ground the description without leaving the brief.*

## Architecture (one diagram, ≤ 10 nodes)

```mermaid
graph TD
    A[Caller] --> B[New component]
    B --> C[Existing dep]
```

*Keep this diagram to system-context level. Component-internal diagrams belong in `technical-design.md` § Architecture Overview and § Sequence Diagram.*

## Key Decisions

> List **only** decisions with non-obvious tradeoffs and on which you actively want reviewer input. Boilerplate / consensus choices (e.g., "use the project's existing validation library") do NOT belong here — they belong in `technical-design.md` only.
>
> Cap at **4 entries**. If you have more than 4, the design has too many open questions and should be re-scoped or split.

### Decision 1: *<one-line title>*

- **What we chose:** *one sentence.*
- **Alternative considered:** *one sentence + link to full discussion → [`technical-design.md` § Considered Solutions](./technical-design.md#considered-solutions)*.
- **Why this:** *one or two sentences citing codebase evidence (file paths) or pattern IDs.*
- **Risk if wrong:** *one sentence describing the blast radius of revisiting this later.*

### Decision 2: *<one-line title>*

- **What we chose:** *…*
- **Alternative considered:** *…*
- **Why this:** *…*
- **Risk if wrong:** *…*

*<Repeat for any additional decisions, up to 4 total.>*

## What I Need From Reviewers

> Be explicit. Reviewers should know exactly what feedback would be useful — and equivalently, what would be noise (e.g., "do not bikeshed file naming; the existing style guide has converged on snake_case").
>
> Cap at **5 questions**. If you need more, the brief is hiding complexity.

1. **<Focused question 1>** — e.g., *"Is the gateway-level token-bucket choice correct given the per-tenant isolation requirement? See [Decision 1](#decision-1-rate-limit-strategy)."*
2. **<Focused question 2>**
3. **<Focused question 3>**

## Risks & Open Issues

> Anything that's NOT decided yet, plus anything that's decided but has a meaningful chance of needing to change.

| # | Risk / Open issue | Severity | Owner / Next step |
|---|-------------------|:--------:|-------------------|
| 1 | *e.g., ADR-014 cache backend decision still open* | Medium | *Resolved before Phase 4 (Test Plan); owner: @author* |
| 2 | *e.g., Provider X SLA uncertain; hard timeout 5s as fallback* | Low | *Confirm with platform team this week* |

## Out of Scope (explicit)

> So reviewers don't burn time critiquing the wrong axis.

- *Item 1 (one line)*
- *Item 2*

## Pointers to Deep Dives

| Topic | Where to look |
|-------|---------------|
| **Full data model** | [`technical-design.md` § Implementation > Data Model](./technical-design.md#data-model) |
| **Every API contract** | [`technical-design.md` § Implementation > API Contracts](./technical-design.md#api-contracts) |
| **Sequence diagram(s)** | [`technical-design.md` § Implementation > Sequence Diagram](./technical-design.md#sequence-diagram) |
| **NFRs (Security / Reliability / Performance)** | [`technical-design.md` § Non-Functional Requirements](./technical-design.md#non-functional-requirements) |
| **Observability (New Relic + Amplitude)** | [`technical-design.md` § Observability](./technical-design.md#observability) |
| **Source control plan (branch, repos)** | [`technical-design.md` § Source Control](./technical-design.md#source-control) |
| **Stacks in scope** | [`technical-design.md` § Source Control > Stacks in Scope](./technical-design.md#stacks-in-scope) |
| **Security review** (when Phase 2b has run) | [`security-review.md`](./security-review.md) |
| **Golden dataset** (AI-driven features only) | [`golden-data.md`](./golden-data.md) |
| **Original requirements** | [`feature-spec.md`](./feature-spec.md) |

---

*Generated by `bmad-sda-design` Step 4g. The orchestrator presents this brief first at the Phase 2 approval gate; `technical-design.md` is linked for reviewers who want depth. Edits made to the brief during back-propagation MUST also flow into `technical-design.md` — the long doc remains canonical.*
