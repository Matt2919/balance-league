// Finds out where a piece does better or worse than usual: on a map, on one side, in long matches, next to a certain
// partner or against a certain opponent. Works on simulated matches and on real ones.
// A match is { loadouts: [ids, ids], winner: 0 | 1 | null, length?, scene?, first?, skill?, tags?, moves? }
const { round } = require('./stats');

const logit = (p) => Math.log(p / (1 - p));
const chance = (x) => 1 / (1 + Math.exp(-x));
const points = (m, side) => (m.winner == null ? 0.5 : m.winner === side ? 1 : 0);
// Many things are tested at once, so the more tests, the more a result must stand out before it counts.
const bar = (tests) => Math.sqrt(2 * Math.log(Math.max(2, tests))) + 0.5;
const safe = (s) => (s.points + 1) / (s.games + 2); // never exactly 0 or 1

function tally() {
  const all = new Map();
  return { all, add(key, p, more) { let s = all.get(key); if (!s) all.set(key, (s = { ...more, games: 0, points: 0 })); s.games += 1; s.points += p; } };
}
function pieces(matches) {
  const t = tally();
  for (const m of matches) m.loadouts.forEach((ids, side) => ids.forEach((id) => t.add(id, points(m, side))));
  return t.all;
}
const mark = (rows) => {
  const need = bar(rows.length);
  for (const r of rows) { r.sure = Math.abs(r.z) > need; r.z = round(r.z, 2); }
  return rows.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
};

// Conditions a match can have. Each gives a value per side, or undefined when it does not apply.
function conditions(matches) {
  const lengths = matches.map((m) => m.length).filter((x) => x > 0).sort((a, b) => a - b), cut = [1, 2].map((k) => lengths[Math.floor((lengths.length * k) / 3)]);
  const out = { map: (m) => m.scene, side: (m, side) => (side ? 'right' : 'left'), start: (m, side) => (m.first == null ? undefined : m.first === side ? 'moves first' : 'moves second'), skill: (m) => m.skill };
  if (cut[1] > cut[0]) out.length = (m) => (!m.length ? undefined : m.length < cut[0] ? 'short' : m.length < cut[1] ? 'middle' : 'long');
  for (const k of new Set(matches.flatMap((m) => Object.keys(m.tags || {})))) out[k] = (m) => (Array.isArray(m.tags?.[k]) ? undefined : m.tags?.[k]);
  return out;
}
// For every condition: how the matches went, and which pieces do better or worse there than elsewhere.
function byCondition(matches, all) {
  const matchRows = [], rows = [];
  for (const [what, of] of Object.entries(conditions(matches))) {
    const sums = new Map(), t = tally();
    for (const m of matches) [0, 1].forEach((side) => {
      const value = of(m, side);
      if (value === undefined || value === null) return;
      let s = sums.get(value);
      if (!s) sums.set(value, (s = { condition: what, value: String(value), sides: 0, points: 0, left: 0, draws: 0, length: 0 }));
      s.sides += 1; s.points += points(m, side); s.left += side ? 0 : 1; s.draws += m.winner == null ? 1 : 0; s.length += m.length || 0;
      for (const id of m.loadouts[side]) t.add(`${value}\n${id}`, points(m, side), { condition: what, value: String(value), id });
    });
    if (sums.size < 2) continue; // it never changes
    const everywhere = [...sums.values()].reduce((o, s) => ({ games: o.games + s.sides, points: o.points + s.points }), { games: 0, points: 0 });
    for (const s of sums.values()) matchRows.push({ condition: s.condition, value: s.value, sides: s.sides, winRate: round(s.points / s.sides), draws: round(s.draws / s.sides), averageLength: round(s.length / s.sides, 1) });
    for (const r of t.all.values()) {
      // what the condition does to everybody is taken out, so that a piece is not praised for standing on the better side
      const whole = all.get(r.id), rest = { games: whole.games - r.games, points: whole.points - r.points }, s = sums.get([...sums.keys()].find((k) => String(k) === r.value));
      if (r.games < 20 || rest.games < 20) continue;
      const base = logit(safe({ games: s.sides, points: s.points })) - logit(safe({ games: everywhere.games - s.sides, points: everywhere.points - s.points }));
      const usual = chance(logit(safe(rest)) + base), p = r.points / r.games;
      rows.push({ condition: what, value: r.value, id: r.id, games: r.games, winRate: round(p), expected: round(usual), change: round(p - usual), z: (p - usual) / Math.sqrt(usual * (1 - usual) * (1 / r.games + 1 / rest.games)) });
    }
  }
  return { conditions: matchRows, pieces: mark(rows) };
}

// Two pieces together, or against each other, compared with what their own win rates promise.
function couples(matches, all, against) {
  const t = tally();
  for (const m of matches) {
    const [a, b] = m.loadouts;
    if (against) for (const x of a) for (const y of b) { if (x === y) continue; const swap = x > y; t.add(swap ? `${y}\n${x}` : `${x}\n${y}`, points(m, swap ? 1 : 0), swap ? { a: y, b: x } : { a: x, b: y }); }
    else m.loadouts.forEach((ids, side) => ids.forEach((x, i) => ids.slice(i + 1).forEach((y) => { const [p, q] = x < y ? [x, y] : [y, x]; t.add(`${p}\n${q}`, points(m, side), { a: p, b: q }); })));
  }
  const rows = [], rate = (id) => logit(safe(all.get(id)));
  let thin = 0;
  for (const r of t.all.values()) {
    if (r.games < 20) { thin += 1; continue; }
    const expected = chance(rate(r.a) + (against ? -1 : 1) * rate(r.b)), p = r.points / r.games;
    rows.push({ a: r.a, b: r.b, games: r.games, winRate: round(p), expected: round(expected), change: round(p - expected), z: (p - expected) / Math.sqrt((expected * (1 - expected)) / r.games) });
  }
  return { rows: mark(rows), thin };
}

// How often each action was chosen when it was possible, and how sides that used it did. With one piece a side, per piece.
function moves(matches) {
  const t = new Map();
  for (const m of matches) (m.moves || []).forEach((list, side) => {
    const id = m.loadouts[side].length === 1 ? m.loadouts[side][0] : undefined;
    for (const [action, [could, did]] of Object.entries(list)) {
      const key = `${id}\n${action}`, s = t.get(key) || { id, action, could: 0, did: 0, sides: 0, points: 0 };
      s.could += could; s.did += did;
      if (did) { s.sides += 1; s.points += points(m, side); }
      t.set(key, s);
    }
  });
  return [...t.values()].map((s) => ({ id: s.id, action: s.action, possible: s.could, used: s.did, share: round(s.did / s.could), winRateWhenUsed: s.sides ? round(s.points / s.sides) : null })).sort((a, b) => (a.id || '').localeCompare(b.id || '') || b.share - a.share);
}

function analyse(matches) {
  const all = pieces(matches), where = byCondition(matches, all), size = Math.max(...matches.flatMap((m) => m.loadouts.map((l) => l.length)));
  const pairs = size > 1 ? couples(matches, all, false) : { rows: [], thin: 0 }, matchups = couples(matches, all, true);
  return { conditions: where.conditions, pieces: where.pieces, pairs: pairs.rows, matchups: matchups.rows, tooRare: { pairs: pairs.thin, matchups: matchups.thin }, moves: moves(matches) };
}
module.exports = { analyse, pieces, bar, chance, logit, safe };
