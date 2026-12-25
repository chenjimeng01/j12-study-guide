#!/usr/bin/env python3
"""Build the J12 study site from src/guide.md into docs-free static files in ./docs."""
import json, re, html, pathlib, sys
import markdown

ROOT = pathlib.Path(__file__).parent
SRC = (ROOT / "src" / "guide.md").read_text(encoding="utf-8")
OUT = ROOT / "docs"
(OUT / "assets").mkdir(parents=True, exist_ok=True)
(OUT / "data").mkdir(parents=True, exist_ok=True)

md = lambda t: markdown.markdown(t, extensions=["tables", "sane_lists"])

# ---------- split into sections ----------
parts = re.split(r"(?m)^## ", SRC)
sections = {}
for p in parts[1:]:
    title, _, body = p.partition("\n")
    num = int(re.match(r"(\d+)\.", title).group(1))
    sections[num] = (re.sub(r"^\d+\.\s*", "", title).strip(), body.strip())
assert sorted(sections) == list(range(1, 12)), sorted(sections)

LEARN = [
    (1, "plan", "Exam and plan", None),
    (2, "securities", "LO1 Securities", ["debt", "equities", "other"]),
    (3, "markets", "LO2 Markets", ["markets"]),
    (4, "dealing", "LO3 Dealing", ["dealing"]),
    (5, "settlement", "LO4 Settlement", ["settlement"]),
    (6, "behaviour", "LO5 Market behaviour", ["behaviour"]),
    (7, "recommendations", "LO6 Recommendations", ["cases"]),
    (8, "formulas", "Formulas and figures", None),
]
BLOCKS = [
    ("debt", "Debt", 1, 12), ("equities", "Equities", 13, 20),
    ("other", "Other assets and products", 21, 39),
    ("markets", "Markets and regulation", 40, 48), ("dealing", "Dealing", 49, 51),
    ("settlement", "Settlement and custody", 52, 55),
    ("behaviour", "Market behaviour", 56, 60), ("cases", "Case studies", 61, 75),
]

# ---------- exams ----------
def parse_answers(body, paper):
    seg = body.split(f"### Paper {paper}")[1].split("### Paper")[0]
    ans = {}
    for m in re.finditer(r"(?m)^\| (\d+) \| ([A-D]) \| (.*?) \|\s*$", seg):
        ans[int(m.group(1))] = (m.group(2), m.group(3).strip())
    return ans

def parse_paper(body, answers):
    qs, case, case_md, buf = [], None, [], None
    lines = body.split("\n")
    i = 0
    cur = None
    in_case_intro = False
    while i < len(lines):
        ln = lines[i]
        mcase = re.match(r"#### (Case study \d+: .*)", ln)
        mq = re.match(r"\*\*(\d+)\.\*\*\s+(.*)", ln)
        mo = re.match(r"- ([A-D])\. (.*)", ln)
        if mcase:
            case, case_md, in_case_intro = mcase.group(1), [], True
        elif mq:
            in_case_intro = False
            n = int(mq.group(1))
            cur = {"n": n, "q": mq.group(2).strip(), "o": [], "a": answers[n][0], "why": answers[n][1]}
            if case and n >= 61:
                cur["case"] = case
                cur["caseHtml"] = (md("\n".join(case_md).strip())
                                   .replace("<table>", '<div class="tw"><table>').replace("</table>", "</table></div>"))
            qs.append(cur)
        elif mo and cur:
            cur["o"].append(mo.group(2).strip())
        elif in_case_intro:
            case_md.append(ln)
        i += 1
    assert len(qs) == 75, len(qs)
    for q in qs:
        assert len(q["o"]) == 4, q
        q["block"] = next(b[0] for b in BLOCKS if b[2] <= q["n"] <= b[3])
    assert [q["n"] for q in qs] == list(range(1, 76))
    return qs

# Bump this when the mock questions are replaced. Attempts saved in a browser on the old papers
# then stay in the history, marked as an earlier edition, but are not resumed or counted as a best score.
PAPERS_EDITION = 2

ans_body = sections[11][1]
exams = {
    "blocks": [{"id": b[0], "name": b[1], "from": b[2], "to": b[3]} for b in BLOCKS],
    "papers": {
        "1": parse_paper(sections[9][1], parse_answers(ans_body, 1)),
        "2": parse_paper(sections[10][1], parse_answers(ans_body, 2)),
    },
}
(OUT / "data" / "exams.js").write_text("window.J12_EXAMS = " + json.dumps(exams, ensure_ascii=False) + ";\n", encoding="utf-8")

# ---------- flashcards ----------
def table_rows(text, heading):
    seg = text.split(heading)[1]
    seg = re.split(r"(?m)^#{2,4} ", seg)[0]
    rows = []
    for ln in seg.split("\n"):
        if ln.startswith("|") and not re.match(r"\|\s*-", ln):
            rows.append([c.strip().replace("\\[", "[").replace("\\]", "]") for c in ln.strip().strip("|").split("|")])
    return rows[1:]

strip_links = lambda s: re.sub(r"\s*\(?\[([^\]]+)\]\([^)]+\)\)?", "", s).strip()
decks = json.loads((ROOT / "src" / "cards_manual.json").read_text(encoding="utf-8"))
cards = []
for deck, items in decks.items():
    for f, b in items:
        cards.append({"deck": deck, "f": f, "b": b})
s8 = sections[8][1]
for area, measure, formula in table_rows(s8, "### Formulas on one page"):
    cards.append({"deck": "Formulas", "f": f"{measure} ({area if area[:2].isupper() else area.lower()})", "b": formula})
for item, fig in table_rows(s8, "### Tax table figures you will be given (2026/27)"):
    cards.append({"deck": "Figures", "f": item + " (2026/27)", "b": fig})
for item, fig in table_rows(s8, "### Figures not in the tax tables"):
    cards.append({"deck": "Figures", "f": item, "b": strip_links(fig)})
for i, c in enumerate(cards):
    c["id"] = re.sub(r"[^a-z0-9]+", "-", (c["deck"] + "-" + c["f"]).lower())[:70]
assert len({c["id"] for c in cards}) == len(cards), "duplicate card ids"
(OUT / "data" / "cards.js").write_text("window.J12_CARDS = " + json.dumps(cards, ensure_ascii=False) + ";\n", encoding="utf-8")

# ---------- pages ----------
NAV = [("index.html", "Home")] + [(f"{slug}.html", label) for _, slug, label, _ in LEARN] + [
    ("exams.html", "Mock exams"), ("flashcards.html", "Flashcards")]

def page(fname, title, body, scripts=""):
    nav = "".join(
        f'<a href="{h}"{" class=\"on\" aria-current=\"page\"" if h == fname else ""}>{html.escape(l)}</a>'
        for h, l in NAV)
    return f"""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)} · J12 study guide</title>
<meta name="robots" content="noindex">
<link rel="stylesheet" href="assets/style.css">
</head>
<body data-edition="{PAPERS_EDITION}">
<header class="top">
  <a class="brand" href="index.html">J12 <span>Securities advice and dealing</span></a>
  <button class="menu" aria-label="Menu" onclick="document.body.classList.toggle('navopen')">Menu</button>
  <nav>{nav}</nav>
</header>
<main>
{body}
</main>
<footer>Independent study notes for the CII J12 2026/27 syllabus. Not CII material. Progress is saved in this browser only.</footer>
<script src="assets/app.js"></script>
{scripts}
</body>
</html>
"""

def wrap_tables(h):
    return h.replace("<table>", '<div class="tw"><table>').replace("</table>", "</table></div>")

def fix_refs(t):
    t = re.sub(r"Answers are in section 11\.?", "", t)
    return t

def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", html.unescape(re.sub(r"<[^>]+>", "", s)).lower()).strip("-")

def add_ids(h):
    toc = []
    def rep(m):
        lvl, inner = m.group(1), m.group(2)
        sid = slugify(inner)
        if lvl == "3":
            toc.append((sid, re.sub(r"<[^>]+>", "", inner)))
        return f'<h{lvl} id="{sid}">{inner}</h{lvl}>'
    h = re.sub(r"<h([34])>(.*?)</h\1>", rep, h)
    return h, toc

for idx, (num, slug, label, blocks) in enumerate(LEARN):
    title, body = sections[num]
    body_html, toc = add_ids(wrap_tables(md(fix_refs(body))))
    prev = LEARN[idx - 1] if idx else None
    nxt = LEARN[idx + 1] if idx + 1 < len(LEARN) else None
    toc_html = "".join(f'<a href="#{i}">{html.escape(t)}</a>' for i, t in toc)
    quiz = ""
    if blocks:
        names = {b[0]: b for b in BLOCKS}
        links = "".join(
            f'<a class="btn" href="exams.html?block={b}">{names[b][1]} ({(names[b][3]-names[b][2]+1)*2} questions)</a>'
            for b in blocks)
        quiz = f'<section class="callout"><h3>Test this section</h3><p>Practice questions from both papers with instant feedback.</p><div class="row">{links}</div></section>'
    pager = '<div class="pager">' + (
        f'<a href="{prev[1]}.html">&larr; {html.escape(prev[2])}</a>' if prev else "<span></span>") + (
        f'<a href="{nxt[1]}.html">{html.escape(nxt[2])} &rarr;</a>' if nxt else '<a href="exams.html">Mock exams &rarr;</a>') + "</div>"
    content = f"""<div class="layout">
<aside class="toc"><strong>On this page</strong>{toc_html}</aside>
<article class="prose">
<p class="eyebrow">Section {num} of 8</p>
<h1>{html.escape(title)}</h1>
{body_html}
{quiz}
<label class="done"><input type="checkbox" data-done="{slug}"> I have studied this section</label>
{pager}
</article>
</div>"""
    (OUT / f"{slug}.html").write_text(page(f"{slug}.html", label, content), encoding="utf-8")

# home
cards_html = "".join(
    f'<a class="card" href="{slug}.html" data-sec="{slug}"><span class="n">{num}</span><span class="t">{html.escape(sections[num][0])}</span><span class="s" data-status="{slug}"></span></a>'
    for num, slug, label, _ in LEARN)
home = f"""<section class="hero">
<p class="eyebrow">CII J12 · 2026/27 syllabus</p>
<h1>Securities advice and dealing in six days</h1>
<p class="lede">75 multiple choice questions in 2 hours. 39 of them are on the securities themselves. Study a section, test it, then sit both mock papers against the clock.</p>
<div class="row"><a class="btn primary" href="plan.html">Start with the plan</a><a class="btn" href="exams.html">Mock exams</a><a class="btn" href="flashcards.html">Flashcards ({len(cards)})</a></div>
</section>
<section>
<h2>Your progress</h2>
<div class="stats">
  <div><b id="st-sec">0 / 8</b><span>sections studied</span></div>
  <div><b id="st-p1">not sat</b><span>Paper 1 best</span></div>
  <div><b id="st-p2">not sat</b><span>Paper 2 best</span></div>
  <div><b id="st-fc">0 / {len(cards)}</b><span>flashcards known</span></div>
</div>
</section>
<section>
<h2>Study sections</h2>
<div class="grid">{cards_html}</div>
</section>
<section>
<h2>Where the marks are</h2>
<div class="tw"><table><thead><tr><th>Learning outcome</th><th>Questions</th><th>Share</th></tr></thead><tbody>
<tr><td>LO1 Securities: debt 12, equities 8, other products 19</td><td>39</td><td>52%</td></tr>
<tr><td>LO2 Market structure and regulation</td><td>9</td><td>12%</td></tr>
<tr><td>LO3 Dealing principles</td><td>3</td><td>4%</td></tr>
<tr><td>LO4 Clearing, settlement, custody</td><td>4</td><td>5%</td></tr>
<tr><td>LO5 Market behaviour</td><td>5</td><td>7%</td></tr>
<tr><td>LO6 Recommendations (3 case studies)</td><td>15</td><td>20%</td></tr>
</tbody></table></div>
<p class="muted">Pass mark is nominally 65%, about 49 of 75. Each person's progress is stored in their own browser, so two people can use the site independently.</p>
</section>"""
(OUT / "index.html").write_text(page("index.html", "Home", home, '<script>J12.home()</script>'), encoding="utf-8")

exams_html = """<div id="exam-app" class="prose wide"></div>"""
(OUT / "exams.html").write_text(page("exams.html", "Mock exams", exams_html,
    '<script src="data/exams.js"></script><script src="assets/exam.js"></script>'), encoding="utf-8")

fc_html = """<div class="prose wide">
<p class="eyebrow">Quick recall</p>
<h1>Flashcards</h1>
<div id="fc-app"></div>
</div>"""
(OUT / "flashcards.html").write_text(page("flashcards.html", "Flashcards", fc_html,
    '<script src="data/cards.js"></script><script src="assets/cards.js"></script>'), encoding="utf-8")

(OUT / ".nojekyll").write_text("")
print("sections:", len(LEARN), "| questions:", sum(len(v) for v in exams["papers"].values()), "| cards:", len(cards))
