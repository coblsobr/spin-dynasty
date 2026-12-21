#!/usr/bin/env python3
"""Build the Fourth & Forever player database.

Sources (open data from the nflverse project, https://github.com/nflverse):
  * rosters/roster_YYYY.csv   - every team's roster, 1960-2025
  * draft_picks/draft_picks.csv - Pro Bowls / All-Pro / HOF for players drafted 1980+

Ratings = data-driven baseline (tenure with the team in that decade, plus career
honours from the draft table) overridden by hand-curated star ratings in
tools/curated/*.txt.

Usage:
  python3 tools/build_data.py candidates   # write tools/candidates/<FR>.txt for curation
  python3 tools/build_data.py build        # write web/js/data.js
"""
import csv, collections, json, os, re, sys, urllib.request, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RAW = os.environ.get("SD_RAW", os.path.join(HERE, "raw"))
NFLVERSE = "https://github.com/nflverse/nflverse-data/releases/download"
FIRST, LAST = 1960, 2025

GROUPS = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "DB", "ST"]  # as the rosters and tools/curated list them
# What the game drafts: the defensive line splits into ends and tackles, the secondary into corners and safeties.
OUT_GROUPS = ["QB", "RB", "WR", "TE", "OL", "DE", "DT", "LB", "CB", "S", "ST"]
SPLIT = {"DL": ("DE", "DT"), "DB": ("CB", "S")}

FRANCHISES = {
    # code: (nickname, conference, primary, secondary)
    "ARI": ("Cardinals", "NFC", "#97233F", "#FFB612"),
    "ATL": ("Falcons", "NFC", "#A71930", "#101820"),
    "BAL": ("Ravens", "AFC", "#241773", "#9E7C0C"),
    "BUF": ("Bills", "AFC", "#00338D", "#C60C30"),
    "CAR": ("Panthers", "NFC", "#0085CA", "#101820"),
    "CHI": ("Bears", "NFC", "#0B162A", "#C83803"),
    "CIN": ("Bengals", "AFC", "#FB4F14", "#101820"),
    "CLE": ("Browns", "AFC", "#311D00", "#FF3C00"),
    "DAL": ("Cowboys", "NFC", "#003594", "#869397"),
    "DEN": ("Broncos", "AFC", "#FB4F14", "#002244"),
    "DET": ("Lions", "NFC", "#0076B6", "#B0B7BC"),
    "GB": ("Packers", "NFC", "#203731", "#FFB612"),
    "HOU": ("Texans", "AFC", "#03202F", "#A71930"),
    "IND": ("Colts", "AFC", "#002C5F", "#FFFFFF"),
    "JAX": ("Jaguars", "AFC", "#006778", "#D7A22A"),
    "KC": ("Chiefs", "AFC", "#E31837", "#FFB81C"),
    "LV": ("Raiders", "AFC", "#101820", "#A5ACAF"),
    "LAC": ("Chargers", "AFC", "#0080C6", "#FFC20E"),
    "LAR": ("Rams", "NFC", "#003594", "#FFA300"),
    "MIA": ("Dolphins", "AFC", "#008E97", "#FC4C02"),
    "MIN": ("Vikings", "NFC", "#4F2683", "#FFC62F"),
    "NE": ("Patriots", "AFC", "#002244", "#C60C30"),
    "NO": ("Saints", "NFC", "#D3BC8D", "#101820"),
    "NYG": ("Giants", "NFC", "#0B2265", "#A71930"),
    "NYJ": ("Jets", "AFC", "#125740", "#FFFFFF"),
    "PHI": ("Eagles", "NFC", "#004C54", "#A5ACAF"),
    "PIT": ("Steelers", "AFC", "#101820", "#FFB612"),
    "SF": ("49ers", "NFC", "#AA0000", "#B3995D"),
    "SEA": ("Seahawks", "NFC", "#002244", "#69BE28"),
    "TB": ("Buccaneers", "NFC", "#D50A0A", "#34302B"),
    "TEN": ("Titans", "AFC", "#0C2340", "#4B92DB"),
    "WAS": ("Commanders", "NFC", "#5A1414", "#FFB612"),
}

# Era-specific colours: (franchise, first_year, last_year, primary, secondary). Matched on the decade's midpoint.
# These matter most where a city has two teams (New York, Los Angeles): the colours are how you tell them apart.
ERA_COLORS = [
    ("ARI", 1960, 1987, "#C8102E", "#FFFFFF"),   # St. Louis
    ("ARI", 1988, 2099, "#97233F", "#101820"),
    ("DEN", 1960, 1996, "#FB4F14", "#0033A0"),   # orange crush
    ("DEN", 1997, 2099, "#002244", "#FB4F14"),
    ("IND", 1960, 2099, "#002C5F", "#FFFFFF"),
    ("LAC", 1960, 1973, "#6CACE4", "#FFC20E"),   # powder blue
    ("LAC", 1974, 2009, "#0C2340", "#FFC20E"),
    ("LAC", 2010, 2099, "#0080C6", "#FFC20E"),
    ("LAR", 1960, 1972, "#003594", "#FFFFFF"),
    ("LAR", 1973, 1999, "#003594", "#FFD100"),
    ("LAR", 2000, 2019, "#002244", "#B3995D"),
    ("LAR", 2020, 2099, "#003594", "#FFA300"),
    ("MIA", 1960, 2012, "#008E97", "#F58220"),
    ("NE", 1960, 1992, "#C8102E", "#002244"),
    ("NYJ", 1960, 1997, "#007A33", "#FFFFFF"),   # kelly green
    ("NYJ", 1998, 2099, "#125740", "#FFFFFF"),
    ("PHI", 1960, 1995, "#00843D", "#A5ACAF"),
    ("PIT", 1960, 2099, "#101820", "#FFB612"),
    ("SEA", 1960, 2001, "#0033A0", "#A5ACAF"),
    ("TB", 1960, 1996, "#F47B20", "#C8102E"),    # creamsicle
    ("TEN", 1960, 1998, "#4B92DB", "#C8102E"),   # Houston
]


def franchise(code, y):
    if code in ("ARI", "ARZ", "PHO", "CHC"):
        return "ARI"
    if code == "STL":
        return "ARI" if y <= 1987 else "LAR"
    if code in ("LA", "RAM", "SL", "LAR"):
        return "LAR"
    if code == "HOU":
        return "TEN" if y <= 1996 else "HOU"
    if code == "HST":
        return "HOU"
    if code == "BAL":
        return "IND" if y <= 1983 else "BAL"
    if code == "BLT":
        return "BAL"
    if code in ("CLE", "CLV"):
        return "CLE"
    if code in ("SD", "LAC", "CHR"):
        return "LAC"
    if code in ("OAK", "RAI", "LV"):
        return "LV"
    if code in ("BOS", "NE"):
        return "NE"
    if code in ("NYT", "NYJ"):
        return "NYJ"
    if code in ("TEX", "KC"):
        return "KC"
    if code in ("COW", "DAL"):
        return "DAL"
    if code in FRANCHISES:
        return code
    raise KeyError(code)


def city_nick(fr, y):
    nick = FRANCHISES[fr][0]
    if fr == "ARI":
        return ("St. Louis" if y <= 1987 else "Phoenix" if y <= 1993 else "Arizona"), nick
    if fr == "LAR":
        return ("Los Angeles" if y <= 1994 or y >= 2016 else "St. Louis"), nick
    if fr == "LV":
        return ("Oakland" if y <= 1981 or 1995 <= y <= 2019 else "Los Angeles" if y <= 1994 else "Las Vegas"), nick
    if fr == "LAC":
        return ("Los Angeles" if y == 1960 or y >= 2017 else "San Diego"), nick
    if fr == "IND":
        return ("Baltimore" if y <= 1983 else "Indianapolis"), nick
    if fr == "TEN":
        return ("Houston" if y <= 1996 else "Tennessee"), ("Oilers" if y <= 1998 else "Titans")
    if fr == "NE":
        return ("Boston" if y <= 1970 else "New England"), nick
    if fr == "NYJ":
        return "New York", ("Titans" if y <= 1962 else "Jets")
    if fr == "KC":
        return ("Dallas" if y <= 1962 else "Kansas City"), ("Texans" if y <= 1962 else "Chiefs")
    if fr == "WAS":
        return "Washington", ("Commanders" if y >= 2022 else "Football Team" if y >= 2020 else "")
    cities = {
        "ATL": "Atlanta", "BAL": "Baltimore", "BUF": "Buffalo", "CAR": "Carolina", "CHI": "Chicago",
        "CIN": "Cincinnati", "CLE": "Cleveland", "DAL": "Dallas", "DEN": "Denver", "DET": "Detroit",
        "GB": "Green Bay", "HOU": "Houston", "JAX": "Jacksonville", "MIA": "Miami", "MIN": "Minnesota",
        "NO": "New Orleans", "NYG": "New York", "PHI": "Philadelphia", "PIT": "Pittsburgh",
        "SF": "San Francisco", "SEA": "Seattle", "TB": "Tampa Bay",
    }
    return cities[fr], nick


def era_abbr(fr, city):
    """Short code shown on badges, matching the city the team played in that decade."""
    by_city = {"St. Louis": "STL", "Phoenix": "PHX", "Oakland": "OAK", "Las Vegas": "LV", "San Diego": "SD",
               "Boston": "BOS", "Tennessee": "TEN", "Indianapolis": "IND", "Arizona": "ARI"}
    if city == "Los Angeles":
        return {"LAR": "LAR", "LAC": "LAC", "LV": "LA"}[fr]
    if city == "Baltimore":
        return "BAL"
    if city == "Houston":
        return "HOU"
    return by_city.get(city, fr)


def group_of(pos, depth):
    p = (pos or "").upper()
    d = (depth or "").upper()
    if p == "SPEC" or p in ("K", "P", "PK"):
        if p == "P" or d == "P":
            return "ST", "P"
        if d == "LS":
            return None, None
        return "ST", "K"
    if p in ("KR", "PR"):
        return "ST", "KR"
    if p == "LS":
        return None, None
    if p == "QB":
        return "QB", "QB"
    if p in ("RB", "HB", "FB"):
        return "RB", ("FB" if (p == "FB" or d == "FB") else "RB")
    if p in ("WR", "FL", "SE"):
        return "WR", "WR"
    if p == "TE":
        return "TE", "TE"
    if p in ("OL", "T", "OT", "G", "OG", "C"):
        sub = d if d in ("C",) else ("OT" if (d in ("T", "OT") or p in ("T", "OT")) else "OG" if (d in ("G", "OG") or p in ("G", "OG")) else "C" if p == "C" else "OL")
        return "OL", sub
    if p in ("DL", "DE", "DT", "NT", "E"):
        sub = "DE" if (d in ("DE", "E") or p in ("DE", "E")) else "NT" if (d == "NT" or p == "NT") else "DT" if (d == "DT" or p == "DT") else "DL"
        return "DL", sub
    if p in ("LB", "OLB", "ILB", "MLB"):
        sub = d if d in ("OLB", "ILB", "MLB") else p if p in ("OLB", "ILB", "MLB") else "LB"
        return "LB", sub
    if p in ("DB", "CB", "S", "SS", "FS", "SAF"):
        sub = "CB" if (d == "CB" or p == "CB") else "S" if (d in ("S", "SS", "FS", "SAF") or p in ("S", "SS", "FS", "SAF")) else "DB"
        return "DB", sub
    return None, None


# The same person listed under different names in different seasons -> one canonical name.
ALIASES = {  # roster/curated spelling -> name shown in the game
    "Ahmad Gardner": "Sauce Gardner", "Tariq Woolen": "Riq Woolen", "Gregory Rousseau": "Greg Rousseau",
    "Nnamdi Madubuike": "Justin Madubuike", "Shaquille Leonard": "Darius Leonard",
    "Chauncey Gardner-Johnson": "C.J. Gardner-Johnson", "Chigoziem Okonkwo": "Chig Okonkwo",
    "Chris Wells": "Beanie Wells", "Robert Griffin": "Robert Griffin III", "Gabriel Davis": "Gabe Davis",
    "Micheal Barrow": "Michael Barrow", "Mike Barrow": "Michael Barrow", "Shaquille Mason": "Shaq Mason",
    "Trenton Brown": "Trent Brown", "Sebastian Joseph": "Sebastian Joseph-Day", "Mike A. Jones": "Mike Jones",
}
ALIASES_FR = {("Josh Allen", "JAX"): "Josh Hines-Allen"}


def canon(name, fr):
    return ALIASES_FR.get((name, fr)) or ALIASES.get(name, name)

STATUS_W = {"ACT": 1.0, "RES": 0.9, "INA": 0.8, "PUP": 0.7, "SUS": 0.8, "TRC": 1.0, "TRD": 1.0, "TRT": 1.0,
            "TRL": 1.0, "RET": 0.8, "NWT": 0.5, "EXE": 0.5, "CUT": 0.3, "DEV": 0.15, "UFA": 0.3, "RFA": 0.3}


def fetch(name, url):
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, name)
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        print("downloading", url, file=sys.stderr)
        urllib.request.urlretrieve(url, path)
    return path


def norm_name(n):
    n = unicodedata.normalize("NFKD", n).encode("ascii", "ignore").decode()
    n = re.sub(r"[^a-z ]", "", n.lower().replace("-", " "))
    n = re.sub(r"\b(jr|sr|ii|iii|iv|v)\b", "", n)
    return re.sub(r"\s+", " ", n).strip()


def load():
    # player key -> info ; stint key (pid, fr, decade) -> data
    players = {}
    seasons = collections.defaultdict(dict)  # (pid, fr, dec) -> {year: (weight, group, sub)}
    career = collections.defaultdict(set)    # pid -> years
    for y in range(FIRST, LAST + 1):
        path = fetch(f"roster_{y}.csv", f"{NFLVERSE}/rosters/roster_{y}.csv")
        for r in csv.DictReader(open(path, encoding="utf-8")):
            name = (r["full_name"] or "").strip()
            if not name:
                continue
            g, sub = group_of(r["position"], r["depth_chart_position"])
            if not g:
                continue
            try:
                fr = franchise(r["team"], y)
            except KeyError:
                continue
            name = canon(name, fr)
            bd = r.get("birth_date") or ""
            pid = (norm_name(name), bd) if bd else (norm_name(name), "?" + fr)
            info = players.setdefault(pid, {"name": name, "esb": set(), "gsis": set(), "pfr": set()})
            for k, col in (("esb", "esb_id"), ("gsis", "gsis_id"), ("pfr", "pfr_id")):
                if r.get(col):
                    info[k].add(r[col])
            w = STATUS_W.get(r["status"], 0.6)
            dec = y // 10 * 10
            prev = seasons[(pid, fr, dec)].get(y)
            if not prev or prev[0] < w:
                seasons[(pid, fr, dec)][y] = (w, g, sub)
            if w >= 0.5:
                career[pid].add(y)
    return players, seasons, career


def load_draft():
    path = fetch("draft_picks.csv", f"{NFLVERSE}/draft_picks/draft_picks.csv")
    by_esb, by_name = {}, collections.defaultdict(list)
    for r in csv.DictReader(open(path, encoding="utf-8")):
        d = {
            "pb": int(r["probowls"] or 0), "ap": int(r["allpro"] or 0), "hof": r["hof"] == "TRUE",
            "wav": int(r["w_av"] or 0) if r["w_av"] else 0, "season": int(r["season"]), "round": int(r["round"]),
            "pick": int(r["pick"]), "to": int(r["to"] or 0) if r["to"] else 0, "pos": r["position"],
            "name": r["pfr_player_name"],
        }
        if r["gsis_id"]:
            by_esb[r["gsis_id"]] = d
        by_name[norm_name(r["pfr_player_name"])].append(d)
    return by_esb, by_name


def match_draft(info, years, by_esb, by_name):
    for e in info["esb"]:
        if e in by_esb:
            return by_esb[e]
    cands = by_name.get(norm_name(info["name"]), [])
    if not years:
        return None
    first = min(years)
    best = None
    for d in cands:
        if abs(d["season"] - first) <= 1 and (not d["to"] or d["to"] >= max(years) - 1):
            best = d
    return best


def baseline(stint_seasons, career_years, draft):
    s = sum(w for w, _, _ in stint_seasons.values())
    base = 57 + 3.3 * min(s, 6.5)           # 1 season ~60, 3 ~67, 6+ ~78
    if s < 1.0:
        base = 50 + 7 * s
    rating = base
    if draft:
        tier = 72 + min(25, 2.0 * draft["pb"] + 2.4 * draft["ap"] + (5 if draft["hof"] else 0)
                        + (2 if draft["round"] == 1 and draft["pick"] <= 10 else 0))
        cs = max(1, len(career_years))
        w = min(1.0, s / max(3.0, cs * 0.55))
        if tier > base:
            rating = base + (tier - base) * w
    return round(min(rating, 95)), s


def build_stints():
    players, seasons, career = load()
    by_esb, by_name = load_draft()
    stints = []
    for (pid, fr, dec), yrs in seasons.items():
        gcount = collections.Counter()
        subcount = collections.Counter()
        for w, g, sub in yrs.values():
            gcount[g] += w
            subcount[(g, sub)] += w
        g = gcount.most_common(1)[0][0]
        subs = [(c, sb) for (gg, sb), c in subcount.items() if gg == g and sb not in ("OL", "DL", "LB", "DB")]
        sub = max(subs)[1] if subs else {"OL": "OL", "DL": "DL", "LB": "LB", "DB": "DB"}.get(g, g)
        real_years = sorted(y for y, (w, _, _) in yrs.items() if w >= 0.5)
        if not real_years:
            continue
        info = players[pid]
        draft = match_draft(info, sorted(career[pid]), by_esb, by_name)
        rating, s = baseline({y: v for y, v in yrs.items()}, career[pid], draft)
        stints.append({
            "pid": pid, "name": info["name"], "fr": fr, "dec": dec, "g": g, "sub": sub,
            "y0": real_years[0], "y1": real_years[-1], "n": len(real_years), "s": s,
            "base": rating, "draft": draft, "cyears": (min(career[pid]), max(career[pid])) if career[pid] else None,
        })
    return stints


def write_candidates(stints):
    out = os.path.join(HERE, "candidates")
    os.makedirs(out, exist_ok=True)
    idx = collections.defaultdict(list)
    for st in stints:
        idx[(st["fr"], st["dec"], st["g"])].append(st)
    limits = {"QB": 6, "RB": 7, "WR": 8, "TE": 5, "OL": 10, "DL": 9, "LB": 8, "DB": 10, "ST": 4}
    for fr in sorted(FRANCHISES):
        lines = [f"# {fr} ({FRANCHISES[fr][0]}) candidates. Columns: name | sub-pos | years w/ team in decade | "
                 f"#seasons | baseline | career span | draft (yr rd.pick, ProBowls/AllPro/HOF)"]
        for dec in range(1960, 2030, 10):
            if not any(k[0] == fr and k[1] == dec for k in idx):
                continue
            c, n = city_nick(fr, dec + 5 if dec < 2020 else 2023)
            lines.append(f"\n== {fr} {dec}s ({c} {n})")
            for g in GROUPS:
                lst = sorted(idx.get((fr, dec, g), []), key=lambda s: (-s["base"], -s["s"]))[:limits[g]]
                if not lst:
                    continue
                lines.append(f"-- {g}")
                for s in lst:
                    d = s["draft"]
                    ds = f"{d['season']} r{d['round']}.{d['pick']} PB{d['pb']}/AP{d['ap']}{'/HOF' if d['hof'] else ''}" if d else "-"
                    cy = f"{s['cyears'][0]}-{s['cyears'][1]}" if s["cyears"] else "?"
                    lines.append(f"{s['name']} | {s['sub']} | {s['y0']}-{s['y1']} | {s['n']} | {s['base']} | {cy} | {ds}")
        open(os.path.join(out, f"{fr}.txt"), "w").write("\n".join(lines) + "\n")
    print("wrote candidates for", len(FRANCHISES), "franchises")


def load_curated():
    """Lines: FR|DECADE|GROUP|Name|RATING[|SUB]  (# comments allowed)."""
    cur = {}
    d = os.path.join(HERE, "curated")
    if not os.path.isdir(d):
        return cur
    for fn in sorted(os.listdir(d)):
        if not fn.endswith(".txt"):
            continue
        for ln, line in enumerate(open(os.path.join(d, fn), encoding="utf-8"), 1):
            line = line.split("#", 1)[0].strip()
            if not line:
                continue
            parts = [p.strip() for p in line.split("|")]
            if len(parts) < 5:
                print(f"skip {fn}:{ln}: {line}", file=sys.stderr)
                continue
            fr, dec, g, name, rating = parts[:5]
            name = canon(name, fr)
            sub = parts[5] if len(parts) > 5 and parts[5] else None
            dec = int(re.sub(r"\D", "", dec))
            if fr not in FRANCHISES or g not in GROUPS:
                print(f"bad {fn}:{ln}: {line}", file=sys.stderr)
                continue
            cur[(fr, dec, g, norm_name(name))] = (name, int(rating), sub)
    return cur


def build():
    stints = build_stints()
    cur = load_curated()
    by_key = collections.defaultdict(list)
    by_frdec_name = collections.defaultdict(list)
    for st in stints:
        by_key[(st["fr"], st["dec"], st["g"])].append(st)
        by_frdec_name[(st["fr"], st["dec"], norm_name(st["name"]))].append(st)
    used = set()
    missing = []
    for (fr, dec, g, nn), (name, rating, sub) in cur.items():
        found = by_frdec_name.get((fr, dec, nn))
        if found:
            # Prefer the stint in the same group; else clone into curated group (e.g. KR, position switch)
            st = next((s for s in found if s["g"] == g), None)
            if st is None:
                src = max(found, key=lambda s: s["n"])
                st = dict(src, g=g, sub=sub or (g if g != "ST" else "KR"))
                by_key[(fr, dec, g)].append(st)
            st["rating"] = rating
            st["cur"] = True
            if sub:
                st["sub"] = sub
            used.add(id(st))
        else:
            missing.append((fr, dec, g, name))
            st = {"pid": (name, "cur"), "name": name, "fr": fr, "dec": dec, "g": g, "sub": sub or g,
                  "y0": dec, "y1": dec + 9, "n": 0, "s": 0, "base": rating, "rating": rating, "cur": True,
                  "approx_years": True}
            by_key[(fr, dec, g)].append(st)
    if missing:
        print(f"{len(missing)} curated names not found in rosters (kept with approximate years):", file=sys.stderr)
        for m in missing[:400]:
            print("   ", m, file=sys.stderr)

    # Un-curated players: cap so curated stars stay on top, scale by data baseline.
    teams = {}
    for (fr, dec, g), lst in by_key.items():
        for st in lst:
            if "rating" not in st:
                st["rating"] = min(st["base"], 79 if st["draft"] else 77)
    by_key = split_groups(by_key)
    even_out(by_key)
    for (fr, dec, g), lst in by_key.items():
        lst.sort(key=lambda s: (-s["rating"], -s["s"]))
        top = lst[:4]
        key = f"{fr}{dec}"
        t = teams.setdefault(key, {"fr": fr, "dec": dec, "p": {}})
        t["p"][g] = [[st["name"], st["sub"], st["rating"], st["y0"], st["y1"], st["pid"]] for st in top]

    pid_index = assign_pids(teams)
    top_is_99(teams)

    # Drop team-decades that are too thin (e.g. franchise existed only 1 season in decade)
    final = {}
    for key, t in teams.items():
        if all(g in t["p"] and t["p"][g] for g in OUT_GROUPS):
            fr, dec = t["fr"], t["dec"]
            yrs = [y for y in range(dec, dec + 10) if y <= LAST]
            # representative city/name: most seasons in decade (ties -> later)
            cn = collections.Counter(city_nick(fr, y) for y in yrs if franchise_exists(fr, y))
            best = max(cn.items(), key=lambda kv: (kv[1], max(y for y in yrs if city_nick(fr, y) == kv[0])))[0]
            prim, sec = FRANCHISES[fr][2], FRANCHISES[fr][3]
            for efr, first, last, p2, s2 in ERA_COLORS:
                if efr == fr and first <= dec + 5 <= last:
                    prim, sec = p2, s2
            # Cities only: no club nicknames are shipped with the game.
            final[key] = {"f": fr, "d": dec, "c": best[0], "a": era_abbr(fr, best[0]), "c1": prim, "c2": sec, "p": t["p"]}
    data = {
        "groups": OUT_GROUPS,
        "franchises": {k: {"conf": v[1], "c1": v[2], "c2": v[3]} for k, v in FRANCHISES.items()},
        "teams": final,
        "built": "nflverse rosters 1960-2025 + curated ratings",
    }
    out = os.path.join(ROOT, "web", "js", "data.js")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write("// Generated by tools/build_data.py - do not edit by hand.\n")
        f.write("window.SD_DATA=")
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
        f.write(";\n")
    print(f"wrote {out}: {len(final)} team-decades, {len(pid_index)} players, {os.path.getsize(out)//1024} KB")


PIDS = os.path.join(HERE, "pids.json")


def assign_pids(teams):
    """Replace each row's person key with the number the game knows him by. Saves count drafts and rings per number,
    so a person keeps his number from build to build (tools/pids.json). The first time, numbers are taken from the
    data file being replaced, matched by team-decade and name."""
    known = json.load(open(PIDS)) if os.path.exists(PIDS) else {}
    seed = {}
    if not known:
        old = os.path.join(ROOT, "web", "js", "data.js")
        if os.path.exists(old):
            txt = open(old, encoding="utf-8").read()
            prev = json.loads(txt[txt.index("=") + 1:].rstrip().rstrip(";"))
            for key, t in prev["teams"].items():
                for rows in t["p"].values():
                    for r in rows:
                        seed[(key, r[0])] = r[5]
    pk_str = lambda pk: "|".join(str(x) for x in pk)
    taken = set(known.values())
    rows = [(key, r) for key in sorted(teams) for g in OUT_GROUPS for r in teams[key]["p"].get(g, [])]
    for key, r in rows:
        k = pk_str(r[5])
        if k not in known and (key, r[0]) in seed and seed[(key, r[0])] not in taken:
            known[k] = seed[(key, r[0])]
            taken.add(known[k])
    nxt = max(taken, default=-1) + 1
    used = {}
    for key, r in rows:
        k = pk_str(r[5])
        if k not in known:
            known[k] = nxt
            nxt += 1
        r[5] = known[k]
        used[k] = known[k]
    with open(PIDS, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(known.items(), key=lambda kv: kv[1])), f, ensure_ascii=False, indent=0)
        f.write("\n")
    return used


def out_group(g, sub):
    if g == "DL":
        return "DE" if sub == "DE" else "DT" if sub in ("DT", "NT") else None
    if g == "DB":
        return "CB" if sub == "CB" else "S" if sub == "S" else None
    return g


def split_groups(by_key):
    """Re-file the defensive line as DE / DT (nose tackles are tackles) and the secondary as CB / S. A player listed
    only as "DL" or "DB" goes to whichever side of his team-decade is thinner."""
    out = collections.defaultdict(list)
    generic = []
    for (fr, dec, g), lst in by_key.items():
        for st in lst:
            og = out_group(g, st["sub"])
            if og:
                out[(fr, dec, og)].append(dict(st, g=og) if og != g else st)
            else:
                generic.append((fr, dec, g, st))
    for fr, dec, g, st in sorted(generic, key=lambda x: -x[3]["rating"]):
        def fourth(og):
            rs = sorted((s["rating"] for s in out[(fr, dec, og)]), reverse=True)
            return rs[3] if len(rs) > 3 else -1
        og = min(SPLIT[g], key=fourth)
        out[(fr, dec, og)].append(dict(st, g=og, sub=og))
    return out


def plays(g, st):
    """Stints the game uses: special teams is kickers only."""
    return g != "ST" or st["sub"] == "K"


def even_out(by_key):
    """Positions came out of the honours-based ratings unevenly: kickers and tight ends get few Pro Bowl / All-Pro
    spots and rarely go early in the draft, so the best one on a team-decade averaged about 82 while the defensive
    line averaged 88. Lift every position so its best-per-team average matches the highest one, compressing the
    top so the order is kept and nobody passes 99."""
    best = collections.defaultdict(list)
    top = collections.defaultdict(int)
    for (fr, dec, g), lst in by_key.items():
        rs = [st["rating"] for st in lst if plays(g, st)]
        if dec >= 1970 and rs:
            best[g].append(max(rs))
            top[g] = max(top[g], max(rs))
    avg = {g: sum(v) / len(v) for g, v in best.items()}
    target = max(avg.values())
    pivot = 89
    for g in OUT_GROUPS:
        off = target - avg[g]
        print(f"  {g if g != 'ST' else 'K'}: best per team {avg[g]:.1f} -> lift {off:+.1f}", file=sys.stderr)
        if off <= 0.05:
            continue
        hi = pivot + off
        for (fr, dec, gg), lst in by_key.items():
            if gg != g:
                continue
            for st in lst:
                if not plays(g, st):
                    continue
                r = st["rating"]
                x = r + off if r <= pivot else hi + (r - pivot) * (99 - hi) / (top[g] - pivot)
                st["rating"] = min(99, int(x + 0.5))


def top_is_99(teams):
    """The best player at every position (in the decades the game uses) is rated 99."""
    for g in OUT_GROUPS:
        rows = [r for k, t in teams.items() if t["dec"] >= 1970 for r in t["p"].get(g, []) if g != "ST" or r[1] == "K"]
        if not rows:
            continue
        top = max(r[2] for r in rows)
        if top < 99:
            for r in rows:
                if r[2] == top:
                    print(f"  #1 {g if g != 'ST' else 'K'}: {r[0]} {top} -> 99", file=sys.stderr)
                    r[2] = 99


FOUNDED = {"ATL": 1966, "MIA": 1966, "NO": 1967, "CIN": 1968, "MIN": 1961, "SEA": 1976, "TB": 1976,
           "CAR": 1995, "JAX": 1995, "BAL": 1996, "HOU": 2002, "DAL": 1960}


def franchise_exists(fr, y):
    if fr == "CLE" and 1996 <= y <= 1998:
        return False
    return y >= FOUNDED.get(fr, 1960) and y <= LAST


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "candidates":
        write_candidates(build_stints())
    else:
        build()
