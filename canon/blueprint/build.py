import json, os, sys, html
sys.path.insert(0, os.path.dirname(__file__))
from cards import GROUPS, CARDS
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HEADER = """---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: todo/plans/rebuild/blueprint (15 December page)
superseded_by: none
---

"""
STATUS = {"built": "Built", "look-open": "Built, look to pick", "placeholder": "Built with stand-ins", "not-started": "Not started"}

def screens_of(c):
    out = []
    for s in c["screens"]:
        if s.endswith(".jpg"):  # an exact file, such as screens/already-built/strip-3-garden.jpg
            if os.path.exists(os.path.join(HERE, "screens", s)): out.append(("screens/" + s, "already-built"))
            continue
        for kind in ("desktop", "phone"):
            p = f"screens/{s}-{kind}.jpg"
            if os.path.exists(os.path.join(HERE, p)): out.append((p, kind))
    return out

# ---- markdown for agents ----
md = [HEADER.rstrip("\n"), "", "# The blueprint · version 2 on one page",
"",
"> Front door for anyone building version 2. One card per space: where it sits, what it is for, how it connects, what it looks like now, its status and the next step. Above this file: `canon/why/` and `canon/rulings.md` (they win). Below it: `todo/plans/rebuild/backlog.md` for tickets and `canon/why/totality.md` for the full concept. Edit `canon/blueprint/cards.py` and run `python3 canon/blueprint/build.py`; never edit this file by hand.",
"",
"Adrian's page with the same cards, where he picks looks and checks cards off: see `canon/blueprint/README.md`.",
"",
"## The structure",
"",
"Every page is a door onto one living work, the Resonant Grid. A visitor meets it from outside as a planet slowly being lit; a caretaker meets it from inside as the page of their own piece.",
"",
"```",
"Opening ──▶ All works (infinite grid) ──▶ Piece page ──▶ Room view",
"   │              │  ▲                      │  │           Take-apart",
"   ▼              ▼  │                      ▼  ▼",
"Atlas globe ◀── switch ──▶ grid       Commission (installations · artworks)",
"   │",
"   ├─ Dream board ── Spreading a dream",
"   ├─ Garden (a caretaker feeds their piece) ── glow on the globe",
"   └─ Embers at the studio ── Ignition ── Past caretakers door",
"Studio: The Making · Spaces · Adrian",
"```",
""]
for gid, gname, gline in GROUPS:
    md += [f"## {gname}", "", gline, ""]
    for c in [c for c in CARDS if c["group"] == gid]:
        md += [f"### {c['title']}", "",
               f"- **Where:** `{c['where']}` · **Connects to:** {c['connects']}",
               f"- **Intention:** {c['intent']}"]
        if c["words"]: md.append(f"- **Adrian:** {c['words']}")
        md += [f"- **Rulings:** {c['rulings']}",
               f"- **Status:** {STATUS[c['status']]} · **Next:** {c['next']} · **Owner:** {c['owner']}", ""]
        sc = screens_of(c)
        if sc: md += [" ".join(f"![{c['title']} {k}](blueprint/{p})" for p, k in sc), ""]
        else: md += ["_Screenshot of the preview: not yet taken._", ""]
        if c["looks"]:
            md += ["Looks to pick from (renders, preview only, never shipped):", "",
                   " ".join(f"![{cap}](blueprint/looks/{f}.jpg)" for f, cap in c["looks"]), ""]
open(os.path.join(ROOT, "blueprint.md"), "w").write("\n".join(md))

# ---- the page for Adrian ----
data = []
for c in CARDS:
    d = dict(c); d["screens"] = [p for p, k in screens_of(c)]; d["status_label"] = STATUS[c["status"]]
    d["looks"] = [dict(file=f"looks/{f}.jpg", cap=cap, id=f) for f, cap in c["looks"]]
    data.append(d)
tpl = open(os.path.join(HERE, "page.template.html")).read()
blob = json.dumps(dict(groups=[dict(id=g, name=n, line=l) for g, n, l in GROUPS], cards=data)).replace("<", "\\u003c")
os.makedirs(os.path.join(HERE, "page"), exist_ok=True)
open(os.path.join(HERE, "page", "index.html"), "w").write(tpl.replace("__DATA__", blob))
print("cards", len(CARDS))
