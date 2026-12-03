# Project dashboard

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

`scripts/bob-dashboard.py` writes one self-contained HTML page for managers: how each feature's stages are progressing, its latest retro, and where tokens went.

```bash
python3 scripts/bob-dashboard.py --project ~/Commonplace --session-cwd <folder Claude ran in> --out dashboard.html
```

- **Summary** (for leadership): features shipped, thrown away and in progress; median lead time; tokens per shipped feature; escaped defects; days the work waited on people; agent calls the user reversed; retro actions not yet landed.
- **Flow and leaks** (for managers): one row per feature with a bar of its phases (sized by duration when `started_at` and `completed_at` are recorded), lead time, waiting on people, and four leak counts, highlighted past a threshold: rework (prototype versions after the first, plus back-propagations) from 3, DoD waivers from 2, any reversed agent call, any escaped defect. Repeated rework means the idea wasn't settled before building; repeated waivers mean a gate is ceremony; reversals mean autonomy is set too wide.
- **Retros:** each feature's first three findings and its open actions.
- **Tokens:** per Claude Code session, and charged to the feature whose `.sdlc/<feature>/` files it touched most (or the one whose `feature.sessions` names it). A session that spans features is charged to one, which is the cost of not starting a new session per feature.

The numbers are only as good as the records: `metrics.md` lists the fields to write. A value that isn't recorded shows as "—". A `progress.yaml` that isn't valid YAML shows as a red row: fix the record, never hide it. Use these as process signals, not scores for people.

Run it at the end of each iteration, before the retro (`retro.md`), and share the page.
