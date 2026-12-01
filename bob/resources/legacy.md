# Legacy Projects

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

Applies when resuming a `progress.yaml` written by an older BoB version.

Phases 6 (`tdd`) and 6a (`review-tdd`) were merged into `build`, which now builds each task test-first. If `progress.yaml` has `phases.tdd` or `phases.review-tdd` entries, leave their files in place, set their status to `merged`, and treat `build` as not started unless it is already `completed`; tell the user the existing test files will be picked up task by task. `build` was also previously called `scaffold`. If `progress.yaml` has a `phases.scaffold` entry, rename it to `phases.implement` (keeping its status and back-propagation fields) and rename `conversation-scaffold.md` to `conversation-implement.md` if it exists, then tell the user you did so. Likewise, read a `knowledge_base.phase_mapping.scaffold` key in `.sdlc/config.yaml` as `implement`.
### Path Resolution

BoB can live anywhere — inside the project, in a sibling directory, or in a shared tools location. The `bob.module_path` config key tells the orchestrator where to find it.

**How paths are resolved:**

| What | Resolution |
|------|-----------|
| Skill files (`bob-*/SKILL.md`) | `{bob.module_path}/bob-{phase}/SKILL.md` |
| Templates (`templates/*.md`) | `{bob.module_path}/templates/*.md` |
| Config schema reference | `{bob.module_path}/bob/resources/config-schema.md` |
| Knowledge base files | Resolved relative to the **target project root** (not BoB) |
| Artifacts and progress | Resolved relative to the **target project root** (at `artifact_dir`) |
| Test and source files | Resolved relative to the **target project root** at the `test_dir` / `source_dirs` of every normalized stack (see `resources/stacks.md`). For the single-stack shorthand this is `stack.backend.*` / `stack.frontend.*`; for the multi-stack form it is each entry under `stack.backends[]` / `stack.frontends[]`. |

**Example setups:**

```
# BoB as a sibling project (most common for development)
~/code/bob/                      ← bob.module_path points here
~/code/my-project/               ← target project, has .sdlc/config.yaml

# BoB installed locally in the project
~/code/my-project/bob/           ← bob.module_path: ./bob
~/code/my-project/               ← target project

# BoB in a shared tools directory
/opt/tools/bob/                  ← bob.module_path points here
~/code/my-project/               ← target project
```

Runs started before the GitHub switch may have a `phases.jira-sync` entry and `jira:` blocks: leave them as a historical record, treat Phase 9 as the optional GitHub issue sync (`phases.issue-sync`), and do not prompt for a Jira EPIC. Runs started before UI mocks were removed may have `ui-mock-wireframe` / `ui-mock-hifi` phases and a `ui_mock:` block: ignore them; an existing `ui-mock.html` can still be shared with later phases as a design the user provided.

## Phase and skill renames (11-skill layout)

Runs started before the 11-skill layout use the old phase keys. Map them when resuming, keep their artifacts and logs where they are, and tell the user what you mapped:

| Old phase key | New phase | Old skill | New skill |
|---|---|---|---|
| `groom` | `spec` | `bob-groom` | `bob-spec` |
| `design` | `design` | `bob-design` | `bob-design` |
| `security-review` | `security` | `bob-security-review` | `bob-security` |
| `user-flows`, `test-plan`, `task-breakdown` | `plan` (completed only when all three were) | three skills | `bob-plan` |
| `eval-plan` | `eval-plan` | `bob-eval` | `bob-eval` |
| `implement` (and `tdd`, `review-tdd`, `scaffold`) | `build` | `bob-implement`, `bob-tdd` | `bob-build` |
| `review-code` | `review` | `bob-code-review` | `bob-review` |
| `pr-plan`, `issue-sync`, `pr-create` | `ship` | `bob-pr-plan`, `bob-pr-create` | `bob-ship` |

The pm, architect and dev personas are gone: `bob` lists which skill does what. Old `conversation-<old-key>.md` logs stay as they are; new entries go to the new file names.
