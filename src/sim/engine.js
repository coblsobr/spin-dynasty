// Play-by-play football game simulation.
//
// A team passed in looks like:
//   { id, name, short, abbr, c1, c2, lineup: {QB: player, ...}, r: teamRatings(...) }
// Returns { score:[h,a], ot, events, box } where events drive the live "highlight" playback:
//   every snap pushes {t,q,c,b,p,d,tg,s}; highlights additionally carry {k:kind, x:text, side}.
import { chance, ri, clamp, gauss, pickW, pick } from '../util.js';

export const STAT_FIELDS = [
  'gp', 'pAtt', 'pCmp', 'pYds', 'pTD', 'pInt', 'sacked', 'rAtt', 'rYds', 'rTD', 'rLong', 'tgt', 'rec', 'recYds', 'recTD',
  'recLong', 'fum', 'tkl', 'sck', 'dInt', 'dTD', 'ff', 'fgm', 'fga', 'fgLong', 'xpm', 'xpa', 'punts', 'puntYds', 'ret',
  'retYds', 'retTD',
];

export function blankStats() {
  const o = {};
  for (const f of STAT_FIELDS) o[f] = 0;
  return o;
}

// League-average rating that the probability formulas are centred on.
const AVG = 86;

const TEAM_FIELDS = ['yds', 'pYds', 'rYds', 'to', 'fd', 'sacks', 'top', 'plays', 'pen'];

export function simulateGame(home, away, opts = {}) {
  const T = [home, away];
  // Names used in play-by-play: city (or your team's name); codes when both teams share a city (NYG vs NYJ).
  const NM = T.map((t) => (home.short === away.short ? t.abbr : t.short));
  const R = [home.r, away.r];
  const TEXT = opts.text !== false;
  const PLAYOFF = !!opts.playoff;
  const HFA = opts.neutral ? 0 : 1.2;

  // Per-game form (upsets happen) + home field.
  const form = [gauss() * 1.8 + HFA, gauss() * 1.8];
  const rt = (ti, g) => R[ti][g] + form[ti];
  // Defensive blends of today's lineups (DE/DT, CB/S); ratings saved by older versions only have DL and DB.
  const rtx = (ti, k, old) => (R[ti][k] ?? R[ti][old]) + form[ti];

  const events = [];
  const score = [0, 0];
  const maxLead = [0, 0]; // biggest lead each side held (for comebacks and collapses)
  const qScore = [[0, 0, 0, 0], [0, 0, 0, 0]];
  const ps = {};
  const ts = [{}, {}];
  for (const f of TEAM_FIELDS) { ts[0][f] = 0; ts[1][f] = 0; }

  let q = 1, clock = 900, elapsed = 0;
  let poss = 0, ball = 25, down = 1, togo = 10;
  let over = false, inOT = false, otPoss = 0, otLen = 600;
  const openingReceiver = chance(0.5) ? 0 : 1;

  const P = (ti, g) => T[ti].lineup[g] || null;
  const st = (p) => {
    if (!p) return null;
    let s = ps[p.id];
    if (!s) {
      s = ps[p.id] = blankStats();
      s.gp = 1;
    }
    return s;
  };
  // Make sure every rostered player gets a games-played entry.
  for (const ti of [0, 1]) for (const g in T[ti].lineup) st(T[ti].lineup[g]);

  const nm = (p) => (p ? p.name : null);
  const abs = () => (poss === 0 ? ball : 100 - ball);

  function push(kind, text, extra) {
    const e = { t: elapsed, q, c: Math.max(0, clock), b: abs(), p: poss, d: down, tg: togo, s: [score[0], score[1]] };
    if (kind) {
      e.k = kind;
      if (TEXT) e.x = text;
    }
    if (extra) Object.assign(e, extra);
    events.push(e);
    return e;
  }
  const hl = (kind, fn, extra) => push(kind, TEXT ? fn() : '', extra);

  function useClock(sec) {
    clock -= sec;
    elapsed += sec;
    ts[poss].top += sec;
  }

  function spot(b, side) {
    // b = yards from `side`'s own goal line
    if (b === 50) return 'midfield';
    return b < 50 ? `${T[side].abbr} ${b}` : `${T[1 - side].abbr} ${100 - b}`;
  }

  function addScore(ti, pts) {
    score[ti] += pts;
    maxLead[ti] = Math.max(maxLead[ti], score[ti] - score[1 - ti]);
    const qi = Math.min(q, 4) - 1;
    qScore[ti][qi] += pts;
  }

  // ---- weighted player selection ----
  const wt = (p, base) => (p ? base * Math.pow(p.ovr / AVG, 2.2) : 0);
  // Lineups from before the second back and receiver (seasons already under way) keep their old shares.
  function pickTarget(o) {
    const wr = P(o, 'WR'), te = P(o, 'TE'), rb = P(o, 'RB'), wr2 = P(o, 'WR2'), rb2 = P(o, 'RB2');
    if (!wr2 && !rb2) return pickW([[wr, wt(wr, 23)], [te, wt(te, 15)], [rb, wt(rb, 10)], [null, 52]]);
    return pickW([
      [wr, wt(wr, 22)],
      [wr2, wt(wr2, 16)],
      [te, wt(te, 13)],
      [rb, wt(rb, 8)],
      [rb2, wt(rb2, 4)],
      [null, 37],
    ]);
  }
  function pickRusher(o) {
    const rb = P(o, 'RB'), rb2 = P(o, 'RB2');
    if (chance(0.05)) return P(o, 'QB');
    const w = (p, base) => (p && p.sub === 'FB' ? base * 0.6 : wt(p, base));
    if (!rb2) return rb && rb.sub === 'FB' ? pickW([[rb, 40], [null, 60]]) : pickW([[rb, wt(rb, 56)], [null, 44]]);
    // the better back gets the bigger share
    const [a, b] = !rb || (rb2.ovr > rb.ovr && rb2.sub !== 'FB') ? [rb2, rb] : [rb, rb2];
    return pickW([[a, w(a, 50)], [b, w(b, 26)], [null, 24]]);
  }
  // Lineups from before the split defense (one DL, one DB) keep their old shares.
  const oldD = (d) => !!(T[d].lineup.DL || T[d].lineup.DB);
  function pickTackler(d) {
    if (oldD(d)) return pickW([[P(d, 'LB'), wt(P(d, 'LB'), 16)], [P(d, 'DB'), wt(P(d, 'DB'), 9)], [P(d, 'DL'), wt(P(d, 'DL'), 7)], [null, 68]]);
    return pickW([[P(d, 'LB'), wt(P(d, 'LB'), 16)], [P(d, 'S'), wt(P(d, 'S'), 6)], [P(d, 'CB'), wt(P(d, 'CB'), 4)], [P(d, 'DT'), wt(P(d, 'DT'), 4)], [P(d, 'DE'), wt(P(d, 'DE'), 4)], [null, 66]]);
  }
  function pickSacker(d) {
    if (oldD(d)) return pickW([[P(d, 'DL'), wt(P(d, 'DL'), 24)], [P(d, 'LB'), wt(P(d, 'LB'), 14)], [P(d, 'DB'), wt(P(d, 'DB'), 3)], [null, 59]]);
    return pickW([[P(d, 'DE'), wt(P(d, 'DE'), 17)], [P(d, 'DT'), wt(P(d, 'DT'), 9)], [P(d, 'LB'), wt(P(d, 'LB'), 13)], [P(d, 'S'), wt(P(d, 'S'), 2)], [P(d, 'CB'), wt(P(d, 'CB'), 1)], [null, 58]]);
  }
  function pickInterceptor(d) {
    if (oldD(d)) return pickW([[P(d, 'DB'), wt(P(d, 'DB'), 27)], [P(d, 'LB'), wt(P(d, 'LB'), 10)], [P(d, 'DL'), wt(P(d, 'DL'), 2)], [null, 61]]);
    return pickW([[P(d, 'CB'), wt(P(d, 'CB'), 16)], [P(d, 'S'), wt(P(d, 'S'), 13)], [P(d, 'LB'), wt(P(d, 'LB'), 8)], [P(d, 'DE'), wt(P(d, 'DE'), 1)], [P(d, 'DT'), wt(P(d, 'DT'), 1)], [null, 61]]);
  }
  const kicker = (ti) => (P(ti, 'ST') && P(ti, 'ST').sub === 'K' ? P(ti, 'ST') : null);
  const punter = (ti) => (P(ti, 'ST') && P(ti, 'ST').sub === 'P' ? P(ti, 'ST') : null);
  const returner = (ti) => (P(ti, 'ST') && P(ti, 'ST').sub === 'KR' ? P(ti, 'ST') : null);

  // ---- possession management ----
  function startPossession(ti, yl) {
    if (inOT && otPoss >= 2 && score[0] !== score[1]) {
      over = true;
      return;
    }
    poss = ti;
    ball = clamp(yl, 1, 99);
    down = 1;
    togo = Math.min(10, 100 - ball);
    if (inOT) otPoss++;
  }

  function checkOTAfterScore(kind) {
    if (!inOT) return;
    if (kind === 'td' || kind === 'safety') over = true;
    else if (kind === 'fg' && otPoss >= 2) over = true;
  }

  function pat(ti) {
    const k = kicker(ti);
    const p = clamp(0.945 + ((R[ti].kick - 75) * 0.0025), 0.85, 0.995);
    const good = chance(p);
    if (k) {
      st(k).xpa++;
      if (good) st(k).xpm++;
    }
    if (good) addScore(ti, 1);
    return good;
  }

  function touchdown(ti, how) {
    // how(): text (called after PAT so the score shown is final)
    addScore(ti, 6);
    const good = pat(ti);
    hl('td', () => how() + (good ? '' : ' Extra point NO GOOD.'), { side: ti });
    if (inOT) {
      checkOTAfterScore('td');
      if (over) return;
    }
    kickoff(ti);
  }

  function kickoff(kickTeam) {
    if (over) return;
    const rec = 1 - kickTeam;
    const kr = returner(rec);
    useClockNoPoss(4);
    const tdP = 0.002 + (kr ? Math.max(0, kr.ovr - 74) * 0.0009 : 0);
    if (chance(tdP)) {
      const yds = ri(92, 104);
      if (kr) { const s = st(kr); s.ret++; s.retYds += 100; s.retTD++; }
      poss = rec;
      ball = 100;
      touchdown(rec, () => kr
        ? pick([`${nm(kr)} takes the kickoff ${Math.min(yds, 100)} yards to the HOUSE!`, `${nm(kr)} is GONE! Kick return touchdown!`, `Nobody touches ${nm(kr)} — ${Math.min(yds, 100)}-yard kickoff return TD!`])
        : `Kickoff return TOUCHDOWN for ${NM[rec]} — ${Math.min(yds, 100)} yards!`);
      return;
    }
    let yl = 25;
    const tbP = kr ? 0.38 : 0.58;
    if (!chance(tbP)) {
      const bonus = (R[rec].ret - 74) * 0.22;
      yl = clamp(Math.round(23 + gauss() * 6 + bonus), 8, 60);
      if (chance(0.03 + (kr ? 0.03 : 0))) yl = ri(45, 70);
      if (kr) { const s = st(kr); s.ret++; s.retYds += yl; }
    }
    startPossession(rec, yl);
    if (yl >= 45) hl('big', () => `${kr ? nm(kr) : NM[rec]} with a big return to the ${spot(yl, rec)}.`, { side: rec });
  }

  function useClockNoPoss(sec) {
    clock -= sec;
    elapsed += sec;
  }

  function turnover(newPoss, yl) {
    ts[1 - newPoss].to++;
    startPossession(newPoss, yl);
  }

  function safety(defTeam) {
    addScore(defTeam, 2);
    hl('safety', () => pick([`SAFETY! ${NM[1 - defTeam]} trapped in the end zone.`, `SAFETY! Two points for ${NM[defTeam]}.`]), { side: defTeam });
    checkOTAfterScore('safety');
    if (over) return;
    // free kick from the 20
    useClockNoPoss(4);
    startPossession(defTeam, clamp(Math.round(38 + gauss() * 6), 20, 55));
  }

  function fieldGoal() {
    const o = poss;
    const dist = 100 - ball + 17;
    const k = kicker(o);
    const base = 0.99 - Math.pow(Math.max(0, dist - 28), 1.5) * 0.003;
    const p = clamp(base + (R[o].kick - 75) * 0.004, 0.08, 0.995);
    useClock(5);
    if (k) st(k).fga++;
    const who = k ? nm(k) : `${NM[o]} kicker`;
    if (chance(p)) {
      addScore(o, 3);
      if (k) { const s = st(k); s.fgm++; s.fgLong = Math.max(s.fgLong, dist); }
      hl('fg', () => dist >= 50
        ? pick([`${who} BOOMS a ${dist}-yard field goal!`, `From ${dist} out... GOOD! ${who} has the leg.`])
        : pick([`${who} drills a ${dist}-yard field goal.`, `${who} is good from ${dist}.`, `${dist}-yard field goal is GOOD by ${who}.`]), { side: o });
      if (inOT) {
        checkOTAfterScore('fg');
        if (over) return;
      }
      kickoff(o);
    } else {
      hl('miss', () => pick([`${who}'s ${dist}-yard attempt is NO GOOD — wide ${pick(['left', 'right'])}.`, `${who} misses from ${dist}!`, `Blocked?! No — just short. ${dist}-yard try fails.`]), { side: o });
      turnover(1 - o, Math.max(20, 107 - ball));
    }
  }

  function punt() {
    const o = poss, d = 1 - o;
    const pp = punter(o);
    const dist = Math.round(clamp(43 + (R[o].punt - 74) * 0.28 + gauss() * 6.5, 25, 70));
    useClock(8);
    let land = ball + dist;
    if (pp) { const s = st(pp); s.punts++; s.puntYds += Math.min(dist, 100 - ball); }
    if (land >= 100) {
      startPossession(d, 20);
      return;
    }
    const kr = returner(d);
    let ret = 0;
    if (!chance(0.35)) {
      ret = Math.max(0, Math.round(8 + gauss() * 5 + (R[d].ret - 74) * 0.18));
      if (chance(0.003 + (kr ? Math.max(0, kr.ovr - 74) * 0.0008 : 0))) {
        if (kr) { const s = st(kr); s.ret++; s.retYds += 100 - land; s.retTD++; }
        poss = d;
        ball = 100;
        touchdown(d, () => kr ? `${nm(kr)} RETURNS THE PUNT ${100 - (100 - land)} YARDS FOR A TOUCHDOWN!` : `Punt return TOUCHDOWN, ${NM[d]}!`);
        return;
      }
      if (kr) { const s = st(kr); s.ret++; s.retYds += ret; }
    }
    const newBall = clamp(100 - land + ret, 1, 99);
    startPossession(d, newBall);
    if (newBall <= 8 && pp) hl('info', () => `${nm(pp)} pins ${NM[d]} at the ${newBall}-yard line.`, { side: o });
  }

  // ---- a single scrimmage play ----
  function scrimmage() {
    const o = poss, d = 1 - o;
    const diff = score[o] - score[d];
    const toGoal = 100 - ball;
    const late = (q === 4 && clock <= 300) || (inOT && clock <= 120);
    const hurry = (q === 2 && clock <= 120) || (q >= 4 && clock <= 300 && diff < 0);

    // Victory formation
    if (q === 4 && !inOT && diff > 0 && clock <= 40 * (5 - down) && clock <= 125) {
      const t = clock;
      useClock(t);
      ts[o].plays++;
      const qb = P(o, 'QB');
      hl('info', () => `${qb ? nm(qb) : NM[o]} takes a knee. That'll do it.`, { side: o });
      return;
    }
    // End-of-half / end-of-game field goal attempt
    if (((q === 2) || (q >= 4 && diff >= -3 && diff <= 0)) && clock <= 22 && toGoal + 17 <= 60) {
      fieldGoal();
      return;
    }
    if (down === 4) {
      const fgDist = toGoal + 17;
      const kRange = 52 + Math.round((R[o].kick - 75) * 0.25);
      const desperate = (q >= 4 && clock <= 240 && diff < 0 && (diff < -3 || fgDist > kRange)) || (inOT && otPoss >= 2 && diff < 0);
      const shortGo = (togo <= 1 && ball >= 40 && chance(0.6)) || (toGoal <= 3 && chance(0.5));
      const midGo = togo <= 3 && ball >= 55 && ball <= 70 && chance(0.25);
      if (!(desperate || shortGo || midGo)) {
        if (fgDist <= kRange && !(late && diff < -3)) return fieldGoal();
        return punt();
      }
      // otherwise go for it — fall through
    }

    ts[o].plays++;
    // play call
    let passRate = 0.55 + (rt(o, 'QB') + rt(o, 'WR') * 0.6 - rt(o, 'RB') * 1.1 - rt(o, 'OL') * 0.5) * 0.004;
    if (down >= 3 && togo >= 6) passRate += 0.28;
    if (togo <= 2) passRate -= 0.25;
    if (hurry) passRate += 0.28;
    if (q >= 4 && diff > 0 && clock <= 420) passRate -= 0.3;
    passRate = clamp(passRate, 0.15, 0.93);

    const isPass = chance(passRate);
    let gain = 0, text = null, kind = null, side = o, clockUse;
    const qb = P(o, 'QB');
    const qbS = st(qb);
    const oldDown = down;

    if (isPass) {
      const rush = rtx(d, 'PR', 'DL') * 0.6 + rt(d, 'LB') * 0.4;
      const sackP = clamp(0.066 + (rush - AVG) * 0.0028 - (rt(o, 'OL') - AVG) * 0.0019 - (rt(o, 'QB') - AVG) * 0.0007, 0.02, 0.15);
      if (chance(sackP)) {
        gain = -ri(3, 10);
        const sk = pickSacker(d);
        if (sk) st(sk).sck++;
        if (qbS) qbS.sacked++;
        ts[d].sacks++;
        clockUse = hurry ? 12 : 34;
        // strip sack
        if (chance(0.07)) {
          useClock(clockUse);
          if (sk) st(sk).ff++;
          ball = Math.max(1, ball + gain);
          const spotB = ball;
          hl('to', () => `STRIP SACK! ${sk ? nm(sk) : NM[d] + ' defense'} knocks it loose from ${qb ? nm(qb) : 'the QB'} — recovered by ${NM[d]}!`, { side: d });
          turnover(d, 100 - spotB);
          return;
        }
        if (ball + gain <= 0) {
          useClock(clockUse);
          ball = 0;
          safety(d);
          return;
        }
        if (sk && (sk.ovr >= 86 || down === 3)) {
          kind = 'sack';
          side = d;
          text = () => pick([`SACK! ${nm(sk)} drops ${qb ? nm(qb) : 'the QB'} for a loss of ${-gain}.`, `${nm(sk)} gets home! Sack, ${-gain}-yard loss.`, `${nm(sk)} with the sack — a ${-gain}-yard loss for ${NM[o]}.`]);
        }
      } else {
        const tgt = pickTarget(o);
        const tgtR = tgt ? tgt.ovr + form[o] : 78 + form[o];
        // the whole receiving corps gets open, whoever the ball goes to
        const corps = rt(o, 'WR') * 0.5 + rt(o, 'TE') * 0.3 + rt(o, 'RB') * 0.2;
        if (qbS) qbS.pAtt++;
        const tS = st(tgt);
        if (tS) tS.tgt++;
        const intP = clamp(0.0175 - (rt(o, 'QB') - AVG) * 0.0008 + (rtx(d, 'BALL', 'DB') - AVG) * 0.0007 + (rt(d, 'LB') - AVG) * 0.0002 + (hurry ? 0.012 : 0), 0.006, 0.07);
        const compP = clamp(0.662 + (rt(o, 'QB') - AVG) * 0.0062 + (tgtR - AVG) * 0.0035 + (corps - AVG) * 0.004 - (rtx(d, 'COV', 'DB') - AVG) * 0.0048 - (rush - AVG) * 0.0025 - (rt(d, 'LB') - AVG) * 0.0012 - (togo > 15 ? 0.05 : 0), 0.38, 0.84);
        const roll = Math.random();
        if (roll < intP) {
          const ip = pickInterceptor(d);
          if (ip) st(ip).dInt++;
          if (qbS) qbS.pInt++;
          const air = clamp(Math.round(10 + gauss() * 8), 0, toGoal);
          const intSpot = clamp(ball + air, 1, 99); // from offense perspective
          const back = Math.max(0, Math.round(8 + gauss() * 9));
          useClock(hurry ? 10 : 18);
          const defBall = 100 - intSpot + back;
          if (defBall >= 100 || chance(0.035 + (ip ? Math.max(0, ip.ovr - 85) * 0.004 : 0))) {
            if (ip) st(ip).dTD++;
            ts[o].to++;
            poss = d;
            ball = 100;
            touchdown(d, () => ip
              ? pick([`PICK-SIX! ${nm(ip)} jumps the route and takes it all the way back!`, `${nm(ip)} picks off ${qb ? nm(qb) : 'the pass'} and he's GONE — touchdown!`])
              : `PICK-SIX! The ${NM[d]} defense returns an interception for a touchdown!`);
            return;
          }
          hl('to', () => ip
            ? pick([`INTERCEPTED! ${nm(ip)} picks off ${qb ? nm(qb) : 'the pass'}${back > 12 ? ` and returns it ${back} yards` : ''}.`, `${nm(ip)} reads it all the way — INTERCEPTION!`, `PICKED OFF by ${nm(ip)}!`])
            : `INTERCEPTED! ${qb ? nm(qb) : 'The pass'} is picked off — ${NM[d]} ball.`, { side: d });
          turnover(d, clamp(defBall, 1, 99));
          return;
        } else if (roll < intP + compP) {
          const base = !tgt ? 11.6 : tgt.g === 'WR' ? 13.9 : tgt.g === 'TE' ? 11.7 : 8.8;
          const bigP = clamp(0.045 + (tgtR - rtx(d, 'DEEP', 'DB')) * 0.003 + (corps - AVG) * 0.0015 + (rt(o, 'QB') - AVG) * 0.0012, 0.015, 0.12);
          if (chance(bigP)) gain = ri(24, 75);
          else gain = Math.max(-2, Math.round(base * (0.35 + Math.random() * 0.9) + gauss() * 2.5));
          if (togo >= 8 && down >= 3 && gain < togo && chance(0.25)) gain = togo + ri(0, 4);
          gain = Math.min(gain, toGoal);
          if (qbS) { qbS.pCmp++; qbS.pYds += gain; }
          if (tS) { tS.rec++; tS.recYds += gain; tS.recLong = Math.max(tS.recLong, gain); }
          ts[o].pYds += gain;
          const tk = gain < toGoal ? pickTackler(d) : null;
          if (tk) st(tk).tkl++;
          clockUse = hurry ? ri(9, 16) : ri(27, 40);
          if (gain >= toGoal) {
            useClock(hurry ? 8 : 10);
            if (qbS) qbS.pTD++;
            if (tS) tS.recTD++;
            ts[o].yds += gain;
            ball = 100;
            touchdown(o, () => {
              const q1 = qb ? nm(qb) : NM[o];
              if (tgt) return pick([
                `TOUCHDOWN! ${q1} finds ${nm(tgt)} for ${gain} yards!`,
                `TOUCHDOWN! ${nm(tgt)} hauls in a ${gain}-yard strike from ${q1}!`,
                gain >= 30 ? `${q1} goes deep... ${nm(tgt)}! ${gain}-yard TOUCHDOWN!` : `${q1} to ${nm(tgt)} — TOUCHDOWN from ${gain} out!`,
              ]);
              return pick([`TOUCHDOWN! ${q1} hits an open man for a ${gain}-yard score!`, `${q1} threads it in — ${gain}-yard TOUCHDOWN pass!`]);
            });
            return;
          }
          if (gain >= 20) {
            kind = 'big';
            text = () => {
              const q1 = qb ? nm(qb) : NM[o];
              if (tgt) return pick([`${q1} hits ${nm(tgt)} for ${gain} yards!`, `${nm(tgt)} makes the grab — ${gain}-yard gain.`, `${q1} airs it out to ${nm(tgt)}: ${gain} yards to the ${spot(Math.min(99, ball + gain), o)}.`]);
              return pick([`${q1} connects downfield for ${gain} yards.`, `${q1} finds a teammate open for ${gain}.`]);
            };
          }
        } else {
          // incomplete
          clockUse = ri(5, 8);
          if (down === 4) {
            kind = 'to';
            side = d;
            text = () => `Incomplete on 4th down! Turnover on downs, ${NM[d]} ball.`;
          }
          gain = 0;
          useClock(clockUse);
          return afterPlay(0, kind, text, side, oldDown, true);
        }
      }
    } else {
      // run
      const carrier = pickRusher(o);
      const cS = st(carrier);
      const isQB = carrier && carrier.g === 'QB';
      const rbR = carrier ? carrier.ovr + form[o] : 76 + form[o];
      const mean = 4.6 + (rbR - AVG) * 0.065 + (rt(o, 'OL') - AVG) * 0.03 - (rtx(d, 'RD', 'DL') - AVG) * 0.05 - (rt(d, 'LB') - AVG) * 0.022;
      const stuffP = clamp(0.17 + (rtx(d, 'RD', 'DL') - AVG) * 0.005 - (rt(o, 'OL') - AVG) * 0.003, 0.07, 0.3);
      const breakP = clamp(0.03 + (rbR - AVG) * 0.0022 + (rt(o, 'OL') - rt(d, 'LB')) * 0.0006, 0.008, 0.08);
      if (chance(stuffP)) gain = -ri(0, 3);
      else if (chance(breakP)) gain = ri(14, 70);
      else gain = Math.max(-2, Math.round(mean + gauss() * 2.8));
      if (togo <= 2 && gain < togo && chance(0.35)) gain = togo;
      gain = Math.min(gain, toGoal);
      if (cS) { cS.rAtt++; cS.rYds += gain; cS.rLong = Math.max(cS.rLong, gain); }
      ts[o].rYds += gain;
      clockUse = hurry ? ri(12, 18) : ri(30, 41);
      // fumble
      if (chance(0.0075 - (rbR - AVG) * 0.0002) && gain < toGoal) {
        const ff = pickTackler(d);
        if (ff) st(ff).ff++;
        if (cS) cS.fum++;
        if (chance(0.55)) {
          useClock(clockUse);
          ball = clamp(ball + gain, 1, 99);
          const spotB = ball;
          hl('to', () => `FUMBLE! ${carrier ? nm(carrier) : NM[o] + ' ball carrier'} coughs it up${ff ? ` — forced by ${nm(ff)}` : ''}. ${NM[d]} ball!`, { side: d });
          turnover(d, 100 - spotB);
          return;
        }
      }
      if (ball + gain <= 0) {
        useClock(clockUse);
        ball = 0;
        safety(d);
        return;
      }
      if (gain >= toGoal) {
        useClock(hurry ? 8 : 10);
        if (cS) cS.rTD++;
        ts[o].yds += gain;
        ball = 100;
        touchdown(o, () => {
          const who = carrier ? nm(carrier) : NM[o];
          if (gain >= 25) return pick([`${who} BREAKS FREE — ${gain} yards to the house! TOUCHDOWN!`, `TOUCHDOWN! ${who} outruns everybody for ${gain} yards!`]);
          if (isQB) return pick([`TOUCHDOWN! ${who} keeps it and scores from ${gain} out!`, `${who} sneaks it in! TOUCHDOWN!`]);
          return pick([`TOUCHDOWN! ${who} punches it in from ${gain} yard${gain === 1 ? '' : 's'} out.`, `${who} powers in from the ${gain}! TOUCHDOWN!`, `TOUCHDOWN ${NM[o]}! ${who} finds the end zone from ${gain}.`]);
        });
        return;
      }
      const tk = pickTackler(d);
      if (tk) st(tk).tkl++;
      if (gain >= 18) {
        kind = 'big';
        text = () => {
          const who = carrier ? nm(carrier) : `${NM[o]} runner`;
          return pick([`${who} rips off a ${gain}-yard run!`, `${who} bounces outside — ${gain} yards!`, `Big hole and ${who} hits it for ${gain}.`]);
        };
      } else if (gain < 0 && tk && tk.ovr >= 90 && chance(0.4)) {
        kind = 'info';
        side = d;
        text = () => `${nm(tk)} blows up the run for a loss of ${-gain}.`;
      }
    }
    useClock(clockUse);
    afterPlay(gain, kind, text, side, oldDown, false);
  }

  function afterPlay(gain, kind, text, side, oldDown, incomplete) {
    const o = poss;
    ball += gain;
    ts[o].yds += gain;
    if (gain >= togo) {
      ts[o].fd++;
      if (oldDown === 4 && !kind) {
        kind = 'info';
        text = () => `4th-down conversion for ${NM[o]}!`;
      }
      down = 1;
      togo = Math.min(10, 100 - ball);
    } else {
      down++;
      togo -= gain;
      if (down > 4) {
        if (!kind || kind === 'big') {
          kind = 'to';
          side = 1 - o;
          text = () => `Stopped on 4th down! ${NM[1 - o]} ball.`;
        }
        if (kind) push(kind, text ? text() : '', { side });
        ts[o].to++;
        startPossession(1 - o, 100 - ball);
        return;
      }
    }
    if (kind) push(kind, TEXT && text ? text() : '', { side });
    else push(null);
  }

  const qName = (n) => (n <= 4 ? ['1st', '2nd', '3rd', '4th'][n - 1] : n === 5 ? 'OT' : `${n - 4}OT`);

  function endOfPeriod() {
    clock = 0;
    if (q === 1 || q === 3) {
      hl('period', () => `End of the ${qName(q)} quarter — ${T[0].abbr} ${score[0]}, ${T[1].abbr} ${score[1]}.`);
      q++;
      clock = 900;
      return;
    }
    if (q === 2) {
      hl('period', () => `HALFTIME — ${T[0].abbr} ${score[0]}, ${T[1].abbr} ${score[1]}.`);
      q = 3;
      clock = 900;
      kickoff(openingReceiver);
      return;
    }
    // end of regulation or OT period
    if (score[0] !== score[1]) {
      over = true;
      return;
    }
    if (q >= 5 && !PLAYOFF) {
      over = true; // regular season tie
      return;
    }
    hl('period', () => (q === 4 ? `End of regulation: ${score[0]}–${score[1]}. We're going to OVERTIME!` : `Still tied — another overtime period!`));
    q++;
    inOT = true;
    otLen = PLAYOFF ? 900 : 600;
    clock = otLen;
    if (q === 5) {
      otPoss = 0;
      kickoff(chance(0.5) ? 0 : 1);
    }
  }

  // ---- game loop ----
  hl('period', () => `Kickoff! ${NM[1]} at ${NM[0]}.`);
  kickoff(1 - openingReceiver);
  let guard = 0;
  while (!over && guard++ < 600) {
    if (clock <= 0) {
      endOfPeriod();
      continue;
    }
    scrimmage();
  }
  const ot = q >= 5;
  hl('final', () => `FINAL${ot ? ' (OT)' : ''}: ${NM[0]} ${score[0]}, ${NM[1]} ${score[1]}.`);

  return {
    score: [score[0], score[1]],
    qScore,
    maxLead,
    ot,
    events,
    box: { players: ps, teams: ts },
    length: elapsed,
  };
}

/** A single number used for "player of the game" / MVP-style comparisons. */
export function impact(p, s) {
  if (!s) return 0;
  const off = s.pYds / 25 + s.pTD * 4 - s.pInt * 2.5 - s.sacked * 0.3 + s.rYds / 10 + s.rTD * 6 + s.recYds / 10 + s.recTD * 6 + s.rec * 0.4 - s.fum * 2;
  const def = s.tkl * 0.9 + s.sck * 4.5 + s.dInt * 5.5 + s.dTD * 6 + s.ff * 3;
  const stt = s.fgm * 3 + s.xpm + s.retTD * 6 + s.retYds / 25 + (s.punts ? (s.puntYds / s.punts - 40) * 0.6 : 0);
  return off + def + stt;
}

export function statLine(p, s) {
  if (!s) return '';
  const parts = [];
  if (s.pAtt) parts.push(`${s.pCmp}/${s.pAtt}, ${s.pYds} yds, ${s.pTD} TD${s.pInt ? `, ${s.pInt} INT` : ''}`);
  if (s.rAtt && (p.g !== 'QB' || s.rYds >= 15 || s.rTD)) parts.push(`${s.rAtt} car, ${s.rYds} yds${s.rTD ? `, ${s.rTD} TD` : ''}`);
  if (s.rec || (s.tgt && p.g !== 'QB')) parts.push(`${s.rec} rec, ${s.recYds} yds${s.recTD ? `, ${s.recTD} TD` : ''}`);
  if (s.tkl || s.sck || s.dInt) {
    const d = [];
    if (s.tkl) d.push(`${s.tkl} tkl`);
    if (s.sck) d.push(`${s.sck} sk`);
    if (s.dInt) d.push(`${s.dInt} INT`);
    if (s.ff) d.push(`${s.ff} FF`);
    if (s.dTD) d.push(`${s.dTD} TD`);
    parts.push(d.join(', '));
  }
  if (s.fga || s.xpa) parts.push(`${s.fgm}/${s.fga} FG${s.fgLong ? ` (long ${s.fgLong})` : ''}, ${s.xpm}/${s.xpa} XP`);
  if (s.punts) parts.push(`${s.punts} punts, ${(s.puntYds / s.punts).toFixed(1)} avg`);
  if (s.ret) parts.push(`${s.ret} ret, ${s.retYds} yds${s.retTD ? `, ${s.retTD} TD` : ''}`);
  if (p.g === 'OL') parts.push('Anchored the line');
  return parts.join(' · ') || '—';
}
