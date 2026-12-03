# Retro after every iteration

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

An **iteration** ends when a feature (or a spike) is merged, kept or thrown away. Before the next one starts, write `{artifact_dir}/{feature-slug}/retro.md`. It takes a few minutes and keeps the next iteration from repeating this one's mistakes.

```markdown
# Retro: <feature>, <date>

## Could have been better
- <one line each, most costly first; the dashboard shows the first three>

## Worked
- <one line each>

## Change for next time
- <a concrete change to BoB, the project's checks, or how we work; name the file it touches>

## Numbers
- prototype rounds: <n> · tasks: <done>/<planned> · reworked or removed: <what>
- tokens: <total> over <n> model calls, avg context <n> (from `scripts/bob-dashboard.py`)
```

Write "Could have been better" first and from evidence: reworked or removed work, rounds that changed direction, test churn, and the token numbers. Ask the user for one line of their own before saving. A "Change for next time" that BoB can make itself is offered as its own small change, never folded into the next feature.
