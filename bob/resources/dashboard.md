# Project dashboard

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

`scripts/bob-dashboard.py` writes one self-contained HTML page for managers: how each feature's stages are progressing, its latest retro, and where tokens went.

```bash
python3 scripts/bob-dashboard.py --project ~/Commonplace --session-cwd <folder Claude ran in> --out dashboard.html
```

- **Stages:** one row per `.sdlc/<feature>/`, with each phase's status, tasks done, the calls the agent made in an autonomy mode, and the first three lines of `retro.md`. A `progress.yaml` that isn't valid YAML shows as a red row: fix the record, never hide it.
- **Tokens:** per Claude Code session whose folder matches a project (or a `--session-cwd`): model calls, average context per call, output, fresh input, cache written and cache read. Context re-read on every call is usually most of the total, so the average context is the number to watch.
- **How to spend less:** suggestions tied to the numbers that trigger them, pointing at `economy.md`.

Run it at the end of each iteration, before the retro (`retro.md`), and share the page.
