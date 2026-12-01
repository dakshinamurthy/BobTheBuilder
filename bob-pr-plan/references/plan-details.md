# Planning Details

Part of `bob-pr-plan`; steps named here without a file are in `../SKILL.md`.

## Finding import dependencies (Step 5)

1. For every file in `P`, parse its imports/requires using language-appropriate regex (best-effort):
   - Ruby: `require_relative '...'`, `require '...'`, `class Foo::Bar < ...`
   - TypeScript / JavaScript: `import ... from '...'`, `import('...')`, `require('...')`
   - Python: `from ... import ...`, `import ...`
   - Go: `import "..."` inside an import block.
2. Resolve each import to a file path within the same repo. If the resolved path is in a slice `Q` and `Q != P`, record `P depends_on Q`.
3. Imports that resolve to paths NOT in this PR plan (already-merged code or external libraries) are ignored.

## Fields for each PR (Step 6)

Every PR in `pr-plan.md` has:

- **PR ID**: `PR-01`, `PR-02`, ... (globally numbered across all repos)
- **Repository**: absolute repo path from `source_control.repos`
- **Target branch**: `pr_config.target_branch`
- **Sub-branch name**: `<source_control.repos[repo].branch>/pr-<NN>` (e.g., `feature/PROJ-1234-some-feature/pr-01`)
- **Files** (count) and **Estimated LOC** (total numstat weight)
- **Task** (the task the slice delivers, or `misc`)
- **Stack** (the stack name if every file in the slice shares a stack; otherwise `mixed`)
- **Related tasks**: union of `task_ids` across all files in the slice, comma-separated
- **Related test cases**: union of `test_case_ids`, comma-separated
- **Depends on**: list of PR IDs from Step 5, or `(none)`
- **Suggested title**: render `pr_config.title_template` with:
  - `{epic}` → `progress.yaml.jira.epic_key` (omit `[]` brackets entirely if no EPIC is set)
  - `{task_ids}` → comma-joined `Related tasks`
  - `{summary}` → a short summary derived from the dominant task title in the slice (use the title of the first task in `Related tasks`; fall back to "Supporting changes" for a `misc` slice)
- **Body template**: literal string `templates/pr-body.md` — Phase 9a renders the actual body from the template at PR-creation time
- **Files in this slice**: bulleted list of file paths, sorted alphabetically
