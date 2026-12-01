# Source Control — Branch Determination & Creation

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

Every feature lives on a dedicated branch in every repository it touches. The orchestrator handles this in two stages — **determination** at the start of Phase 2 (Technical Design), and **creation** in a pre-flight step immediately before Phase 7 (Implement). All git is run by the orchestrator itself; the design sandbox is read-only with respect to source control.

### Stage 1 — Determination (start of Phase 2)

The orchestrator computes the source-control plan *before* launching the design sandbox, and passes the plan into the sandbox as inputs. The plan has three parts:

1. **Branch name**
   - If `jira.epic_key` is set in `.sdlc/config.yaml` (or has been provided mid-pipeline and persisted in `progress.yaml.jira.epic_key`):
     - `proposed_branch_name = "feature/" + <EPIC-KEY> + "-" + <feature-slug>`
   - Otherwise:
     - `proposed_branch_name = "feature/" + <feature-slug>`
   - **Sanitize**: lowercase the EPIC key segment; replace every character that does not match `[a-z0-9._/-]` with `-`; collapse runs of `-` to a single `-`; trim leading/trailing `-`, `.`, or `/`; reject names ending in `.lock` or containing `..` or `@{`.
   - **Validate**: run `git check-ref-format --branch <proposed_branch_name>` (in any one repo); abort Stage 1 if it fails and ask the user to either pick a different EPIC key or rename the feature slug.

2. **Base branch**
   - Read `conventions.base_branch` from `.sdlc/config.yaml`. Default to `main` if unset.

3. **Repositories**
   - Auto-discover from the **normalized stack list** in `progress.yaml.stacks` (see `stacks.md`): for every entry in `stacks.backends[]` and `stacks.frontends[]`, take each path in that entry's `source_dirs` plus its `test_dir`, resolve against the project root, then walk upward until a `.git` directory (or `.git` file pointing at a worktree) is found. Record that ancestor as a repo root.
   - Also include `e2e.test_dir` (when set) in the walk.
   - Merge: append every entry from `conventions.repos` (resolved against the project root). De-duplicate by canonical absolute path.
   - **Record the stack→repo mapping**: for each repo root, populate `progress.yaml.source_control.repos[<root>].stacks` with the names of every normalized stack whose directories landed in that repo. This is later used by the per-repo skip rule (a skipped repo silently drops the stacks that live in it).
   - If the resulting list is **empty**, the configuration is broken — abort Stage 1 and ask the user to either populate at least one stack's `source_dirs` / `test_dir` or set `conventions.repos`.

The orchestrator then:

- Persists the plan to `progress.yaml`:

  ```yaml
  source_control:
    branch: <proposed_branch_name>
    base_branch: <base_branch>
    determined_at: <ISO timestamp>
    created_at: null
    repos: {}            # one entry will be added per repo during Stage 2
  ```

- Passes `proposed_branch_name`, `base_branch`, and `repositories[]` (the resolved repo paths) into the Phase 2 design sandbox as additional inputs (see **Context Accumulation** — Phase 2).

The design sandbox renders these values into the `## Source Control` section of `technical-design.md` (see `bob-design/SKILL.md` Step 4e). The sandbox MUST NOT run `git`; it MUST NOT modify the branch name.

If the user, during Phase 2's back-propagation review (End-of-Phase Protocol Step B), requests a different branch name, the orchestrator updates `progress.yaml.source_control.branch`, re-runs the validation, and amends the `## Source Control` section of `technical-design.md` in place. Stage 2 always uses whatever is in `progress.yaml.source_control.branch` at the moment it runs.

### Stage 2 — Creation (pre-Phase-7, before any code is written)

Immediately before the orchestrator launches the first Phase 7 (Implement) task sandbox — i.e. after the Plan-Mode Hand-Off for Phase 5 (Task Breakdown) has been confirmed by the user, and before Step 5 (Launch sandbox) of the Phase Execution Loop for Phase 7 — the orchestrator runs the following routine. **Phase 7 MUST NOT be launched until this routine succeeds for every repo, or the user explicitly chose to skip a repo.**

For each repo `R` in `progress.yaml.source_control.repos` (resolved from Stage 1), in deterministic order:

1. **Working-tree check.** Run `git -C <R> status --porcelain`. If the output is non-empty (uncommitted changes, untracked files), prompt the user:

   ```
   Repository <R> has uncommitted changes:

   <verbatim porcelain output, capped at 50 lines>

   Options:
     [C] Checkout the existing feature branch (or create it) on top of these changes — keeps your edits, branch will carry them.
     [R] Rename — let me give a different branch name for this repo only.
     [S] Skip this repo — no branch will be created here; Phase 7 will skip writes to it.
     [A] Abort — stop the pipeline so I can stash / commit / discard manually.
   ```

   Honor the answer. `[A]` halts the pipeline (state is preserved in `progress.yaml`). `[S]` records `action: skipped` for `R` and continues.

2. **Update the base branch.** If the user did not pick `[S]`:
   ```bash
   git -C <R> fetch origin <base_branch>
   ```
   If `origin` does not exist or `<base_branch>` is unknown on `origin`, prompt the user — do not silently fall back to a local-only base. The four-option prompt above re-applies (`[C]/[R]/[S]/[A]`).

3. **Branch existence check.** Run `git -C <R> rev-parse --verify --quiet refs/heads/<branch>`.
   - **Exit 0 (branch exists locally)** → prompt:
     ```
     Branch <branch> already exists in <R>.

     Options:
       [C] Checkout the existing branch (no rebase; use it as-is).
       [R] Rename — pick a different branch name for this repo only.
       [S] Skip this repo.
       [A] Abort.
     ```
   - **Exit non-zero** → check the remote: `git -C <R> ls-remote --exit-code --heads origin <branch>`.
     - If the remote branch exists, prompt the same `[C]/[R]/[S]/[A]` set (treating `[C]` as "fetch and check out the remote branch").
     - Otherwise the branch is genuinely new; proceed to step 4.

4. **Create or check out the branch.** The exact command depends on which path step 3 ended on:
   - **Brand-new branch** (step 3 exit non-zero AND remote has no such branch):
     ```bash
     git -C <R> checkout -b <branch> origin/<base_branch>
     ```
     Records `action: created`.
   - **User picked `[C]` and the branch exists locally**:
     ```bash
     git -C <R> checkout <branch>
     ```
     Records `action: checked_out`. Do NOT use `-B` — that would reset the existing branch to the base and destroy commits.
   - **User picked `[C]` and the branch exists only on the remote**:
     ```bash
     git -C <R> fetch origin <branch>:<branch>
     git -C <R> checkout <branch>
     ```
     Records `action: checked_out`.
   - **User picked `[R]`**: re-enter step 3 with the new name (handled in step 6 below). When this re-entry succeeds, the recorded action becomes `renamed` (not `created`), even though the underlying git call is `checkout -b`.

5. **Record the outcome.** Run `git -C <R> rev-parse HEAD` to capture the base SHA, then append an entry under `progress.yaml.source_control.repos`:

   ```yaml
   /abs/path/to/<R>:
     action: <created | checked_out | renamed | skipped>
     branch: <final branch name for this repo>
     base_ref: <base_branch>@<sha>
     created_at: <ISO timestamp>
   ```

   Also overwrite the matching row in `technical-design.md` → `## Source Control` → `Repositories Touched` table's `Pre-Implement Action` column with the same `action` value, and replace the literal string `pending — set by orchestrator` in the `Created At (Phase 7 pre-flight)` field with the ISO timestamp of the **first** successful creation across the repo set (only on the first repo processed — subsequent repos do not touch this field).

6. **`[R]` rename behavior.** If the user picked `[R]`, ask for the replacement branch name, run `git check-ref-format --branch` on it, and re-enter step 3 for this repo only. Renames are recorded per-repo in `progress.yaml.source_control.repos[<R>].branch` — they do NOT mutate the top-level `source_control.branch`, because every other repo still uses the canonical name. The renamed value also shows up in the `Repositories Touched` table.

7. **`[S]` skip behavior.** Mark `action: skipped` for `R`. Phases 7 and 8 MUST detect this and refuse to write to source/test directories under `R`. If every repo is skipped, abort the pipeline — there is no work to commit.

### What downstream phases consume

- **Phase 7 (Implement)**: writes test and source files only to repos with `action != skipped`, on whatever branch the orchestrator placed each repo on. The orchestrator does NOT commit on the sandbox's behalf — the human reviews and commits at the per-task gate.
- **Phase 8 (Review Code)**: review only the diffs on the feature branch in each non-skipped repo (e.g., `git -C <R> diff origin/<base_branch>...<branch>`).
- **Phase 9 (Jira Sync)**: `jira-sync.md` MUST cite `source_control.branch` (and per-repo renames, if any) in the registry header so reviewers can trace tasks → branch → PRs.

### Resume across sessions

If the user resumes mid-pipeline and `progress.yaml.source_control.branch` is set but `progress.yaml.source_control.repos` is empty (i.e. Stage 1 completed but Stage 2 didn't), the orchestrator re-runs Stage 2 from scratch before continuing. It does NOT re-derive the branch name — once Stage 1 sets it, the name is sticky for the run.

