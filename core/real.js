// What really happened: matches seen in videos, written down by an agent, or exported from the game as a log.
// observations/*.json: { source, by, matches: [{ loadouts, winner, length?, skill?, scene?, sure? }] }
// observations/*.csv:  columns left, right (ids with a space or ; between them), winner (left, right or draw), skill, scene, length, anything else
const fs = require('fs');
const { rows } = require('./data');
const { pieces, bar, chance, logit, safe } = require('./analyse');
const { round, wilson } = require('./stats');

const WINNER = { left: 0, 0: 0, right: 1, 1: 1, draw: null };
function fromCsv(text) {
  return rows(text).map((r, i) => {
    const w = String(r.winner ?? '').trim().toLowerCase();
    if (r.left === undefined || r.right === undefined) throw new Error('needs the columns left, right and winner');
    if (!Object.hasOwn(WINNER, w)) throw new Error(`row ${i + 2}: the winner is "${r.winner}", not left, right or draw`);
    const { left, right, winner, length, skill, scene, ...tags } = r; // any other column is something to compare by
    return { tags, ...(scene && { scene }), loadouts: [left, right].map((s) => s.split(/[\s;]+/).filter(Boolean)), winner: WINNER[w], ...(length && { length: +length }), ...(skill && { skill: isNaN(skill) ? skill : +skill }) };
  });
}
// -> { matches: those to count, unsure, sources }
function load(game, file) {
  const dir = file('observations'), out = { matches: [], unsure: 0, sources: [] };
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => /\.(json|csv)$/.test(x)).sort()) {
    const text = fs.readFileSync(file('observations', f), 'utf8');
    let list, by = 'log';
    try {
      if (f.endsWith('.csv')) list = fromCsv(text);
      else { const j = JSON.parse(text); list = j.matches; by = j.by; }
      if (!Array.isArray(list)) throw new Error('needs a list called "matches"');
    } catch (e) { throw new Error(`observations/${f}: ${e.message}`); }
    let used = 0;
    list.forEach((m, i) => {
      if (m.sure === false) { out.unsure += 1; return; }
      const wrong = !Array.isArray(m.loadouts) || m.loadouts.length !== 2 ? 'needs two loadouts' : ![0, 1, null].includes(m.winner) ? 'the winner must be 0, 1 or null' : m.loadouts.flat().filter((id) => !Object.hasOwn(game.data, id)).map((id) => `no piece "${id}"`)[0];
      if (wrong) throw new Error(`observations/${f}: match ${i + 1}: ${wrong}`);
      out.matches.push({ ...m, source: f });
      used += 1;
    });
    out.sources.push({ file: f, by, matches: used });
  }
  return out;
}

// Real win rates next to simulated ones. `sim` has the rows of a measurement.
function compare(game, list, sim = []) {
  const all = pieces(list), was = Object.fromEntries(sim.map((r) => [r.id, r.winRate])), rowsOut = [], need = bar(all.size);
  for (const [id, s] of all) {
    const p = s.points / s.games, soft = safe(s);
    rowsOut.push({ id, name: game.info(id).name, games: s.games, pickRate: round(s.games / (2 * list.length)), winRate: round(p), ci95: wilson(p, s.games), noise: Math.sqrt((soft * (1 - soft)) / s.games), simulated: was[id] });
  }
  // How far simulation and reality lie apart beyond luck. It decides how much each of them counts.
  const both = rowsOut.filter((r) => r.simulated !== undefined && r.games >= 10);
  const gap = both.length < 5 ? 0.1 : Math.sqrt(Math.max(0.02 ** 2, both.reduce((s, r) => s + (r.winRate - r.simulated) ** 2 - r.noise ** 2, 0) / both.length));
  for (const r of rowsOut) {
    if (r.simulated !== undefined) {
      const trust = gap ** 2 / (gap ** 2 + r.noise ** 2);
      r.together = round(r.simulated + trust * (r.winRate - r.simulated));
      r.differs = Math.abs(r.winRate - r.simulated) > need * r.noise;
    }
    r.noise = round(r.noise);
  }
  return { gap: both.length < 5 ? null : round(gap), rows: rowsOut.sort((a, b) => b.games - a.games) };
}
// Which simulated skill level explains the real results best? Log-likelihood of every match at each level.
function level(list, skill) {
  const at = skill.summary.levels.map((_, i) => Object.fromEntries(skill.pieces.map((p) => [p.id, logit(Math.max(0.01, Math.min(0.99, p.winRates[i])))])));
  const fit = at.map((r) => list.reduce((s, m) => {
    if (!m.loadouts[1].length) return s;
    const sum = (ids) => ids.reduce((x, id) => x + (r[id] || 0), 0), p = chance(sum(m.loadouts[0]) - sum(m.loadouts[1]));
    return s + (m.winner == null ? (Math.log(p) + Math.log(1 - p)) / 2 : Math.log(m.winner === 0 ? p : 1 - p));
  }, 0));
  const best = Math.max(...fit), like = skill.summary.levels.filter((_, i) => best - fit[i] < 2);
  return { levels: skill.summary.levels, worseThanBest: fit.map((x) => round(best - x, 1)), like };
}
const shift = (file) => {
  if (!fs.existsSync(file('results/real.json'))) throw new Error('Run "real" first.');
  return Object.fromEntries(JSON.parse(fs.readFileSync(file('results/real.json'), 'utf8')).pieces.filter((r) => r.together !== undefined).map((r) => [r.id, r.together - r.simulated]));
};
// The teams people really bring, as loadouts to draw from.
function drafts(game) {
  const { matches } = load(game, (...p) => require('path').join(game.dir, ...p)), out = [];
  let odd = 0;
  for (const ids of matches.flatMap((m) => m.loadouts)) if (ids.length) try { out.push(game.loadout({ picks: ids })); } catch { odd += 1; }
  if (out.length < 2) throw new Error('There are not enough real matches with full teams in observations/.');
  if (odd) console.log(`${odd} teams break the rules of a loadout and are left out.`);
  return out;
}
module.exports = { load, compare, level, shift, drafts };
