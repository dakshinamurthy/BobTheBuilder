#!/usr/bin/env python3
"""BoB's event log and digest. See bob/resources/events.md.

  python3 scripts/bob-events.py collect --feature-dir <dir> --repo <owner/name> --pr <n>
  python3 scripts/bob-events.py digest  --feature-dir <dir>

collect appends CI events for one PR to <dir>/events.jsonl, once per check and commit.
digest writes <dir>/digest.md from events.jsonl and progress.yaml.
"""
import argparse, datetime, json, os, subprocess, sys

import yaml

RED = {"FAILURE", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE"}


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")


def read_events(path):
    if not os.path.exists(path):
        return []
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]


def append_events(path, events):
    with open(path, "a") as f:
        for event in events:
            f.write(json.dumps(event) + "\n")


def gh_json(args):
    # gh errors (auth, missing PR) surface as a non-zero exit with gh's own message.
    result = subprocess.run(["gh", *args], capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f"gh {' '.join(args)} failed: {result.stderr.strip()}")
    return json.loads(result.stdout)


def ci_events(pr):
    """One event per finished check on the PR's head commit."""
    sha = pr["headRefOid"][:7]
    events = []
    for check in pr["statusCheckRollup"]:
        conclusion = (check.get("conclusion") or "").upper()
        if not conclusion:
            continue  # still running: it becomes an event once it finishes
        kind = "ci_red" if conclusion in RED else "ci_green"
        name = check.get("name") or check.get("context") or "check"
        events.append({"type": kind, "ref": f"{name}@{sha}", "detail": conclusion, "pr": pr["number"]})
    return events


def collect(args):
    path = os.path.join(args.feature_dir, "events.jsonl")
    pr = gh_json(["pr", "view", str(args.pr), "--repo", args.repo, "--json", "number,headRefOid,statusCheckRollup"])
    seen = {(e["type"], e["ref"]) for e in read_events(path)}
    new = []
    for event in ci_events(pr):
        key = (event["type"], event["ref"])
        if key in seen:
            continue  # the same check runs for push and pull_request; one event is enough
        seen.add(key)
        # Green needs no loop, so it is recorded already ignored (events.md §1).
        new.append(dict(event, at=now(), status="open" if event["type"] == "ci_red" else "ignored"))
    append_events(path, new)
    print(f"{len(new)} new event(s) in {path}")


def load_progress(feature_dir):
    path = os.path.join(feature_dir, "progress.yaml")
    if not os.path.exists(path):
        sys.exit(f"no progress.yaml in {feature_dir}")
    with open(path) as f:
        return yaml.safe_load(f) or {}


def waiting_for_user(progress, events):
    lines = [f"- {e['type']} `{e['ref']}`: {e.get('detail', '')}" for e in events if e.get("status") == "escalated"]
    for loop_id, loop in (progress.get("loops") or {}).items():
        if loop.get("status") == "broken":
            lines.append(f"- loop `{loop_id}` broke: {loop.get('broken_reason')}")
    for entry in progress.get("autonomy_log") or []:
        if entry.get("verdict") == "outside" and not entry.get("answered"):
            lines.append(f"- {entry.get('proposal')}: {'; '.join(entry.get('reasons') or [])}")
    return lines


def edge_calls(progress):
    return [
        f"- {e.get('proposal')} (goal {e.get('goal')}): {'; '.join(e.get('reasons') or [])}"
        for e in progress.get("autonomy_log") or []
        if e.get("verdict") == "edge"
    ]


def resolved_loops(progress):
    lines = []
    for loop_id, loop in (progress.get("loops") or {}).items():
        if loop.get("status") != "closed":
            continue
        hops = ", ".join(f"{h.get('skill')} {h.get('result')}" for h in loop.get("hops") or [])
        lines.append(f"- `{loop_id}` ({loop.get('trigger')}): {hops}")
    return lines


def section(title, lines):
    return [f"## {title}", ""] + (lines or ["None."]) + [""]


def digest(args):
    progress = load_progress(args.feature_dir)
    events = read_events(os.path.join(args.feature_dir, "events.jsonl"))
    slug = (progress.get("feature") or {}).get("slug", os.path.basename(args.feature_dir.rstrip("/")))
    out = [f"# Digest: {slug}", "", f"Written {now()}.", ""]
    out += section("Waiting for you", waiting_for_user(progress, events))
    out += section("Edge calls the agents made", edge_calls(progress))
    out += section("Resolved by the loops", resolved_loops(progress))
    out += section("Open events", [f"- {e['type']} `{e['ref']}`" for e in events if e.get("status") == "open"])
    path = os.path.join(args.feature_dir, "digest.md")
    with open(path, "w") as f:
        f.write("\n".join(out))
    print(f"wrote {path}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    c = sub.add_parser("collect")
    c.add_argument("--feature-dir", required=True)
    c.add_argument("--repo", required=True)
    c.add_argument("--pr", required=True, type=int)
    d = sub.add_parser("digest")
    d.add_argument("--feature-dir", required=True)
    args = parser.parse_args()
    collect(args) if args.command == "collect" else digest(args)


if __name__ == "__main__":
    main()
