# Stack Resolution & Multi-Stack Handling

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

A target project may have **one** backend + frontend (single-stack shorthand) or **many** backends + many frontends (polyglot workspaces, polyglot monorepos). The orchestrator normalizes both forms into a single internal model so every downstream skill iterates over the same structure.

### Normalization (run once at Setup, after reading `.sdlc/config.yaml`)

Read `stack:` from the config and produce a normalized stack list:

1. **Backends**:
   - If `stack.backends` is set (a list), use it as-is. Each entry MUST have a unique `name`; if two entries share a name, abort Setup and ask the user to fix the config.
   - Else if `stack.backend` is set (a scalar), normalize to `[{ name: "backend", ...stack.backend }]`.
   - Else, the project has no backend. The list is empty (allowed — some features are frontend-only).
   - If both `stack.backend` AND `stack.backends` are set, abort Setup — the config is ambiguous.

2. **Frontends**: same rules, swapping `backend` → `frontend`.

3. **Validate every entry**: each stack MUST have `language`, `framework`, `test_framework`, `source_dirs[]`, and `test_dir`. Missing required fields → abort Setup.

4. **Persist** the normalized list to `progress.yaml.stacks`:

   ```yaml
   stacks:
     backends:
       - name: api
         language: ruby
         framework: rails
         test_framework: rspec
         source_dirs: [app/]
         test_dir: spec/
     frontends:
       - name: web
         language: typescript
         framework: react
         test_framework: jest
         source_dirs: [web/src/]
         test_dir: web/src/__tests__/
   ```

   When the config used the single-stack shorthand, this still produces one-element lists. Downstream skills MUST read from `progress.yaml.stacks` (not directly from `.sdlc/config.yaml`) so the single/multi distinction never leaks past the orchestrator.

5. **Tell the user** what was detected — e.g., *"Detected 3 backend stacks (api, jobs, search) and 2 frontend stacks (web, mobile). All will be available to phases that touch them."*

### Stack-to-repo mapping

For every normalized stack, walk every entry in `source_dirs` + the `test_dir` upward to the nearest enclosing `.git`. Record the resulting repo root in `progress.yaml.source_control.repos[<root>].stacks` so the orchestrator can tell which stacks live in which repo. (This drives the per-repo branch creation in Stage 2.)

### Stacks in scope (per-feature subset)

Not every feature touches every configured stack. Phase 2 (Technical Design) determines the subset:

- The orchestrator passes the full normalized stack list (`progress.yaml.stacks`) into the design sandbox.
- The design sandbox identifies which stacks the feature actually touches and reports them back. The orchestrator persists the list to `progress.yaml.stacks_in_scope` (a list of stack names).
- If the design phase does NOT populate `stacks_in_scope`, downstream phases default to **all** configured stacks. (Backward-compatible for single-stack projects.)
- Downstream phases (Test Plan, Implement, Code Review) MUST iterate only over `stacks_in_scope`; they MUST NOT generate files for out-of-scope stacks.

### What downstream skills should read

| Skill | What it iterates | Where to find it |
|-------|------------------|------------------|
| Test Plan (Phase 4) | One block of test layers per in-scope stack | `progress.yaml.stacks` filtered by `stacks_in_scope` |
| Implement (Phase 7) | Per task: tests into each touched stack's `test_dir` (using its `test_framework`) and source into its `source_dirs` | same |
| Code Review (Phase 8) | Group findings by stack; cite the stack name in each finding | same |

Skills that previously hard-coded `stack.backend` / `stack.frontend` MUST be updated to read from `progress.yaml.stacks` and iterate. See each skill's **Multi-Stack Iteration** preamble.

### Backward compatibility

Configs using the single-stack shorthand continue to work — they just get normalized into one-element lists named `backend` and `frontend`. No existing projects need to migrate. The legacy `stack.backend.*` / `stack.frontend.*` paths shown in older skill examples are still valid lookups inside `.sdlc/config.yaml`, but inside the running pipeline always go through `progress.yaml.stacks`.

