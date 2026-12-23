// What the designer wants, in targets.json, against what the matches show. Nothing is called a pass or a fail unless
// the matches are enough to be sure; the rest is "unsure".
const { Z, round, wilson, spread, se } = require('./stats');
const { bar } = require('./analyse');

const WHOLE = { spread: 'spread of win rates', left: 'left side wins', first: 'who starts wins', draws: 'draws', length: 'match length' };
const KEYS = ['pieces', 'groups', 'only', 'skill', ...Object.keys(WHOLE)];

// -> a list of mistakes in targets.json
function problems(game, t, at = '') {
  const bad = [], groups = new Set(Object.keys(game.data).map((id) => game.info(id).group).filter(Boolean));
  const range = (name, r) => { if (!Array.isArray(r) || r.length !== 2 || !r.every((x) => typeof x === 'number') || r[0] > r[1]) bad.push(`${at}${name}: give the lowest and highest value, such as [0.45, 0.55]`); else if (name !== 'length' && (r[0] < 0 || r[1] > 1)) bad.push(`${at}${name}: write 45% as 0.45`); };
  if (!t || typeof t !== 'object' || Array.isArray(t)) return [`${at}targets must be an object, such as { "pieces": [0.45, 0.55] }`];
  for (const k in t) {
    if (!KEYS.includes(k)) bad.push(`${at}${k}: unknown. Known are ${KEYS.join(', ')}`);
    else if (k === 'groups') for (const g in t.groups) groups.has(g) ? range(`groups ${g}`, t.groups[g]) : bad.push(`${at}groups: there is no group "${g}"${groups.size ? `, only ${[...groups].join(', ')}` : ''}`);
    else if (k === 'only') for (const id in t.only) Object.hasOwn(game.data, id) ? range(`only ${id}`, t.only[id]) : bad.push(`${at}only: there is no piece "${id}"`);
    else if (k !== 'skill') range(k, t[k]);
    else if (at) bad.push(`${at}skill inside skill`);
    else for (const s in t.skill) +s >= 0 && +s <= 1 ? bad.push(...problems(game, t.skill[s], `skill ${s}: `)) : bad.push(`skill ${s}: a level is a number from 0 to 1`);
  }
  if (!at && !bad.length && !Object.keys(t).length) bad.push('targets.json is empty');
  return bad;
}

const judge = (row) => ({ ...row, value: round(row.value), low: round(row.low), high: round(row.high), status: row.low >= row.range[0] && row.high <= row.range[1] ? 'pass' : row.high < row.range[0] || row.low > row.range[1] ? 'fail' : 'unsure' });
// style: how far the win rate may be off because of who plays
const rate = (p, n, z, style = 0) => { const [low, high] = wilson(p, n, z), more = z * style; return { value: p, low: p - Math.hypot(p - low, more), high: p + Math.hypot(high - p, more) }; };

// One line per target. rows: win rates per piece; m: sums over all matches.
function results(t, rows, m) {
  const out = [], wanted = rows.map((r) => [r, (t.only || {})[r.id] || (t.groups || {})[r.group] || t.pieces]).filter(([, range]) => range);
  const z = Math.max(Z, bar(wanted.length)); // among many pieces some look bad by luck
  for (const [r, range] of wanted) out.push(judge({ target: 'pieces', id: r.id, name: r.name, games: r.games, range, ...rate(r.winRate, r.games, z, m.style) }));
  const whole = {
    left: () => rate(m.left, m.matches, Z),
    first: () => m.started && rate(m.first / m.started, m.started, Z),
    draws: () => rate(m.draws, m.matches, Z),
    length: () => { const e = Z * Math.sqrt(Math.max(0, m.squares / m.matches - m.length ** 2) / m.matches); return { value: m.length, low: m.length - e, high: m.length + e }; },
    spread: () => {
      const n = rows.length, noise = rows.map((r) => se(r) ** 2), square = rows.reduce((s, r, i) => s + (r.winRate - 0.5) ** 2 - noise[i], 0) / n;
      const e = Z * Math.sqrt(rows.reduce((s, r, i) => s + 4 * (r.winRate - 0.5) ** 2 * noise[i] + 2 * noise[i] ** 2, 0)) / n, root = (x) => Math.sqrt(Math.max(0, x));
      return { value: spread(rows).corrected, low: root(square - e), high: root(square + e) };
    },
  };
  for (const k in WHOLE) if (t[k]) { const found = whole[k](); if (found) out.push(judge({ target: k, name: WHOLE[k], range: t[k], ...found })); else out.push({ target: k, name: WHOLE[k], range: t[k], status: 'unsure', note: 'the game does not say who starts' }); }
  return out;
}

const outside = (r, x = r.value) => Math.max(0, r.range[0] - x, x - r.range[1]);
// What changed since the accepted run. shifts: per piece [games, sum, sum of squares] of the differences in the very same matches.
function compare(now, before, shifts) {
  const was = Object.fromEntries(before.map((r) => [`${r.target} ${r.id}`, r]));
  const need = Math.max(Z, bar(now.filter((r) => r.id).length));
  return now.map((r) => {
    const b = was[`${r.target} ${r.id}`];
    if (!b || b.value === undefined || r.value === undefined) return { ...r, broken: r.status === 'fail' };
    const wide = r.id ? need : Z, of = (x) => (x.high - x.low) / 2 / wide;
    let change = r.value - b.value, noise = Math.hypot(of(r), of(b));
    const s = r.id && shifts && shifts[r.id];
    if (s) { change = s[1] / s[0]; noise = Math.sqrt(Math.max(0, s[2] / s[0] - change ** 2) / s[0]); }
    const moved = Math.abs(change) >= (r.target === 'length' ? 0.02 * b.value : 0.01) && Math.abs(change) > Math.max(3, wide) * noise;
    return { ...r, was: b.value, wasStatus: b.status, change: round(change), moved, broken: r.status === 'fail' && moved && outside(r) > outside(r, b.value) };
  });
}
// A closer look at the pieces an update changed. extra: per piece [more games, their points].
// These pieces were named beforehand, so only they count as tests.
function closer(rows, extra, style) {
  const z = Math.max(Z, bar(Object.keys(extra).length));
  return rows.map((r) => {
    const s = r.id && extra[r.id];
    if (!s) return r;
    const games = r.games + s[0], now = judge({ ...r, plain: r, games, ...rate((r.value * r.games + s[1]) / games, games, z, style) });
    return r.was === undefined ? { ...now, broken: now.status === 'fail' } : settle(now, now.change, r.moved);
  });
}
const settle = (r, change, moved) => { const was = round(r.value - change); return { ...r, was, change: round(change), moved, broken: r.status === 'fail' && moved && outside(r) > outside(r, was) }; };
// Did the numbers do it? shifts: per piece [games, points with the old numbers, sum and sum of squares of what the new ones add].
function blame(rows, shifts) {
  const z = Math.max(3, bar(Object.keys(shifts).length));
  return rows.map((r) => {
    const s = r.id && shifts[r.id];
    if (!s) return r;
    const change = s[2] / s[0], noise = Math.sqrt(Math.max(0, s[3] / s[0] - change ** 2) / s[0]);
    return settle(r, change, Math.abs(change) >= 0.01 && Math.abs(change) > z * noise);
  });
}
// How many matches would settle half of the unsure targets?
function enough(rows, matches) {
  const need = rows.filter((r) => r.status === 'unsure' && r.value !== undefined).map((r) => ((r.high - r.low) / 2 / Math.max(1e-9, Math.min(...r.range.map((x) => Math.abs(x - r.value))))) ** 2).sort((a, b) => a - b);
  return need.length ? Math.ceil((matches * need[Math.floor((need.length - 1) / 2)]) / 1000) * 1000 : 0;
}
module.exports = { problems, results, compare, closer, blame, enough };
