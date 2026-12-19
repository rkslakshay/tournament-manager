"""Build catalogue.json from public articles: python research/collect.py

For every competition in competitions.txt, fetches the current English Wikipedia article and records
structured facts: the infobox fields, the official website, and which competition structures the
article mentions in its introduction and its format sections. No article text is stored, only the
short keyword that triggered each tag. These tags are MACHINE-READ and unreviewed; the rules checked
by hand against official documents are in official.json.
"""
import json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).parent
API = "https://en.wikipedia.org/w/api.php"
AGENT = {"User-Agent": "PodiumResearch/1.0 (one-off research script)"}
SECTIONS = re.compile(r"format|competition|structure|rules|qualif|system|tournament|play-?off|overview|scoring|points|seeding|draw|regular season|schedule|season", re.I)
SKIP = re.compile(r"history|winners|champions|records|statistic|media|broadcast|sponsor|references|external|see also|clubs|stadi|attendance|notes|prize|controvers|results|top scorers|honou?rs", re.I)

# tag: pattern. Deliberately narrow: a missed tag is better than a wrong one.
TAGS = {
    "round-robin": r"round[- ]robin|all[- ]play[- ]all|plays? (?:each|every) other",
    "double-round-robin": r"double[- ]round[- ]robin|plays? (?:each|every|all) (?:of the )?(?:other|others)[^.]{0,40}twice|home[- ]and[- ]away basis|once at home and once away",
    "groups": r"\bgroup stage|\bgroups of (?:three|four|five|six|seven|eight|\d)|\bpools? of (?:three|four|five|six|\d)|pool stage|preliminary pools?",
    "league-phase": r"league phase",
    "conferences-divisions": r"(?:two|three|four|six|eight) (?:conferences|divisions)|eastern conference",
    "knockout": r"knock-?out|single[- ]elimination|elimination (?:stage|bracket|round)|straight elimination",
    "double-elimination": r"double[- ]elimination|lower bracket|losers'? bracket",
    "swiss": r"swiss[- ](?:system|stage|format|style|model)|\bswiss\b rounds",
    "page-playoff": r"page play-?off|eliminator|qualifier 1",
    "stepladder": r"step-?ladder",
    "playoffs": r"play-?offs?",
    "two-legged": r"two[- ]legg?ed|two legs|home[- ]and[- ]away (?:ties|series)|on aggregate|aggregate score",
    "best-of-series": r"best[- ]of[- ](?:three|five|seven|nine|\d+)",
    "extra-time": r"extra[- ]time|overtime",
    "shootout": r"penalty shoot-?out|shoot-?out|super over",
    "promotion-relegation": r"relegat|promot(?:ed|ion)",
    "qualifying-rounds": r"qualifying (?:round|stage|tournament|competition|phase)|preliminary round|play-?in",
    "seeding": r"\bseed(?:s|ed|ing)\b",
    "pots-draw": r"\bpots?\b",
    "random-draw": r"\bdraw(?:n)? (?:at random|is made|was made|takes place|ceremony)|random(?:ly)? draw",
    "protected-draw": r"(?:same (?:confederation|association|country|nation|club|group)[^.]{0,60}(?:cannot|not|avoid)|(?:cannot|not|avoid)[^.]{0,60}same (?:confederation|association|country|nation|club|group))",
    "byes": r"\bbyes?\b",
    "split-season": r"championship (?:round|group|play-?off group)|top (?:six|eight|half)[^.]{0,40}(?:split|bottom)|\bsplit\b[^.]{0,30}(?:season|league|format)|apertura",
    "head-to-head": r"head[- ]to[- ]head",
    "goal-difference": r"goal difference|points? difference|net run rate|run differential|goal average|point differential",
    "bonus-points": r"bonus points?",
    "away-goals": r"away goals",
    "third-place-match": r"third[- ]place (?:match|game|play-?off)|bronze medal (?:match|game)",
    "salary-draft": r"salary cap|\bdraft\b",
    "points-ranking": r"points (?:are )?(?:awarded|system|table|scale)[^.]{0,60}(?:race|event|finish|position)|overall (?:title|classification|standings)",
}
TAGS = {k: re.compile(v, re.I) for k, v in TAGS.items()}


def call(params):
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": 2})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as r:
                return json.load(r)
        except Exception as error:  # transient network trouble or rate limiting
            print("retry", attempt, error, file=sys.stderr)
            time.sleep(5 * (attempt + 1))
    raise SystemExit("The API did not answer")


def plain(text):
    text = re.sub(r"<ref[^>/]*/>|<ref.*?</ref>|<!--.*?-->", " ", text, flags=re.S)
    for _ in range(4):
        text = re.sub(r"\{\{(?:ubl|plainlist|flatlist|unbulleted list|hlist|nowrap|small)\|([^{}]*)\}\}", r"\1", text, flags=re.I | re.S)
        text = re.sub(r"\{\{[^{}]*\}\}", " ", text)
    text = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]", r"\1", text)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text.replace("'''", "").replace("''", "")).strip(" *|")


def infobox(text):
    start = re.search(r"\{\{\s*Infobox[^\n|]*", text, re.I)
    if not start:
        return {}
    depth, end = 0, len(text)
    for token in re.finditer(r"\{\{|\}\}", text[start.start():]):
        depth += 1 if token.group() == "{{" else -1
        if depth == 0:
            end = start.start() + token.end()
            break
    fields = {}
    for m in re.finditer(r"^\s*\|\s*([\w ]+?)\s*=(.*?)(?=^\s*\|\s*[\w ]+?\s*=|\Z)", text[start.start():end], re.S | re.M):
        fields[m.group(1).strip().lower()] = m.group(2).strip()
    return fields


def first(fields, *names):
    for n in names:
        if fields.get(n):
            value = plain(fields[n])
            if value:
                return value[:120]
    return None


def number(value):
    m = re.search(r"\d+", value or "")
    return int(m.group()) if m and 1 < int(m.group()) < 1000 else None


def relevant(text):
    """Introduction plus the sections about how the competition works."""
    parts = re.split(r"^==\s*([^=].*?)\s*==\s*$", text, flags=re.M)
    chosen = [re.sub(r"\{\{\s*Infobox.*?\n\}\}", " ", parts[0], flags=re.S)]
    for title, body in zip(parts[1::2], parts[2::2]):
        if SECTIONS.search(title) and not SKIP.search(title):
            chosen.append(body)
    return plain("\n".join(chosen))


def website(fields):
    raw = " ".join(fields.get(k, "") for k in ("website", "url", "site", "official website", "web"))
    m = re.search(r"https?://[^\s|}\]<]+|(?:www\.)[^\s|}\]<]+|\{\{(?:URL|official URL|official website)\|([^|}]+)", raw, re.I)
    if not m:
        return None
    url = (m.group(1) or m.group()).strip()
    return url if url.startswith("http") else f"https://{url}"


def edition_title(fields):
    """The article about the current or latest edition, where formats are usually described."""
    for key in ("current", "current_season", "current season", "season", "currentseason", "most_recent", "last", "last season", "current_champions"):
        m = re.search(r"\[\[([^\]|#]*\d{4}[^\]|#]*)", fields.get(key, "")) or re.search(r"^\s*(\d{4}[^|{}\[\]<]{6,80})\s*$", fields.get(key, ""))
        if m:
            return m.group(1).strip()
    return None


GENERIC = set("the and of men women league cup championship championships world season national international tournament pro open masters grand prix series super premier".split())


def recent_link(name, text):
    """The newest `[[2026 Some Cup]]`-style link that clearly names the same competition."""
    words = {w for w in re.findall(r"[^\W\d_]{3,}", name.lower()) if w not in GENERIC}
    initials = "".join(w[0] for w in re.findall(r"[A-Z][\w']*", name))
    links = [
        link
        for link in re.findall(r"\[\[((?:202[4-6])(?:[–-]\d\d)? [^\]|#]{3,70})(?:\|[^\]]*)?\]\]", text)
        if words & set(re.findall(r"[^\W\d_]{3,}", link.lower()))
        or (len(initials) >= 3 and re.search(rf"\b{re.escape(initials)}\b", link))
    ]
    return max(links, default=None, key=lambda t: (t[:4], -links.index(t)))


def add_editions(entries):
    """Second pass: facts from the current edition's article fill what the main one lacks."""
    todo = [e for e in entries if e["_edition"]]
    for i in range(0, len(todo), 20):
        batch = todo[i : i + 20]
        data = call({"action": "query", "prop": "revisions", "rvprop": "ids|content", "rvslots": "main",
                     "redirects": 1, "titles": "|".join(sorted({e["_edition"] for e in batch}))})["query"]
        alias = {n["from"]: n["to"] for n in data.get("normalized", []) + data.get("redirects", [])}
        pages = {p["title"]: p for p in data["pages"]}
        for e in batch:
            target = e["_edition"]
            while target in alias:
                target = alias[target]
            page = pages.get(target)
            if not page or "revisions" not in page or target == e["name"]:
                continue
            rev = page["revisions"][0]
            text = rev["slots"]["main"]["content"]
            box = infobox(text)
            e["teams"] = e["teams"] or number(first(box, "teams", "num_teams", "number of teams", "no_of_teams", "no. of teams", "participants"))
            e["format"] = e["format"] or first(box, "format", "tournament format", "tournament_format", "competition format")
            body = relevant(text)
            for tag, pattern in TAGS.items():
                m = pattern.search(body)
                if m:
                    e["structures"].setdefault(tag, m.group()[:40].lower())
            e["edition"] = f"https://en.wikipedia.org/w/index.php?title={urllib.parse.quote(target.replace(' ', '_'))}&oldid={rev['revid']}"
        print("editions", i + len(batch), "of", len(todo), file=sys.stderr)
        time.sleep(2)


def main():
    wanted = []
    for line in (HERE / "competitions.txt").read_text(encoding="utf8").splitlines():
        if line.strip() and not line.startswith("#"):
            sport, titles = line.split(":", 1)
            wanted += [(sport.strip(), t.strip()) for t in titles.split(";") if t.strip()]
    entries, missing, seen = [], [], set()
    for i in range(0, len(wanted), 20):
        batch = wanted[i : i + 20]
        data = call({"action": "query", "prop": "revisions", "rvprop": "ids|timestamp|content", "rvslots": "main",
                     "redirects": 1, "titles": "|".join(t for _, t in batch)})["query"]
        alias = {n["from"]: n["to"] for n in data.get("normalized", []) + data.get("redirects", [])}
        pages = {p["title"]: p for p in data["pages"]}
        for sport, title in batch:
            target = title
            while target in alias:
                target = alias[target]
            page = pages.get(target)
            if not page or "revisions" not in page:
                missing.append(title)
                continue
            if page["pageid"] in seen:
                continue
            rev = page["revisions"][0]
            text = rev["slots"]["main"]["content"]
            if re.search(r"\{\{\s*(?:disambiguation|disambig|hndis|sportsdis)", text, re.I):
                missing.append(title)
                continue
            seen.add(page["pageid"])
            box = infobox(text)
            body = relevant(text)
            tags = {}
            for tag, pattern in TAGS.items():
                m = pattern.search(body)
                if m:
                    tags[tag] = m.group()[:40].lower()
            entries.append({
                "name": target, "sport": sport,
                "region": first(box, "country", "countries", "region", "confed", "continent", "nation", "location"),
                "teams": number(first(box, "teams", "number of teams", "no. of teams", "num_teams", "no_teams", "participants")),
                "format": first(box, "format", "tournament format", "tournament_format", "competition format"),
                "promotion": first(box, "promotion"), "relegation": first(box, "relegation"),
                "structures": tags,
                "website": website(box),
                "source": f"https://en.wikipedia.org/w/index.php?title={urllib.parse.quote(target.replace(' ', '_'))}&oldid={rev['revid']}",
                "revised": rev["timestamp"][:10],
                "_edition": edition_title(box) or recent_link(target, text),
            })
        print(len(entries), "found", len(missing), "missing", file=sys.stderr)
        time.sleep(1)
    add_editions(entries)
    for e in entries:
        del e["_edition"]
    (HERE / "catalogue.json").write_text(json.dumps(entries, ensure_ascii=False, indent=1) + "\n", encoding="utf8", newline="\n")
    print("MISSING:", "; ".join(missing))


main()
