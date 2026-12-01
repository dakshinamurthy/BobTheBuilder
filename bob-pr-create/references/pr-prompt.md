# Rendering and Confirming Each PR

Part of `bob-pr-create`; steps named here without a file are in `../SKILL.md`.


For each PR slice `P` in topological order:

1. Render the PR title from `pr_config.title_template`. Substitute:
   - `{epic}` → `progress.yaml.jira.epic_key` (drop the `[]` segment entirely if empty)
   - `{task_ids}` → comma-joined list of Jira issue keys (translated from `T-NNN` via `jira_sync.tasks`), falling back to the raw `T-NNN` IDs if a Jira key is missing
   - `{summary}` → `P.suggested_title`'s summary portion (everything after the bracketed prefix in `pr-plan.md`)
2. Render the body from [templates/pr-body.md](../templates/pr-body.md). Substitute the template tokens listed in that file. Always include:
   - A "Related Jira tickets" section listing every Jira key in `Related tasks`, formatted so Jira's GitHub integration auto-links them (`PROJ-123` plain text is sufficient when `pr_config.auto_link_jira: true`).
   - A "Depends on PRs" section listing each `depends_on` PR with its URL (from `progress.yaml.pr_sync.prs[].url` — already populated for earlier slices because we're in topological order).
   - A "Review scope" section quoting the slice's `Stream`, `Stack`, file list, and estimated LOC.
3. Show the rendered title and body to the user with:

   ```
   PR <id> of <total>:
   <title>

   <body excerpt — first 30 lines>

   Options:
     [A] Approve all remaining — open this and every later PR without re-prompting
     [C] Confirm this one — open just this PR, prompt again for the next
     [E] Edit — edit the title or body before opening
     [S] Skip this PR — don't create it (its files stay on the feature branch only)
     [Stop] Stop the pipeline here; resume later from progress.yaml
   ```

4. If the user picks `[E]`, accept their edited title/body and re-render. If `[A]`, suppress the prompt for the rest of the loop. If `[S]`, mark the slice's `pr_sync.prs[<id>].state: skipped` and continue. If `[Stop]`, persist state and exit.
