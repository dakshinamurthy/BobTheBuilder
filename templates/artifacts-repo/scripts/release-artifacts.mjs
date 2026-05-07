#!/usr/bin/env node
/**
 * Runs on push to default branch (after PR merge).
 * For each feature directory touched in the diff:
 *   1) Compute next vMAJOR.MINOR.PATCH (default bump = MINOR)
 *   2) Create the annotated tag artifacts/<project>/<feature>/vX.Y.Z
 *   3) Move the lightweight aliases artifacts/<project>/<feature>/latest and
 *      artifacts/<project>/latest
 *   4) Regenerate <project>/.index.json
 *
 * Usage: node release-artifacts.mjs --before <sha> --after <sha>
 */

import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

const args = parseArgs(process.argv.slice(2));
const before = args.before;
const after = args.after;
if (!before || !after) {
  console.error("Usage: release-artifacts.mjs --before <sha> --after <sha>");
  process.exit(2);
}

const diff = run("git", ["diff", "--name-only", `${before}...${after}`])
  .split("\n")
  .filter(Boolean);

// Walk parents to find feature dirs (those containing progress.yaml)
const touched = new Set();
for (const f of diff) {
  let dir = path.dirname(f);
  while (dir && dir !== ".") {
    if (fs.existsSync(path.join(dir, "progress.yaml"))) {
      touched.add(dir);
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
}

if (touched.size === 0) {
  console.log("No feature directories touched — nothing to release.");
  process.exit(0);
}

const projects = new Set();
for (const dir of touched) {
  const parts = dir.split("/");
  // Expect: <project>/<feature-slug>/  — for per_project topology this loop
  // handles single-segment ("<feature>") gracefully too.
  let project, feature;
  if (parts.length >= 2) {
    [project, feature] = parts.slice(-2);
  } else {
    project = "default";
    feature = parts[0];
  }
  console.log(`\n[release] ${project}/${feature}`);

  const next = nextSemver(project, feature, args.bump || "minor");
  const tag = `artifacts/${project}/${feature}/${next}`;
  const aliasFeat = `artifacts/${project}/${feature}/latest`;
  const aliasProj = `artifacts/${project}/latest`;

  run("git", ["tag", "-a", tag, "-m", `Release ${tag}`]);
  run("git", ["tag", "-f", aliasFeat, tag]);
  run("git", ["tag", "-f", aliasProj, tag]);
  console.log(`  tagged ${next}`);

  projects.add(project);
}

// Regenerate manifests
for (const project of projects) {
  const features = listFeaturesForProject(project);
  const manifest = {
    project,
    updated_at: new Date().toISOString(),
    features: {},
  };
  for (const feature of features) {
    const tags = run("git", [
      "tag",
      "-l",
      `artifacts/${project}/${feature}/v*`,
      "--sort=-v:refname",
    ])
      .split("\n")
      .filter(Boolean);
    const latestTag = tags[0] || null;
    let merged_at = null;
    if (latestTag) {
      const ts = run("git", ["log", "-1", "--format=%cI", latestTag]).trim();
      merged_at = ts || null;
    }
    manifest.features[feature] = {
      latest: latestTag ? latestTag.split("/").pop() : null,
      latest_sha: latestTag
        ? run("git", ["rev-parse", "--short", latestTag]).trim()
        : null,
      merged_at,
      history: tags
        .reverse()
        .map((t) => ({ version: t.split("/").pop() })),
    };
  }
  const manifestPath = projectExists(project)
    ? path.join(project, ".index.json")
    : ".index.json";
  fs.mkdirSync(path.dirname(manifestPath) || ".", { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  run("git", ["add", manifestPath]);
}

const status = run("git", ["status", "--porcelain"]);
if (status.trim()) {
  run("git", ["commit", "-m", "chore: regenerate artifact manifests [skip ci]"]);
  console.log("\nManifest commit created.");
} else {
  console.log("\nNo manifest changes to commit.");
}

// ──────────────────────────────────────────────────────────────────────────────
function nextSemver(project, feature, bump) {
  const tagsR = spawnSync(
    "git",
    [
      "tag",
      "-l",
      `artifacts/${project}/${feature}/v*`,
      "--sort=-v:refname",
    ],
    { encoding: "utf8" }
  );
  const tags = (tagsR.stdout || "").split("\n").filter(Boolean);
  if (tags.length === 0) return "v1.0.0";
  const top = tags[0];
  const m = top.match(/v(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return "v1.0.0";
  let [_, maj, min, pat] = m.map(Number);
  if (bump === "major") {
    maj++;
    min = 0;
    pat = 0;
  } else if (bump === "patch") {
    pat++;
  } else {
    min++;
    pat = 0;
  }
  return `v${maj}.${min}.${pat}`;
}

function listFeaturesForProject(project) {
  if (!projectExists(project)) {
    // per_project topology — feature dirs at root
    return fs
      .readdirSync(".", { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "scripts" && d.name !== "node_modules")
      .map((d) => d.name);
  }
  return fs
    .readdirSync(project, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name);
}

function projectExists(project) {
  return fs.existsSync(project) && fs.statSync(project).isDirectory();
}

function parseArgs(argv) {
  const out = {};
  for (const a of argv) {
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq === -1) {
        const key = a.slice(2);
        const next = argv[argv.indexOf(a) + 1];
        if (next && !next.startsWith("--")) out[key] = next;
        else out[key] = true;
      } else {
        out[a.slice(2, eq)] = a.slice(eq + 1);
      }
    }
  }
  return out;
}

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { encoding: "utf8" });
  if (r.status !== 0) {
    console.error(`${cmd} ${argv.join(" ")} failed: ${r.stderr}`);
    process.exit(1);
  }
  return r.stdout;
}
