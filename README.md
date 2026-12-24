# Fourth & Forever

*Called Spin Dynasty until version 1.3. The repo, the site address, the APK file name, the app id
(`com.spindynasty.app`) and the signing key keep the old name so installed copies keep updating. The home screen
label is "4th & Forever", because phones cut off the full name.*

An ad-free football draft-and-dynasty game for Android. Spin a city and a decade (1970s to 2020s), draft one of the
top three real players at an open position from that team-era, and fill eleven spots: five on offense (QB, RB, WR, TE,
offensive line), five on defense (DE, DT, LB, CB, S) and a kicker. Every player is rated for his years with that team, so a star's late-career
stop rates far below his prime (Aaron Rodgers: 98 on the 2010s Packers, 80 on the 2025 Steelers). Teams are shown by city and their era colors only (1990s New York in blue and red vs 1990s New York in green
and white). Your team then plays a 17-game season against 31 historic team-decades, followed by a 14-team playoff. Watch any game
live as a one-minute highlight feed, or simulate it. Stats, awards, Hall of Fame teams and a record book are kept on
the device.

## Install on a phone

The game is published at **https://coblsobr.github.io/spin-dynasty/** (install page: `get.html`).

- **Android app**: download `SpinDynasty.apk` from the install page (or copy `dist/SpinDynasty.apk` to the phone),
  open it, allow installs from your browser/Files if asked, tap **Install**. Android 7.0+.
- **From the browser** (any phone): open the site, then *Add to home screen* (Chrome) or Share → *Add to Home Screen*
  (Safari).
- **iPhone app**: `ios/` holds an Xcode project for the same app shell (live site, bundled offline copy, mirrored
  saves, haptics). GitHub builds it on every change (`.github/workflows/ios.yml`) and attaches an unsigned `.ipa` and
  Simulator screenshots to the `ios-latest` release. See `ios/README.md` for installing it on your own iPhone (Xcode
  or a sideloading tool) and for the App Store.

Either way the game **updates itself**: the app's icon opens the live site, and each new build is installed in the
background and applied at the next calm moment (on the home screen), usually a few seconds after opening. Once loaded
it plays offline. If the site can't be reached and nothing is cached yet, the Android app falls back to the copy
bundled inside the APK. No ads, no tracking, no account; progress stays on the device.

### How updates work

- `npm run deploy` (`tools/deploy_web.sh`) builds the game and the APK and force-pushes `web/` + `get.html` +
  `SpinDynasty.apk` to the `gh-pages` branch, which GitHub Pages serves.
- `web/sw.js` (generated from `tools/sw.js`) caches every file of one build under `sd-<build>`. The build id is a hash
  of everything that ships, so only real changes trigger an update. A changed `sw.js` installs the new build in the
  background; `src/hosting.js` reloads into it between screens (never mid-game) and shows "Updated".
- Backstop: at every start (and when the app comes back to the front) the page compares its build with the site's
  `version.json`. If the site is newer and the service worker hasn't delivered it within a few seconds, the page goes
  through `web/reset.html`, which drops the cached copy and service worker and loads the game fresh from the site
  (saves untouched). At most once every 10 minutes, so a CDN that briefly serves mixed files can't cause a reload loop.
- App 1.2.2+ opens `reset.html` on its first launch after being installed or updated, so a phone stuck on an old
  cached copy gets the current game, and the bundled copy hands over to the site through it too.
- The Android app (`MainActivity`) loads the live site. Because the live site and the bundled copy have separate
  storage, every save is mirrored into the app (`AndroidBridge.storePut`) and whichever copy runs adopts the newer
  one at startup (`syncWithApp` in `src/store.js`). The first launch after updating from 1.1 runs
  `web/migrate.html` once to carry 1.1 saves over.
- If the site can't be reached at launch, the app plays its bundled copy (Settings shows "offline copy"). That copy
  keeps checking for the site (at start, when the app comes back to the front, every 5 minutes) and hands over to
  it on the home screen as soon as it answers. Every fresh start of the app tries the site first.
- The APK itself only needs rebuilding when the Android shell changes (rare). Install new APKs over the old one: they
  must be signed with the same key (`android/spin-dynasty.keystore`).

## How it plays

- **Home city and difficulty first**: the home screen asks for a home city until you have one; your team takes that city's
  place in its division (that franchise isn't an opponent, but you can still draft its players). Change it from the
  pre-draft sheet or Settings; it applies from the next draft. The difficulty is chosen before your first draft and
  kept from then on (change it in Settings); you're asked again only when a title unlocks a new level.
- **Draft**: tap **Spin**. The city reel lands, then the decade reel. Recent decades come up more often
  (2020s, 2010s, 2000s 20% each; 1990s, 1980s 15%; 1970s 10%); the league's other teams are drawn the same way.
  The reels shrink to a bar and a single table lists the top three players for every position you haven't filled,
  in shuffled order, sized to fit the screen (the kicker spot is shown as K). Ratings are hidden: tap a player
  and use a **scout** to reveal his rating and all-time rank at his position (e.g. "#24 of 519
  QBs"), or draft on instinct. Every player you draft is revealed with his rank. Scouts and **re-spins** depend on
  the level: 3 of each on Rookie, 2 on Pro, 1 on Legend, none on G.O.A.T.
  A card's rank counts every player rated above that card, the player's own better years included, and the best
  player at every position is a 99, so only a 99 reads #1.
- **Your team** plays as your home city, in its colors, shown on the draft-complete card; kick off from there.
- **Saves from older versions**: a season already under way finishes with the roster it started with (two RBs and WRs,
  one DL and one DB). A draft in progress moves its DL and DB picks to DE/DT and CB/S by where they played, lets a
  second RB or WR go, and opens the new spots.
- **Season**: watch live (1×/2×/4×, skip) or sim; standings, schedule, league leaders and your stats update each week.
  **Sim to playoffs** turns the screen into just your 17 games, sized to fit, filling in week by week (no buttons,
  no scrolling) until the playoff picture appears.
- **Difficulty**: you start on **Rookie**; winning a title unlocks the next level (**Pro**, **Legend**,
  **G.O.A.T.**). Opponents play 6 points below their ratings on Rookie and 4 on Pro, so an average fan (who knows the
  stars but guesses at everyone else, and drafts a team rated about 89) can climb; Legend opponents play 1 below and
  G.O.A.T. opponents 1.5 above, so a good drafter struggles on Legend and everyone struggles on G.O.A.T. Each level up
  also takes away a scout and a re-spin. Title odds (playoff odds) by team rating, from simulated seasons:

  | Team rating | Rookie     | Pro        | Legend     | G.O.A.T.   |
  |-------------|------------|------------|------------|------------|
  | 87          | 25% (99%)  | 7% (85%)   | 1% (49%)   | 0% (13%)   |
  | 89          | 45% (99%)  | 29% (97%)  | 8% (85%)   | 1% (45%)   |
  | 90          | 64% (99%)  | 42% (100%) | 9% (86%)   | 3% (58%)   |
  | 91          | 68% (100%) | 55% (100%) | 23% (97%)  | 4% (70%)   |
  | 92          | 80% (100%) | 57% (100%) | 24% (97%)  | 11% (86%)  |
  | 93          | 85% (100%) | 70% (100%) | 44% (100%) | 20% (93%)  |
  | 94          | 88% (100%) | 73% (100%) | 57% (100%) | 27% (98%)  |
  | 95          | 96% (100%) | 85% (100%) | 68% (100%) | 47% (99%)  |

- **Dev mode** is for testing and hidden: in Settings, tap Haptics 4 times and then Sound 4 times. That turns it on
  and shows its switch under Developer; the same taps again turn it off and hide it. With it on, every player's rating
  and rank show in the draft without scouting, and every difficulty and theme can be used without unlocking it. A
  draft made with it on can't earn Blind Faith or count toward Chalk Talk.
- **Offense and defense count the same**: the quarterback is the most valuable pick, and every other spot moves results
  by about the same amount, defensive or not (10 rating points at a defensive spot are worth 2 to 3 points a game, as
  at RB, WR or OL; the tight end and kicker a little less). The team overall weighs the spots the same way.
- **League format**: the real league's layout with the game's own names. Two conferences, **Liberty** and
  **Heritage**, each with East, North, South and West divisions of four, matching today's alignment. Each team's
  17 games follow the real formula: division rivals twice (6), every team in one other division of the conference (4)
  and in one division of the other conference (4), the same-place finishers of the conference's other two divisions
  (2), and one same-place finisher from the other conference (1). "Same place" uses each team's rating rank in its
  division as last season's finish. The final week is all division games.
- **Playoffs**: division winners are seeds 1-4, the three best other records are wild cards (5-7); the #1 seed gets
  a bye, the bracket reseeds each round, and the Championship Game is at a neutral site. Ties go to head-to-head, then
  division record (within a division), conference record, point differential, points scored.
  Seasons started before the league had divisions finish under the old format.
- **Achievements**: 85 of them, one per idea and mostly the hard or the funny version of it: single games (21-point
  comeback, overtime win, 50-point rout), big individual days and seasons, championships, drafts, whole careers and
  playing on certain days. Most count how many times you've earned them; milestones count once. A banner drops in for
  each new one, and a single one sums up the repeats. Seasons finished before an achievement existed are credited where
  the saved record allows (comebacks and box-score feats can't be read back). There were 193 until 1.6; what you had
  earned of the ones that stayed still counts.
- **Player card**: a title, an emblem and a background, shown on the home screen and the recap. There are
  35 titles, 35 emblems and 38 backgrounds; every achievement outside the themes unlocks at least one of them. Tap the
  card to change it and to put your name on it. If you were wearing something that was cut, the card shows the best
  thing you've earned instead.
- **Themes**: 16 looks ([all of them](screenshots/themes.png)). Everyone starts with the original; each of the other 15
  is unlocked by one hard task, listed first under Achievements. The picker (Themes on the home screen, or Settings)
  stays put at the bottom while the page above restyles, and says what each locked one needs and how far along you are.
  Themes change colours, fonts and shapes only. Dark mode belongs to the original.

  | Theme | How to unlock it |
  |---|---|
  | Snow Game | Win a playoff game where neither team scores more than 17 |
  | Groovy | Win a title with 3 or more players from the 1970s |
  | Tailgate | Win a game on 6 different Sundays |
  | Comic Book | Your RB, WR and TE each break a play of 50+ yards in one game |
  | Wax Pack | Draft 50 different players from the all-time top 10 at their position |
  | Handheld | Watch 30 games live from kickoff to the final whistle |
  | Retro PC | Go 5 games in a row without a turnover in one season |
  | Varsity | Win 3 titles with a player from your home city's team |
  | Leatherhead | Win 10 games without throwing a touchdown pass |
  | Chalk Talk | Win 3 titles on Legend without using a scout or a re-spin |
  | Synthwave | Win a title on Pro or harder without ever trailing in the playoffs |
  | Haunted | Win a title after losing 2 games in a row that season |
  | Arcade | Score 50 or more points in 25 different games |
  | Jumbotron | Win by 250 different final scores |
  | Hall of Fame | Win 3 titles on G.O.A.T. |

  In simulated careers a good drafter has about 2 after 10 seasons, 7 after 25 and 10 after 50, and no season ever
  unlocked more than 3 (`tools/theme_test.mjs`). Seasons already played count where the saved record allows: turnovers,
  touchdown passes, trailing in the playoffs and unused scouts weren't saved before 1.5, so those start from zero.
- **Recap**: MVP, Offensive/Defensive Player of the Year, title-game MVP, All-Pro team. Champions go into the
  **Hall of Fame**; every season is in **History**; **Records** tracks all-time bests.

## Project layout

```
src/                 game source (vanilla JS modules)
  sim/engine.js      play-by-play game simulation + box scores
  sim/league.js      schedule, standings, playoffs, awards, leaders
  sim/ratings.js     team ratings from a lineup
  sim/summary.js     the saved record of a finished season
  ui/city.js         home city picker
  achievements.js    achievement list, checks and counts, and the themes' tasks (themeCounts)
  themes.js          the list of themes and which one is on; ui/themes.js is the picker
  cards/*.js         the emblems and backgrounds for player cards, drawn as SVG and CSS
  ui/card.js         the player card and the screen for changing it
  ui/*.js            screens: home, levels (difficulty picker), draft, season, live, recap, achievements, history, settings
  hosting.js         web-app install, service worker registration, self-update, Android shell handshake
web/                 what ships (index.html, css/ with themes.css for every look but the original, js/app.js bundle, js/data.js player database, manifest, icons, sw.js)
android/             Android project (MainActivity loads the live site in a WebView, falls back to bundled web/)
tools/
  build_web.mjs      bundles src/ -> web/js/app.js, inlines the fonts, writes web/sw.js + web/version.json
  deploy_web.sh      publishes the site to GitHub Pages (gh-pages branch)
  sw.js              service worker template
  site/get.html      install page
  build_apk.sh       builds + signs dist/SpinDynasty.apk with the plain Android SDK tools
  build_data.py      builds web/js/data.js from nflverse rosters/draft data + tools/curated ratings
                     (the defensive line is split into DE and DT, nose tackles counting as DT, and the
                     secondary into CB and S; every position lifted to the same level: the best player per
                     team-decade averages about 88 at each; the order is kept and each position's best is 99)
  pids.json          the number each player is known by; kept from build to build so saved draft and ring
                     counts stay with the right player
  curated/           hand-set player ratings per franchise (FR|DECADE|GROUP|Name|RATING|SUB)
  sim_test.mjs, tune.mjs, leaders.mjs   balance checks for the simulator
  schedule_test.mjs  checks every generated schedule against the 17-game formula and the playoff seeding
  ach_test.mjs       how often each achievement is earned (node tools/ach_test.mjs 300 rookie random)
  theme_test.mjs     plays whole careers to see how long each theme takes to unlock
  theme_contrast.cjs checks that text is readable in every theme
  fonts/             the themes' title fonts, trimmed (SIL Open Font License, see LICENSES.txt)
  stint_test.mjs     same lineup, one player swapped between two stints: shows how much a player's era matters
  seed_history.mjs   simulates past seasons (fills Hall of Fame / Record Book for screenshots)
  icon/              icon source (icon.svg) and renderer (Android launcher + web/icons)
```

## Building

```bash
npm install
npm run build      # web bundle -> web/js/app.js   (open web/index.html in a browser to play on desktop)
npm run apk        # -> dist/SpinDynasty.apk  (needs Android build-tools: aapt2, dx/d8, zipalign, apksigner, an android.jar)
npm run deploy     # build everything and publish to GitHub Pages
npm run sim -- 200 pro greedy   # simulate 200 seasons and print win/title rates
```

`tools/build_apk.sh` defaults to the Debian/Ubuntu `android-sdk` package paths. Override `SDK_BT` and `ANDROID_JAR`
to point at a regular Android SDK.

**Android Studio**: open the `android/` folder. Run `npm run build` first. Gradle packages `../web` as the app's assets.
Both builds sign with `android/spin-dynasty.keystore` (password `spindynasty`). Keep that file: Android only lets a
new version install over the old one if it's signed with the same key. The key is deliberately kept in this public
repo so any future build can update installed copies; that is fine for a free, sideloaded hobby app (the key only
guards this app's own saves), but make a private key before publishing to an app store.

**Rebuilding the player database** needs the nflverse `roster_YYYY.csv` files (1960–2025) and `draft_picks.csv` in a
folder: `SD_RAW=/path/to/csvs npm run data`.

## Art

Styled like a phone app from around 2012, in the game's original newsprint palette (cream paper, black ink,
mustard, red and green): a cream pinstripe background, a glossy black title bar with an arrow-shaped Back button,
gel buttons with a hard gloss line across the middle, grouped cream table rows with chevrons, ON/OFF slide
switches, segmented controls, metallic rating badges and an enamel slot machine. The app icon is the original
spin-arrow football, made glossy. Text is Roboto with Roboto Condensed headlines (Apache License 2.0, bundled
offline). Screens are in `screenshots/` (`00-overview.png` and `themes.png` are in git; run the tour to regenerate the rest).

## Notes

- Fourth & Forever is an unofficial fan game. It is not affiliated with or endorsed by the NFL, the NFLPA or any team.
  It uses city names and colors only (no team nicknames or logos) plus real player names.
- Rosters come from the open nflverse data. Player ratings are the game's own estimates.
