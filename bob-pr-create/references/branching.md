# Building and Pushing a Slice Branch

Part of `bob-pr-create`; steps named here without a file are in `../SKILL.md`.


For an approved slice `P` against repo `R = P.repo`:

1. **Cut a fresh sub-branch off the target**:

   ```bash
   git -C <R> checkout -B <P.sub_branch> origin/<pr_config.target_branch>
   ```

   This is the only place this skill uses `-B`. The sub-branch is a brand-new slice; if a stale local copy exists, blowing it away is correct (the pre-flight already confirmed no remote duplicate, or the user picked `[O]` to overwrite).

2. **Materialize the slice's files** from the feature branch. There are two valid strategies; pick **(a) checkout-restore** by default and **(b) cherry-pick** when commit history on the feature branch is structured enough to be useful:

   - **(a) checkout-restore (default — fan-out targeting main):**

     ```bash
     git -C <R> checkout <source_control.repos[R].branch> -- <file1> <file2> ...
     git -C <R> add <file1> <file2> ...
     git -C <R> commit -m "<P.suggested_title>"
     ```

     One commit per PR. Diff is exactly the slice's files. The feature branch is left untouched.

   - **(b) cherry-pick (opt-in via `pr_config.commit_strategy: cherry-pick`):**

     Walk every commit on `source_control.repos[R].branch` that exists since `origin/<target_branch>`. For each commit, if it touched at least one file in `P.files`, run `git -C <R> cherry-pick -n <sha>`, then unstage any files NOT in `P.files`, then commit. Multi-commit history is preserved. More fiddly; use only when the feature branch has clean, file-focused commits.

   Whichever strategy is used, the resulting sub-branch MUST contain only changes to files in `P.files`. The orchestrator verifies this with `git -C <R> diff --name-only origin/<target>...HEAD` and aborts if the diff includes any unexpected file.

3. **Dry-run merge-conflict check:** `git -C <R> merge-tree --merge-base origin/<target> origin/<target> HEAD` (or `git -C <R> diff --check`) MUST produce no conflicts. If it does, surface the conflict, mark the slice as `state: blocked_conflict`, do NOT push, and continue to the next slice. The user must resolve manually and re-run Phase 9a for the blocked slices.

4. **Push:** `git -C <R> push origin <P.sub_branch>`. If the remote rejects the push (branch protection, force-push required), surface the error and mark the slice as `state: push_failed`.
