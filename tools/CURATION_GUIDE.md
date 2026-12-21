# Rating curation guide

Fourth & Forever is a football draft game: the player rolls a franchise + decade (e.g. "1990s Dallas Cowboys")
and drafts one player from that team-decade at an open position. Each team-decade shows its top 4 players per
position group, sorted by rating. Ratings must therefore make the *right* stars show up, rated sensibly.

## Input
`tools/candidates/<FR>.txt` — for each franchise, each decade (1960s–2020s, where 2020s = 2020–2025), each
position group, the top candidates from the real rosters (nflverse data), with:
`name | sub-pos | years with team in that decade | #seasons | data baseline rating | career span | draft info`.
The baseline is crude: pre-1980 it only reflects tenure (so Joe Greene shows 78), and undrafted stars are
under-rated. That's what you are fixing.

## Output
Write `tools/curated/<FR>.txt`, one line per curated player-stint:

```
FR|DECADE|GROUP|Name|RATING|SUB
```
Example:
```
# Dallas Cowboys
DAL|1990|QB|Troy Aikman|93|QB
DAL|1990|RB|Emmitt Smith|98|RB
DAL|1990|OL|Nate Newton|87|OG
DAL|1990|ST|Deion Sanders|88|KR
```
- `FR` = the franchise code of the file. `DECADE` = 1960, 1970, … 2020. `GROUP` ∈ QB RB WR TE OL DL LB DB ST.
- `SUB` = specific position: QB, RB, FB, WR, TE, OT, OG, C, DE, DT, NT, OLB, ILB, MLB, CB, S, K, P, KR.
- **Copy the name exactly as written in the candidate file** when the player appears there. You may add players
  who aren't in the candidate list (lists are truncated), but only if you're confident they played for that
  franchise in that decade; use their common full name (the build matches against the full rosters and reports
  names it can't find).
- `#` comments are fine.

## What to rate
For every franchise-decade and every group, rate the players who were at least solid starters for **that
franchise during that decade**, best first — typically 2–4 per group (fewer if the team was bad there; skip a
group entirely if nobody deserves ≥ 76). Don't list backups/role players; the data baseline handles them (it
caps un-curated players at 77–79), so anyone you rate ≥ 80 will outrank them.

Rate the stint, not the career: Emmitt Smith 1990s DAL ≈ 98, 2000s DAL (2000–02) ≈ 80, 2000s ARI → skip.
Joe Montana 1980s SF ≈ 98, 1990s KC ≈ 86. A rookie-year-only stint at the end of a decade is rated on what
they did in those seasons. Rate relative to their era (a 1960s star is rated vs 1960s peers).

## Scale
- 97–99 inner-circle all-time great at his peak during this stint (Jerry Rice SF 80s/90s, Lawrence Taylor
  NYG 80s, Jim Brown CLE 60s, Peyton Manning IND 00s, Tom Brady NE 00s/10s, Reggie White PHI 80s).
- 92–96 Hall of Famer or multiple first-team All-Pros during the stint.
- 87–91 clear star: multiple Pro Bowls during the stint.
- 82–86 Pro Bowl-level or one of the better starters in the league at the position.
- 76–81 solid, long-time starter.

Keep the numbers honest — a typical team-decade should have only a few players ≥ 90. Bad eras of bad
franchises should mostly be in the 76–84 range.

## Special teams (ST)
Rate notable kickers (K) and punters (P) — Jan Stenerud, Ray Guy, Morten Andersen, Gary Anderson, Adam
Vinatieri, Justin Tucker, Shane Lechler, etc. Also add elite **return specialists** under ST with SUB `KR` for the
stint where returning was a big part of their value (Devin Hester CHI 2000s, Dante Hall KC 2000s, Josh Cribbs
CLE 2000s, Brian Mitchell WAS 90s, Mel Gray DET 90s, Gale Sayers CHI 60s, Billy "White Shoes" Johnson HOU 70s,
Desmond Howard GB 90s, Cordarrelle Patterson, Devin Duvernay…). A returner may *also* appear in his normal
position group. Every franchise-decade should get its best 1–3 ST players rated (a K and/or P at minimum,
76+ only if they were genuinely good; it's fine to rate an average kicker 74–76 so one shows up).

## Coverage
Cover every decade present in the candidate file for each of your franchises, all 9 groups. Aim for roughly
15–30 lines per franchise-decade. Work franchise by franchise, writing each file as you finish it.
