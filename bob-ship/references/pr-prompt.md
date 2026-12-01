# Rendering and Confirming Each PR

Part of `bob-ship`; steps named here without a file are in `../SKILL.md`.


For each PR slice `P` in topological order:

1. Render the PR title from `pr_config.title_template`. Substitute:
   - `{summary}` → the slice's summary from `pr-plan.md`
   - `{task_ids}` → the slice's `T-NNN` IDs
   - `{issues}` → the task issue numbers (`#45, #46`) from `progress.yaml.phases.ship.issues.tasks`, or the `T-NNN` IDs when Ship Step 2 didn't run
2. Render the body from [templates/pr-body.md](../templates/pr-body.md). Substitute the template tokens listed in that file. Always include:
   - A "Closes" section with one `Closes #<n>` line per task issue in `Related tasks` (when Ship Step 2 ran), so GitHub links the PR and closes the issues on merge.
   - A "Depends on PRs" section listing each `depends_on` PR with its URL (from `progress.yaml.pr_sync.prs[].url` — already populated for earlier slices because we're in topological order).
   - A "Review scope" section quoting the slice's `Task`, `Stack`, file list, and estimated LOC.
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
