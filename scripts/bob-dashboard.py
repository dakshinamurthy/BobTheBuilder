#!/usr/bin/env python3
"""BoB's project dashboard: a leadership summary, each feature's flow and leaks, retros, and token use.

  python3 scripts/bob-dashboard.py --project ~/Commonplace [--project …] [--sessions ~/.claude/projects] --out dashboard.html

Reads each project's .sdlc/*/progress.yaml and retro.md (fields: bob/resources/metrics.md) and Claude
Code's session logs. Writes one self-contained HTML page: no server, no library. See bob/resources/dashboard.md.
"""
import argparse
import html
import os
import statistics
from collections import Counter
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bob_records import PHASES, read_features  # noqa: E402
from bob_sessions import advice, read_sessions, tokens_per_feature, total  # noqa: E402

# A leak is flagged when a feature passes one of these; the reasons are in dashboard.md.
LEAKS = {"rework": 3, "waivers": 2, "overridden": 1, "escaped": 1}


# ---------- leadership summary ----------

def summary(features, charged):
    readable = [f for f in features if "error" not in f]
    shipped = [f for f in readable if f["outcome"] == "shipped"]
    leads = [f["lead_days"] for f in shipped if f["lead_days"] is not None]
    agent = sum(f["gates"]["agent"] for f in readable)
    waits = [f["gates"]["wait_days"] for f in readable if f["gates"]["wait_days"] is not None]
    open_actions = sum((f["retro"] or {}).get("open_actions", 0) for f in features)
    return [
        ("Shipped · thrown away · in progress", f"{len(shipped)} · {count(readable, 'thrown_away')} · {count(readable, 'in_progress')}"),
        ("Median lead time, shipped", f"{statistics.median(leads):.1f} days" if leads else "—"),
        ("Tokens per shipped feature", f"{sum(charged[f['name']] for f in shipped) / len(shipped) / 1e6:,.0f} M" if shipped else "—"),
        ("Escaped defects", str(sum(f["escaped"] for f in readable))),
        ("Waiting on people", f"{sum(waits):.1f} days" if waits else "—"),
        ("Agent calls the user reversed", f"{sum(f['gates']['overridden'] for f in readable)} of {agent}"),
        ("Retro actions not landed", str(open_actions)),
    ]


def count(features, outcome):
    return sum(1 for f in features if f["outcome"] == outcome)


def summary_strip(features, charged):
    tiles = "".join(f"<div class='tile'><b>{esc(value)}</b><span>{esc(label)}</span></div>" for label, value in summary(features, charged))
    return f"<div class='strip'>{tiles}</div>"


# ---------- flow ----------

def flow_table(features, charged):
    head = "<tr><th>Feature</th><th>Phases</th><th>Lead time</th><th>Waiting on people</th><th>Rework</th><th>DoD waived</th><th>Reversed</th><th>Escaped</th><th>Tokens</th></tr>"
    rows = [flow_row(f, charged) for f in features]
    return f"<table>{head}{''.join(rows)}</table>"


def flow_row(f, charged):
    if "error" in f:
        return f"<tr><td>{esc(f['name'])}</td><td colspan='8' class='bad'>{esc(f['error'])}</td></tr>"
    g = f["gates"]
    leaks = {"rework": f["rework"], "waivers": f["waivers"], "overridden": g["overridden"], "escaped": f["escaped"]}
    cells = "".join(f"<td class='{'leak' if value >= LEAKS[key] else ''}'>{value}</td>" for key, value in leaks.items())
    name = f"{esc(f['name'])}<br><span class='muted'>{esc(f['lane'])} lane · {esc(f['outcome'].replace('_', ' '))}</span>"
    tokens = f"{charged[f['name']] / 1e6:,.0f} M" if charged[f["name"]] else "—"
    return f"<tr><td>{name}</td><td>{phase_bar(f)}</td><td>{days(f['lead_days'])}</td><td>{days(g['wait_days'])}</td>{cells}<td>{tokens}</td></tr>"


def phase_bar(f):
    """One segment per phase that ran, sized by its duration when both timestamps exist, else equal."""
    ran = [p for p in PHASES if p in f["statuses"]]
    known = [f["durations"][p] for p in ran if f["durations"][p]]
    fallback = (sum(known) / len(known)) if known else 1
    segments = []
    for p in ran:
        width = f["durations"][p] or fallback
        status = f["statuses"][p]
        tip = f"{p}: {status}" + (f", {days(f['durations'][p])}" if f["durations"][p] else "")
        segments.append(f"<span class='seg {css(status)}' style='flex:{width:.3f}' title='{esc(tip)}'>{esc(p[:4])}</span>")
    return f"<div class='bar'>{''.join(segments)}</div>"


def days(value):
    return "—" if value is None else f"{value:.1f} d"


def css(status):
    if status in {"completed", "done"}:
        return "ok"
    return {"in_progress": "wip", "deferred": "muted", "blocked": "bad", "skipped": "muted"}.get(status, "wip")


# ---------- retros and tokens ----------

def retro_list(features):
    items = []
    for f in features:
        retro = f.get("retro")
        if not retro:
            items.append(f"<li><b>{esc(f['name'])}</b>: <span class='muted'>no retro yet</span></li>")
            continue
        findings = "; ".join(esc(x) for x in retro["findings"])
        items.append(f"<li><b>{esc(f['name'])}</b> ({retro['open_actions']} actions not landed): {findings}</li>")
    return f"<ul>{''.join(items)}</ul>"


def token_table(sessions):
    head = "<tr><th>Session</th><th>From</th><th>To</th><th>Features</th><th>Model calls</th><th>Avg context</th><th>Output</th><th>Cache read</th><th>Total</th></tr>"
    rows = []
    for sid, t in sorted(sessions.items(), key=lambda kv: -total(kv[1])):
        u, calls = t["usage"], max(t["usage"]["turns"], 1)
        rows.append(f"<tr><td>{esc(sid)}</td><td>{esc((t['first'] or '')[:10])}</td><td>{esc((t['last'] or '')[:10])}</td><td>{esc(', '.join(t['features']) or '—')}</td>"
                    f"<td>{u['turns']:,}</td><td>{u['cache_read_input_tokens'] // calls:,}</td><td>{u['output_tokens']:,}</td><td>{u['cache_read_input_tokens']:,}</td><td><b>{total(t):,}</b></td></tr>")
    return f"<table>{head}{''.join(rows)}</table>"


def render(projects, sessions):
    parts = [PAGE_HEAD]
    for project, features in projects.items():
        charged = tokens_per_feature([f for f in features if "error" not in f], sessions)
        parts += [f"<h2>{esc(os.path.basename(project.rstrip('/')))}</h2>", summary_strip(features, charged),
                  "<h3>Flow and leaks</h3>", flow_table(features, charged), "<h3>Retros</h3>", retro_list(features)]
    parts.append("<h2>Token use per session</h2>" + token_table(sessions))
    for sid, totals in sorted(sessions.items(), key=lambda kv: -total(kv[1])):
        tips = advice(totals)
        if tips:
            parts.append(f"<h3>Session {esc(sid)}: how to spend less</h3><ul>" + "".join(f"<li>{esc(t)}</li>" for t in tips) + "</ul>")
    return "\n".join(parts) + "</main></body></html>"


def esc(text):
    return html.escape(str(text))


PAGE_HEAD = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>BoB project dashboard</title><style>
:root{--bg:#F7F8F5;--card:#fff;--text:#202923;--muted:#526158;--line:#d7e0d8;--band:#DAEADF;--ok:#cfe6d8;--wip:#fff0c2;--bad:#fde8e8;--leak:#f8d0c8}
@media (prefers-color-scheme:dark){:root{--bg:#0B0D10;--card:#171A20;--text:#F4F6FA;--muted:#B2BAC8;--line:#373737;--band:#1f3a2e;--ok:#24513d;--wip:#5a4a14;--bad:#4d1f1f;--leak:#6b2a20}}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 Inter,"Source Sans 3",system-ui,sans-serif}main{max-width:76rem;margin:0 auto;padding:1.5rem 1rem}
h1{background:var(--band);margin:-1.5rem -1rem 1rem;padding:1rem}h2{margin-top:2rem}h3{font-size:1rem;margin:1.25rem 0 .4rem}
.strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.75rem}
.tile{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:.75rem 1rem;display:flex;flex-direction:column}.tile b{font-size:1.4rem}.tile span{color:var(--muted);font-size:.85rem}
table{width:100%;border-collapse:collapse;background:var(--card);font-size:.9rem}th,td{border:1px solid var(--line);padding:.4rem .5rem;text-align:left;vertical-align:top}th{background:var(--band)}
.bar{display:flex;min-width:16rem;gap:2px}.seg{font-size:.7rem;padding:.15rem .25rem;border-radius:4px;overflow:hidden;white-space:nowrap}
.ok{background:var(--ok)}.wip{background:var(--wip)}.bad{background:var(--bad)}.leak{background:var(--leak);font-weight:600}.muted{color:var(--muted)}.seg.muted{background:var(--line)}
@media (max-width:48rem){table{display:block;overflow-x:auto}}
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
    known = {f["name"] for features in projects.values() for f in features}
    for totals in sessions.values():
        # Paths like .sdlc/<feature>/ in BoB's own docs are not features; keep only real ones.
        totals["features"] = Counter({k: v for k, v in totals["features"].items() if k in known})
    with open(args.out, "w") as f:
        f.write(render(projects, sessions))
    print(f"wrote {args.out}: {sum(len(v) for v in projects.values())} features, {len(sessions)} sessions")


if __name__ == "__main__":
    main()
