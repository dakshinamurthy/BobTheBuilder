# Access & Content Policy Test Cases

Part of `bob-test-plan`; steps named here without a file are in `../SKILL.md`.

Use this when the feature creates, changes or reads **records** (documents, items, entries) that live in **containers** (workspaces, projects, folders, accounts). Take the actual roles, rules and states from the codebase and the knowledge base; the tables below are the shape to fill in, not the answer. Results go in the template's "Access & Content Policy Test Matrix".

## Authorization by role

For each operation the feature performs (create, update, delete, view, move, share, archive, restore …), one case per role in the project's permission model:

| Role (from the project) | Create / update | View | Notes |
|-------------------------|-----------------|------|-------|
| *Owner / admin* | *Allowed* | *Allowed* | |
| *Editor* | *Allowed* | *Allowed* | |
| *Contributor* | *Own records only?* | *Allowed* | *Cases for own vs. someone else's record* |
| *Viewer* | *Denied (403)* | *Allowed* | |
| *Non-member* | *Denied (403)* | *Denied unless the container is public* | |
| *Platform super-admin* | *Per policy* | *Per policy* | |

When a role's rights depend on a flag or setting, add cases with the setting on and off.

## Content rules

If containers enforce rules on records (required fields, required metadata, expiry, membership of a list or category), give each rule a passing case and a violating case, plus:

- rules that auto-populate a field: the field is filled when the rule is on;
- enforcement modes: what happens to a violating record when enforcement is off (saved, violation recorded) versus on (blocked or held back);
- conflicting settings the product rejects (one case each, with the error the user sees).

## Approval workflow

If the container can require approval before a record goes live: creating or updating produces a pending version; each state transition (pending → in review → approved / declined / discarded) has a case; approval makes it live; decline keeps it pending and notifies the author.

## Record states

Test the feature's operations against every state a record can be in:

| State | Update | Delete | View |
|-------|--------|--------|------|
| *Normal* | *Allowed* | *Allowed* | *Allowed* |
| *Archived* | *Rejected with message* | *Allowed* | *Allowed* |
| *Deleted* | *404* | *404* | *404* |
| *Pending approval* | *Updates the pending copy* | *Allowed* | *Per role* |
| *Processing / incomplete* | *Per stage* | — | *May be partial* |
| *Quarantined or protected* | *Blocked or limited* | *Allowed* | *Blocked or warned* |

## Container states

- Container deleted → the "deleted" response (e.g. 410)
- Container not found → 404
- Container read-only or shared from elsewhere → updates rejected except through the permitted path
- Container public → non-members can view
- Container with restricted audiences → record-level view checks apply
