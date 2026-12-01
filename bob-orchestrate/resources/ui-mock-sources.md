# UI Mock Sources (Phases 1a and 2a)

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

The two UI mock phases are **optional** and have four valid sources. The user chooses per-phase — wireframe and hi-fi are independent decisions. The chosen source is persisted in `progress.yaml.ui_mock.{wireframe_source, hifi_source}` and consumed by Phase 2 (Design), Phase 2a, Phase 2b (Security Review), and Phase 3 (User Flows).

### The four sources

| Source | What it means | Skill invoked? | Artifact produced |
|--------|---------------|----------------|-------------------|
| `generate` | Run `bob-ui-mock` to synthesize an HTML mock from the spec (and design, for hi-fi) | Yes — `bob-ui-mock` with `fidelity: wireframe` or `high-fidelity` | `<feature-dir>/ui-mock.html` |
| `html` | The user provides their own HTML mock file | No | `<feature-dir>/ui-mock.html` (copied from user path) **or** `progress.yaml.ui_mock.html_path` (when `ui_mock.import_mode: link`) |
| `figma` | The user provides a Figma URL as the UX reference | No | `progress.yaml.ui_mock.figma_url`; downstream phases use a Figma MCP locally if one is installed |
| `skip` | No UI mock for this phase | No | None — `progress.yaml.phases.ui-mock-*.status: skipped` |

### Setup-time selection

During Setup (step 7), the orchestrator captures the user's choice for both phases up-front:

1. If `ui_mock.default_wireframe_source` is set in `.sdlc/config.yaml`, use it as the wireframe choice without prompting; otherwise present:

   ```
   Wireframe (Phase 1a) — how should the UX reference be captured?
     [G] Generate a wireframe mock with bob-ui-mock
     [H] I'll provide a local HTML file
     [F] I'll provide a Figma URL
     [S] Skip — no wireframe needed for this feature
   ```

2. Same prompt with `default_hifi_source` → high-fidelity (Phase 2a):

   ```
   High-Fidelity Mock (Phase 2a) — how should the final UX reference be captured?
     [G] Generate a high-fidelity mock with bob-ui-mock
     [H] I'll provide a local HTML file
     [F] I'll provide a Figma URL
     [S] Skip — design alone is sufficient
   ```

3. **If the user picked `[H]`** for either phase: ask for an absolute path to the HTML file. Validate the file exists and is readable. Then, per `ui_mock.import_mode` (default `copy`):
   - `copy`: copy the file to `<feature-dir>/ui-mock.html` (or `<feature-dir>/ui-mock-wireframe.html` / `<feature-dir>/ui-mock-hifi.html` if both phases will store their own copy). Record the relative path in `progress.yaml.ui_mock.html_path`.
   - `link`: record only the absolute path in `progress.yaml.ui_mock.html_path` without copying. Document in the feature directory that the file is external.

4. **If the user picked `[F]`** for either phase: ask for the Figma URL. Validate it parses as a URL. Store in `progress.yaml.ui_mock.figma_url`. Warn the user if no Figma MCP is currently installed — downstream phases will fall back to the URL only.

### Re-confirmation after Phase 1 (Groom)

After Phase 1 (Groom) approval and before Phase 1a runs, the orchestrator re-asks for the wireframe choice — the groom output may have changed what the user wants:

```
Phase 1 complete. At Setup you picked <wireframe_source> for the wireframe.
Stick with that, or change?
  [K] Keep <wireframe_source>
  [G] / [H] / [F] / [S] — change to this source instead
```

The re-confirmation is informational only — it never lifts a previous skill into the run. If the user changes from `generate` to `html`, the orchestrator asks for the path now. If the user changes from `html` to `generate`, the previously copied HTML is left in place but unused.

The high-fidelity choice is **not** re-confirmed at this point — it gets its own re-confirmation prompt immediately before Phase 2a (after Phase 2 approval).

### Per-phase execution

For each UI mock phase, the orchestrator dispatches based on the chosen source:

| Choice | Action |
|--------|--------|
| `generate` | Standard Phase Execution Loop: launch `bob-ui-mock` sandbox with the appropriate fidelity flag and inputs. Approval gate runs as normal. |
| `html` | No sandbox. The orchestrator confirms the file is in place, marks the phase `status: completed`, records `source: user-html` in `progress.yaml.phases.ui-mock-*`, and presents the file to the user for visual confirmation before continuing. |
| `figma` | No sandbox. The orchestrator confirms `progress.yaml.ui_mock.figma_url` is set, marks the phase `status: completed`, records `source: figma-url`, and pastes the URL into the conversation file so reviewers can open it. |
| `skip` | No sandbox. The orchestrator marks the phase `status: skipped` and continues. No `ui-mock.html` is created. |

Regardless of source, the phase still runs the end-of-phase protocol in `end-of-phase.md` (Step A persist + Step B back-prop review + Step C plan-mode hand-off).

### Downstream consumption

- **Phase 2 (Design)** and **Phase 2a (UI Mock Hi-Fi if generate)** receive:
  - `ui-mock.html` content when `wireframe_source: generate` or `html`
  - the figma URL when `wireframe_source: figma`
  - no UX reference when `wireframe_source: skip`
- **Phase 2b (Security Review)** sees the same artifact set (so it can flag e.g. exposed admin URLs in a user-provided HTML mock).
- **Phase 3 (User Flows)** uses the UX reference (HTML / Figma URL) as a flow source-of-truth when available.

In every prompt that previously read `ui-mock.html` unconditionally, downstream sandboxes MUST now branch on `progress.yaml.ui_mock.wireframe_source` / `hifi_source` and pull either the HTML, the Figma URL, or neither.

