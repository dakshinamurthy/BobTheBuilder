# Events and the Digest

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

The loops in `loops.md` start from **events**. The orchestrator reads them from one append-only log per feature and tells the user what happened in a **digest**, so the user reads one page instead of answering a stream of questions.

## 1. The event log

`{artifact_dir}/{feature-slug}/events.jsonl`, one JSON object per line, never rewritten except for `status`:

```json
{"type": "ci_red", "ref": "e2e (preview)@a0c5636", "detail": "FAILURE", "pr": 6, "at": "<timestamp>", "status": "open"}
```

| type | Written by |
|------|-----------|
| `ci_red`, `ci_green` | `scripts/bob-events.py collect`, once per check and commit |
| `verify_red` | `bob-verify`, per red gate |
| `finding` | `bob-review`, per Minor or Major finding |
| `fix_commit` | `bob-fix`, per commit |
| `design_change` | `end-of-phase.md` Step B, when a design decision changes after `security` ran |

`status` moves `open` → `handled` (a loop took it, with `loop: <id>`), `escalated` (the arbiter or a broken loop sent it to the user), or `ignored` (a green event, or one the user dismissed).

## 2. The runner

The runner is the orchestrator in a headless run (`autonomy.md` §5), started on a schedule or by CI:

1. Collect: `python3 scripts/bob-events.py collect --feature-dir <dir> --repo <owner/name> --pr <n>`.
2. For each `open` red event, oldest first, start its loop (`loops.md` §1). `collect` records green events as `ignored` already.
3. Write the digest: `python3 scripts/bob-events.py digest --feature-dir <dir>`.

One loop runs at a time per feature, so two loops never edit the same files. A run that finds no open event only writes the digest.

## 3. The digest

`{artifact_dir}/{feature-slug}/digest.md`, rewritten on every run, in this order:

- **Waiting for you:** escalated events, broken loops, and `outside` arbiter verdicts not yet answered.
- **Edge calls the agents made:** every `edge` verdict with its reasons. The user can overturn any of them (`autonomy.md` §3).
- **Resolved by the loops:** closed loops and their hops.
- **Open events:** what the next run will pick up.

Show the digest at the start of the next session with the user, before anything else.
