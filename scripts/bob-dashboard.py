#!/usr/bin/env python3
"""BoB's project dashboard: stage progress per feature, retros, and token use. See bob/resources/dashboard.md.

  python3 scripts/bob-dashboard.py --project ~/Commonplace [--project …] [--sessions ~/.claude/projects] --out dashboard.html

Reads each project's .sdlc/*/progress.yaml and retro.md, and Claude Code's session logs (one JSON
line per message, with token usage). Writes one self-contained HTML page: no server, no library.
"""
import argparse, glob, html, json, os, sys
from collections import Counter, defaultdict

import yaml

PHASES = ["prototype", "spec", "design", "security", "plan", "build", "verify", "review"]
DONE = {"completed", "done"}


# ---------- stages ----------

def read_features(project):
    """One entry per .sdlc/<feature>/, with its phases, tasks and retro, or the reason it can't be read."""
    features = []
    for path in sorted(glob.glob(os.path.join(project, ".sdlc", "*", "progress.yaml"))):
        folder = os.path.dirname(path)
        entry = {"name": os.path.basename(folder), "retro": read_retro(folder)}
        try:
            with open(path) as f:
                progress = yaml.safe_load(f) or {}
        except yaml.YAMLError as error:
            # A broken record is itself something a manager should see, so it is shown, not skipped.
            entry["error"] = f"progress.yaml is not valid YAML (line {getattr(error, 'problem_mark', None) and error.problem_mark.line + 1})"
            features.append(entry)
            continue
        entry.update(summarise(progress))
        features.append(entry)
    return features


def summarise(progress):
    phases = progress.get("phases") or {}
    statuses = {name: (phases.get(name) or {}).get("status", "—") for name in PHASES if name in phases}
    tasks = ((phases.get("build") or {}).get("tasks")) or {}
    done = sum(1 for t in tasks.values() if isinstance(t, dict) and t.get("status") in DONE)
    log = progress.get("autonomy_log") or []
    agent_calls = sum(1 for e in log if isinstance(e, dict) and e.get("by") == "agent")
    return {"statuses": statuses, "tasks": (done, len(tasks)), "agent_calls": agent_calls, "mode": ((progress.get("autonomy") or {}).get("mode", "—"))}


def read_retro(folder):
    path = os.path.join(folder, "retro.md")
    if not os.path.exists(path):
        return None
    with open(path) as f:
        lines = [line.strip("- ").strip() for line in f if line.startswith("- ")]
    return lines[:3]


# ---------- tokens ----------

def read_sessions(sessions_dir, cwd_prefixes):
    """Token totals per session from Claude Code's logs, for sessions whose working folder matches."""
    sessions = {}
    for path in glob.glob(os.path.join(sessions_dir, "*", "*.jsonl")):
        totals = scan_session(path, cwd_prefixes)
        if totals:
            sessions[os.path.basename(path)[:8]] = totals
    return sessions


def scan_session(path, cwd_prefixes):
    usage, tools, results, first, last, matched = Counter(), Counter(), Counter(), None, None, False
    names = {}
    with open(path) as f:
        for line in f:
            try:
                entry = json.loads(line)
            except json.JSONDecodeError:
                continue  # a half-written last line while the session is live
            matched = matched or any((entry.get("cwd") or "").startswith(p) for p in cwd_prefixes)
            stamp = entry.get("timestamp")
            first, last = first or stamp, stamp or last
            count_entry(entry, usage, tools, results, names)
    if not matched or not usage:
        return None
    return {"usage": usage, "tools": tools, "results": results, "first": first, "last": last}


def count_entry(entry, usage, tools, results, names):
    message = entry.get("message") or {}
    if message.get("usage"):
        usage["turns"] += 1  # one model call; each re-reads the whole context so far
    for key, value in (message.get("usage") or {}).items():
        if isinstance(value, int):
            usage[key] += value
    for block in message.get("content") or []:
        if not isinstance(block, dict):
            continue
        if block.get("type") == "tool_use":
            names[block.get("id")] = block.get("name", "?")
            tools[block.get("name", "?")] += 1
        elif block.get("type") == "tool_result":
            # What a tool sent back is read in on every later turn, so its size is the cost driver.
            results[names.get(block.get("tool_use_id"), "?")] += len(json.dumps(block.get("content")))


def advice(totals):
    """Plain suggestions from the numbers, each tied to the evidence that triggers it."""
    u, tips = totals["usage"], []
    read, created = u["cache_read_input_tokens"], u["cache_creation_input_tokens"]
    turns = max(u["turns"], 1)
    if read > 0.9 * total(totals):
        tips.append(f"{read / total(totals):.0%} of tokens are the conversation re-read: {turns:,} model calls averaging {read // turns:,} tokens of context each. Start a new session per feature or iteration; hand off through the feature folder.")
    if created and created > read * 0.25:
        tips.append(f"Cache writes are {created / max(read, 1):.0%} of cache reads: long or restarted sessions rebuild context. One session per feature keeps the cache warm.")
    shots = totals["tools"].get("mcp__Claude_Browser__computer", 0) + totals["tools"].get("mcp__Claude_Browser__browser_batch", 0)
    if shots > 40:
        tips.append(f"{shots} browser screen actions: prefer page text and DOM checks; screenshots only on request (economy.md).")
    biggest = totals["results"].most_common(3)
    if biggest:
        tips.append("Largest tool output: " + ", ".join(f"{name} {size / 1e6:.1f} MB" for name, size in biggest) + ". Trim output (tail, grep) before it enters context.")
    return tips


# ---------- page ----------

def render(projects, sessions):
    parts = [PAGE_HEAD]
    for project, features in projects.items():
        parts.append(f"<h2>{esc(os.path.basename(project.rstrip('/')))}</h2>")
        parts.append(stage_table(features))
    parts.append("<h2>Token use</h2>" + token_table(sessions))
    for sid, totals in sorted(sessions.items(), key=lambda kv: -total(kv[1])):
        tips = advice(totals)
        if tips:
            parts.append(f"<h3>Session {esc(sid)}: how to spend less</h3><ul>" + "".join(f"<li>{esc(t)}</li>" for t in tips) + "</ul>")
    return "\n".join(parts) + "</main></body></html>"


def stage_table(features):
    head = "<tr><th>Feature</th>" + "".join(f"<th>{p}</th>" for p in PHASES) + "<th>Tasks</th><th>Agent calls</th><th>Retro</th></tr>"
    rows = []
    for f in features:
        if "error" in f:
            rows.append(f"<tr><td>{esc(f['name'])}</td><td colspan='{len(PHASES) + 3}' class='bad'>{esc(f['error'])}</td></tr>")
            continue
        cells = "".join(f"<td class='{css(f['statuses'].get(p))}'>{esc(f['statuses'].get(p, ''))}</td>" for p in PHASES)
        done, count = f["tasks"]
        retro = "<br>".join(esc(x) for x in f["retro"]) if f["retro"] else "<span class='muted'>none yet</span>"
        rows.append(f"<tr><td>{esc(f['name'])}<br><span class='muted'>{esc(f['mode'])} mode</span></td>{cells}<td>{done}/{count}</td><td>{f['agent_calls']}</td><td>{retro}</td></tr>")
    return f"<table>{head}{''.join(rows)}</table>"


def token_table(sessions):
    head = "<tr><th>Session</th><th>From</th><th>To</th><th>Model calls</th><th>Avg context</th><th>Output</th><th>Fresh input</th><th>Cache written</th><th>Cache read</th><th>Total</th></tr>"
    rows = []
    for sid, t in sorted(sessions.items(), key=lambda kv: -total(kv[1])):
        u = t["usage"]
        calls = max(u["turns"], 1)
        rows.append(f"<tr><td>{esc(sid)}</td><td>{esc((t['first'] or '')[:10])}</td><td>{esc((t['last'] or '')[:10])}</td><td>{u['turns']:,}</td><td>{u['cache_read_input_tokens'] // calls:,}</td>"
                    f"<td>{u['output_tokens']:,}</td><td>{u['input_tokens']:,}</td><td>{u['cache_creation_input_tokens']:,}</td><td>{u['cache_read_input_tokens']:,}</td><td><b>{total(t):,}</b></td></tr>")
    return f"<table>{head}{''.join(rows)}</table>"


def total(t):
    u = t["usage"]
    return u["output_tokens"] + u["input_tokens"] + u["cache_creation_input_tokens"] + u["cache_read_input_tokens"]


def css(status):
    if status in DONE:
        return "ok"
    return {"in_progress": "wip", "deferred": "muted", "blocked": "bad", "awaiting_ci": "wip", "awaiting_approval": "wip"}.get(status, "")


def esc(text):
    return html.escape(str(text))


PAGE_HEAD = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>BoB project dashboard</title><style>
:root{--bg:#f7f8f5;--card:#fff;--text:#202923;--muted:#526158;--line:#d7e0d8;--ok:#e5f2eb;--wip:#fff6df;--bad:#fde8e8}
@media (prefers-color-scheme:dark){:root{--bg:#0B0D10;--card:#171A20;--text:#F4F6FA;--muted:#B2BAC8;--line:#373737;--ok:#18352a;--wip:#3a3214;--bad:#3d1c1c}}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,sans-serif}main{max-width:72rem;margin:0 auto;padding:1.5rem 1rem}
table{width:100%;border-collapse:collapse;background:var(--card);margin-bottom:1.5rem;font-size:.9rem}th,td{border:1px solid var(--line);padding:.4rem .5rem;text-align:left;vertical-align:top}
th{background:var(--line)}.ok{background:var(--ok)}.wip{background:var(--wip)}.bad{background:var(--bad)}.muted{color:var(--muted)}
h2{margin-top:2rem}h3{font-size:1rem;margin-bottom:.25rem}
@media (max-width:40rem){table{display:block;overflow-x:auto}}
</style></head><body><main><h1>BoB project dashboard</h1>"""


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--project", action="append", required=True, help="a project folder with .sdlc/; repeatable")
    parser.add_argument("--sessions", default=os.path.expanduser("~/.claude/projects"), help="Claude Code's session logs")
    parser.add_argument("--session-cwd", action="append", default=[], help="also count sessions started in this folder; repeatable")
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    projects = {p: read_features(os.path.expanduser(p)) for p in args.project}
    prefixes = [os.path.expanduser(p) for p in args.project + args.session_cwd]
    sessions = read_sessions(args.sessions, prefixes)
    with open(args.out, "w") as f:
        f.write(render(projects, sessions))
    print(f"wrote {args.out}: {sum(len(v) for v in projects.values())} features, {len(sessions)} sessions")


if __name__ == "__main__":
    main()
