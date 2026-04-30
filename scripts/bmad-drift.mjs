#!/usr/bin/env node
/**
 * BMAD SDA — Forward Cascade / Drift Detector
 *
 * Computes per-phase input fingerprints and detects when a previously-completed
 * phase has become stale because one of its upstream inputs has changed since
 * the phase last ran.
 *
 * Scope (v1):
 *   - Hashes markdown artifacts (feature-spec.md, technical-design.md, etc.)
 *     and prompt.md (when ai_driven).
 *   - Does NOT hash .sdlc/config.yaml — config edits do not raise drift.
 *   - Does NOT hash test or source directories — TDD/Scaffold drift is still
 *     handled by the orchestrator's normal approval gates.
 *   - Does NOT hash ui-mock.html — it is treated as a render artifact, not an
 *     input that other phases consume textually.
 *
 * Storage:
 *   <project-root>/<artifact_dir>/<feature-slug>/inputs.json
 *
 *   {
 *     "version": 1,
 *     "feature": "<slug>",
 *     "phases": {
 *       "design": {
 *         "inputs": { "feature-spec.md": "sha256:abc...", "prompt.md": "sha256:def..." },
 *         "inputs_hash": "sha256:xyz...",
 *         "snapshot_at": "2026-04-27T19:00:00Z"
 *       }
 *     }
 *   }
 *
 * Usage:
 *   bmad-drift snapshot --root <path> --feature <slug> --phase <phase> [--ai-driven]
 *   bmad-drift snapshot-all --root <path> --feature <slug> [--ai-driven]
 *   bmad-drift check --root <path> --feature <slug> [--json]
 *   bmad-drift impact --root <path> --feature <slug> --artifact <relative-path> [--json]
 *   bmad-drift list-inputs --phase <phase> [--ai-driven]
 *   bmad-drift help
 */

import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

// ---------- Phase → Inputs map (mirrors orchestrator's Context Accumulation) ----------

/**
 * Each phase consumes a set of upstream artifacts. The orchestrator's
 * Context Accumulation section is the source of truth — keep this in sync.
 *
 * Markdown / prompt artifacts only. Config, ui-mock.html, and source/test
 * directories are deliberately out of scope for drift in v1.
 *
 * The boolean `aiOnly: true` means the input is included only when the
 * feature is flagged ai_driven (i.e. prompt.md exists).
 */
const PHASE_INPUTS = {
  groom: [],
  "ui-mock-wireframe": [{ path: "feature-spec.md" }],
  design: [{ path: "feature-spec.md" }, { path: "prompt.md", aiOnly: true }],
  "ui-mock-hifi": [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  "security-review": [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  "user-flows": [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "security-review.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  "test-plan": [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "security-review.md" },
    { path: "user-flows.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  "task-breakdown": [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "security-review.md" },
    { path: "user-flows.md" },
    { path: "test-plan.md" },
  ],
  tdd: [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "security-review.md" },
    { path: "user-flows.md" },
    { path: "test-plan.md" },
    { path: "tasks.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  "review-tdd": [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "security-review.md" },
    { path: "user-flows.md" },
    { path: "test-plan.md" },
    { path: "tasks.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  scaffold: [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "security-review.md" },
    { path: "user-flows.md" },
    { path: "test-plan.md" },
    { path: "tasks.md" },
    { path: "review-tdd.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  "review-code": [
    { path: "feature-spec.md" },
    { path: "technical-design.md" },
    { path: "security-review.md" },
    { path: "user-flows.md" },
    { path: "test-plan.md" },
    { path: "tasks.md" },
    { path: "review-tdd.md" },
    { path: "prompt.md", aiOnly: true },
  ],
  "jira-sync": [],
};

const PHASE_ORDER = [
  "groom",
  "ui-mock-wireframe",
  "design",
  "ui-mock-hifi",
  "security-review",
  "user-flows",
  "test-plan",
  "task-breakdown",
  "tdd",
  "review-tdd",
  "scaffold",
  "review-code",
  "jira-sync",
];

// ---------- Args ----------

function parseArgs(argv) {
  const flags = { args: [] };
  for (const a of argv) {
    if (a === "--ai-driven") flags.aiDriven = true;
    else if (a === "--json") flags.json = true;
    else if (a === "--text") flags.text = true;
    else if (a.startsWith("--root=")) flags.root = a.slice("--root=".length);
    else if (a.startsWith("--feature=")) flags.feature = a.slice("--feature=".length);
    else if (a.startsWith("--phase=")) flags.phase = a.slice("--phase=".length);
    else if (a.startsWith("--artifact=")) flags.artifact = a.slice("--artifact=".length);
    else if (!a.startsWith("--")) flags.args.push(a);
  }
  return flags;
}

function fail(msg, code = 1) {
  console.error(`bmad-drift: ${msg}`);
  process.exit(code);
}

function nowIso() {
  return new Date().toISOString();
}

// ---------- Config / project layout ----------

function readArtifactDirFrom(configPath) {
  if (!fs.existsSync(configPath)) return ".sdlc";
  const text = fs.readFileSync(configPath, "utf8");
  const lines = text.split(/\r?\n/);
  let inProject = false;
  for (const line of lines) {
    const trimmed = line.replace(/#.*$/, "").trimEnd();
    if (!trimmed) continue;
    if (/^[A-Za-z0-9._-]+:/.test(trimmed)) {
      inProject = /^project:\s*$/.test(trimmed);
      continue;
    }
    if (inProject) {
      const m = trimmed.match(/^\s+artifact_dir:\s*(.*)$/);
      if (m) return m[1].trim().replace(/^["']|["']$/g, "") || ".sdlc";
    }
  }
  return ".sdlc";
}

function projectPaths({ root, feature }) {
  if (!root) fail("--root is required");
  if (!feature) fail("--feature is required");
  const rootAbs = path.resolve(root);
  if (!fs.existsSync(rootAbs)) fail(`--root does not exist: ${rootAbs}`);
  const configPath = path.join(rootAbs, ".sdlc", "config.yaml");
  const artifactDir = readArtifactDirFrom(configPath);
  const featureDir = path.resolve(rootAbs, artifactDir, feature);
  return {
    rootAbs,
    artifactDir,
    featureDir,
    inputsPath: path.join(featureDir, "inputs.json"),
    progressPath: path.join(featureDir, "progress.yaml"),
  };
}

// ---------- progress.yaml minimal reader ----------

/**
 * Returns a map of { <phase>: { status, ... } } supporting both flow style
 * `  design: { status: completed, ... }` and block style
 * `  design:\n    status: completed`.
 */
function readPhaseStatuses(progressPath) {
  if (!fs.existsSync(progressPath)) return {};
  const text = fs.readFileSync(progressPath, "utf8");
  const lines = text.split(/\r?\n/);
  const phases = {};
  let inPhases = false;
  let currentPhase = null;
  for (const raw of lines) {
    const line = raw.replace(/#.*$/, "").trimEnd();
    if (!line) continue;
    if (/^[A-Za-z0-9._-]+:\s*$/.test(line)) {
      inPhases = /^phases:\s*$/.test(line);
      currentPhase = null;
      continue;
    }
    if (/^[A-Za-z0-9._-]+:/.test(line) && !/^\s/.test(line)) {
      inPhases = false;
      currentPhase = null;
      continue;
    }
    if (!inPhases) continue;
    const flow = line.match(/^\s{2}([A-Za-z0-9._-]+):\s*\{(.*)\}\s*$/);
    if (flow) {
      const [, name, body] = flow;
      const status = (body.match(/\bstatus:\s*([A-Za-z0-9._-]+)/) || [])[1] || null;
      phases[name] = { status };
      currentPhase = null;
      continue;
    }
    const blockHeader = line.match(/^\s{2}([A-Za-z0-9._-]+):\s*$/);
    if (blockHeader) {
      currentPhase = blockHeader[1];
      phases[currentPhase] = phases[currentPhase] || {};
      continue;
    }
    if (currentPhase) {
      const kv = line.match(/^\s{4}([A-Za-z0-9._-]+):\s*(.*)$/);
      if (kv) {
        const [, k, v] = kv;
        if (k === "status") phases[currentPhase].status = v.trim();
      }
    }
  }
  return phases;
}

// ---------- inputs.json I/O ----------

function loadInputsJson(inputsPath, feature) {
  if (!fs.existsSync(inputsPath)) {
    return { version: 1, feature, phases: {} };
  }
  try {
    const data = JSON.parse(fs.readFileSync(inputsPath, "utf8"));
    if (!data.phases || typeof data.phases !== "object") data.phases = {};
    if (!data.version) data.version = 1;
    if (!data.feature) data.feature = feature;
    return data;
  } catch (err) {
    fail(`corrupt inputs.json at ${inputsPath}: ${err.message}`);
  }
}

function saveInputsJson(inputsPath, data) {
  fs.mkdirSync(path.dirname(inputsPath), { recursive: true });
  fs.writeFileSync(inputsPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

// ---------- Hashing ----------

function sha256Of(content) {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

function normalizeContent(text) {
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n");
}

function aggregateHash(inputs) {
  const keys = Object.keys(inputs).sort();
  const canonical = keys.map((k) => `${k}:${inputs[k]}`).join("\n");
  return sha256Of(canonical);
}

function computeInputsForPhase({ phase, featureDir, aiDriven }) {
  const spec = PHASE_INPUTS[phase];
  if (!spec) fail(`unknown phase: ${phase}`);
  const result = { inputs: {}, missing: [] };
  for (const entry of spec) {
    if (entry.aiOnly && !aiDriven) continue;
    const filePath = path.join(featureDir, entry.path);
    if (!fs.existsSync(filePath)) {
      result.missing.push(entry.path);
      continue;
    }
    const content = normalizeContent(fs.readFileSync(filePath, "utf8"));
    result.inputs[entry.path] = sha256Of(content);
  }
  return result;
}

function isAiDrivenFromDisk(featureDir) {
  return fs.existsSync(path.join(featureDir, "prompt.md"));
}

// ---------- Commands ----------

function cmdSnapshot({ root, feature, phase, aiDriven }) {
  if (!phase) fail("--phase is required for `snapshot`");
  const paths = projectPaths({ root, feature });
  if (!fs.existsSync(paths.featureDir))
    fail(`feature directory not found: ${paths.featureDir}`);
  const ai = aiDriven ?? isAiDrivenFromDisk(paths.featureDir);
  const { inputs, missing } = computeInputsForPhase({ phase, featureDir: paths.featureDir, aiDriven: ai });
  const data = loadInputsJson(paths.inputsPath, feature);
  data.phases[phase] = {
    inputs,
    inputs_hash: aggregateHash(inputs),
    snapshot_at: nowIso(),
    ai_driven: ai,
    missing_inputs: missing,
  };
  saveInputsJson(paths.inputsPath, data);
  console.log(JSON.stringify(data.phases[phase], null, 2));
  if (missing.length > 0) {
    console.error(
      `note: ${missing.length} expected input(s) not found at snapshot time: ${missing.join(", ")}`
    );
  }
  return 0;
}

function cmdSnapshotAll({ root, feature, aiDriven }) {
  const paths = projectPaths({ root, feature });
  if (!fs.existsSync(paths.featureDir))
    fail(`feature directory not found: ${paths.featureDir}`);
  const ai = aiDriven ?? isAiDrivenFromDisk(paths.featureDir);
  const data = loadInputsJson(paths.inputsPath, feature);
  let snapped = 0;
  for (const phase of PHASE_ORDER) {
    if (PHASE_INPUTS[phase].length === 0) continue;
    const { inputs, missing } = computeInputsForPhase({ phase, featureDir: paths.featureDir, aiDriven: ai });
    if (Object.keys(inputs).length === 0) continue;
    data.phases[phase] = {
      inputs,
      inputs_hash: aggregateHash(inputs),
      snapshot_at: nowIso(),
      ai_driven: ai,
      missing_inputs: missing,
    };
    snapped++;
  }
  saveInputsJson(paths.inputsPath, data);
  console.log(`Snapshot wrote ${snapped} phase fingerprint(s) to ${paths.inputsPath}`);
  return 0;
}

function cmdCheck({ root, feature, json }) {
  const paths = projectPaths({ root, feature });
  if (!fs.existsSync(paths.featureDir))
    fail(`feature directory not found: ${paths.featureDir}`);
  const data = loadInputsJson(paths.inputsPath, feature);
  const phaseStatuses = readPhaseStatuses(paths.progressPath);
  const ai = isAiDrivenFromDisk(paths.featureDir);
  const stale = [];
  const fresh = [];
  const unrecorded = [];
  for (const phase of PHASE_ORDER) {
    const inputsSpec = PHASE_INPUTS[phase];
    if (!inputsSpec || inputsSpec.length === 0) continue;
    const status = phaseStatuses[phase]?.status;
    if (status !== "completed") continue;
    const recorded = data.phases[phase];
    if (!recorded) {
      unrecorded.push(phase);
      continue;
    }
    const current = computeInputsForPhase({ phase, featureDir: paths.featureDir, aiDriven: ai });
    const currentHash = aggregateHash(current.inputs);
    if (currentHash === recorded.inputs_hash) {
      fresh.push(phase);
      continue;
    }
    const changed = [];
    const allKeys = new Set([...Object.keys(recorded.inputs || {}), ...Object.keys(current.inputs)]);
    for (const k of allKeys) {
      const oldH = recorded.inputs?.[k] || null;
      const newH = current.inputs[k] || null;
      if (oldH !== newH) changed.push({ path: k, old: oldH, new: newH });
    }
    stale.push({
      phase,
      current_hash: currentHash,
      recorded_hash: recorded.inputs_hash,
      changed_inputs: changed,
    });
  }
  if (json) {
    console.log(JSON.stringify({ feature, stale, fresh, unrecorded }, null, 2));
    return stale.length > 0 ? 1 : 0;
  }
  if (stale.length === 0 && unrecorded.length === 0) {
    console.log(`No drift detected for feature "${feature}". ${fresh.length} completed phase(s) are fresh.`);
    return 0;
  }
  if (stale.length > 0) {
    console.log(`Stale phases (${stale.length}):`);
    for (const s of stale) {
      console.log(`  - ${s.phase}`);
      for (const c of s.changed_inputs) {
        const tag = !c.old ? "ADDED" : !c.new ? "REMOVED" : "CHANGED";
        console.log(`      ${tag} ${c.path}`);
      }
    }
  }
  if (unrecorded.length > 0) {
    console.log(`Phases marked completed but with no recorded snapshot (${unrecorded.length}):`);
    for (const p of unrecorded) console.log(`  - ${p}  (run \`bmad-drift snapshot --phase ${p} ...\` after the next run)`);
  }
  if (fresh.length > 0) console.log(`Fresh phases: ${fresh.join(", ")}`);
  return stale.length > 0 ? 1 : 0;
}

function cmdImpact({ root, feature, artifact, json }) {
  if (!artifact) fail("--artifact is required for `impact`");
  const paths = projectPaths({ root, feature });
  const ai = isAiDrivenFromDisk(paths.featureDir);
  const phaseStatuses = readPhaseStatuses(paths.progressPath);
  const affected = [];
  for (const phase of PHASE_ORDER) {
    const spec = PHASE_INPUTS[phase] || [];
    const matches = spec.some(
      (e) => e.path === artifact && (!e.aiOnly || ai)
    );
    if (!matches) continue;
    const status = phaseStatuses[phase]?.status || "pending";
    affected.push({ phase, status });
  }
  if (json) {
    console.log(JSON.stringify({ artifact, affected }, null, 2));
    return 0;
  }
  if (affected.length === 0) {
    console.log(`No phases consume "${artifact}".`);
    return 0;
  }
  console.log(`Phases that consume "${artifact}":`);
  for (const a of affected) console.log(`  - ${a.phase}  (${a.status})`);
  return 0;
}

function cmdListInputs({ phase, aiDriven }) {
  if (!phase) fail("--phase is required for `list-inputs`");
  const spec = PHASE_INPUTS[phase];
  if (!spec) fail(`unknown phase: ${phase}`);
  const ai = aiDriven ?? false;
  const inputs = spec.filter((e) => !e.aiOnly || ai).map((e) => e.path);
  console.log(JSON.stringify({ phase, ai_driven: ai, inputs }, null, 2));
  return 0;
}

function cmdHelp() {
  console.log(
    [
      "BMAD SDA — Forward Cascade / Drift Detector",
      "",
      "Usage:",
      "  bmad-drift snapshot      --root <path> --feature <slug> --phase <phase> [--ai-driven]",
      "  bmad-drift snapshot-all  --root <path> --feature <slug> [--ai-driven]",
      "  bmad-drift check         --root <path> --feature <slug> [--json]",
      "  bmad-drift impact        --root <path> --feature <slug> --artifact <relative-path> [--json]",
      "  bmad-drift list-inputs   --phase <phase> [--ai-driven]",
      "",
      "Storage: <root>/<artifact_dir>/<feature>/inputs.json",
      "",
      "Exit codes:",
      "  0  fresh / no drift",
      "  1  drift detected (check) or operational error",
      "  2  bad arguments",
    ].join("\n")
  );
  return 0;
}

// ---------- Entry ----------

function main(argv) {
  const flags = parseArgs(argv.slice(2));
  const cmd = flags.args[0];
  switch (cmd) {
    case "help":
    case "-h":
    case "--help":
    case undefined:
      return cmdHelp();
    case "snapshot":
      return cmdSnapshot(flags);
    case "snapshot-all":
      return cmdSnapshotAll(flags);
    case "check":
      return cmdCheck(flags);
    case "impact":
      return cmdImpact(flags);
    case "list-inputs":
      return cmdListInputs(flags);
    default:
      console.error(`Unknown command: ${cmd}\n`);
      cmdHelp();
      return 2;
  }
}

const code = main(process.argv);
process.exit(code ?? 0);
