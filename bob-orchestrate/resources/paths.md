# Path Resolution

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

BoB can live anywhere — inside the project, in a sibling directory, or in a shared tools location. The `bob.module_path` config key tells the orchestrator where to find it.

**How paths are resolved:**

| What | Resolution |
|------|-----------|
| Skill files (`bob-*/SKILL.md`) | `{bob.module_path}/bob-{phase}/SKILL.md` |
| Templates (`templates/*.md`) | `{bob.module_path}/templates/*.md` |
| Config schema reference | `{bob.module_path}/bob-orchestrate/resources/config-schema.md` |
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
