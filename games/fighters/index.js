// A small one-on-one fighting game. Both fighters choose at the same moment, so it is a game of distance and guessing.
// Light beats throw and stops heavy, throw beats block, heavy breaks half of a block, block stops the rest.
const fighter = (name, hp, walk, light, heavy, grab, special) => ({ name, hp, walk, light: { damage: light[0], reach: light[1] }, heavy: { damage: heavy[0], reach: heavy[1] }, grab: { damage: grab, reach: 1 }, special: { damage: special[0], reach: special[1] } });
const data = {
  ash: fighter('Ash', 60, 1, [8, 2], [16, 3], 14, [24, 4]),
  bruno: fighter('Bruno', 78, 1, [9, 1], [22, 2], 22, [30, 2]),
  cleo: fighter('Cleo', 51, 2, [8, 2], [14, 2], 12, [22, 3]),
  dirk: fighter('Dirk', 60, 1, [6, 3], [14, 4], 10, [20, 5]),
  elke: fighter('Elke', 54, 1, [5, 2], [12, 3], 10, [20, 8]),
  finn: fighter('Finn', 57, 2, [10, 1], [16, 2], 16, [20, 2]),
  gara: fighter('Gara', 69, 1, [7, 2], [20, 3], 16, [26, 3]),
  hugo: fighter('Hugo', 84, 1, [7, 1], [18, 2], 28, [24, 1]),
  iris: fighter('Iris', 48, 2, [9, 3], [15, 3], 10, [22, 4]),
  jett: fighter('Jett', 63, 1, [9, 2], [15, 2], 14, [28, 3]),
};
const MOVES = ['near', 'away', 'block', 'light', 'heavy', 'grab', 'special'];
const rules = { far: 6, energy: 4, ticks: 60 };
const HARD = { special: 0.6, grab: 0.3, heavy: 0.1 }; // how often a beginner's input fails

const start = ({ loadouts }) => ({ tick: 0, gap: 4, first: null, f: loadouts.map(([id]) => ({ id, hp: data[id].hp, energy: 0 })) });
const turn = (state) => (state.first ? 1 : 0); // fighter 1 is never told what fighter 0 chose
const actions = (state) => MOVES.filter((m) => m !== 'special' || state.f[turn(state)].energy >= rules.energy);

function act(state, move) {
  if (!state.first) { state.first = move; return; }
  const moves = [state.first, move], F = state.f;
  state.first = null;
  state.tick += 1;
  moves.forEach((m, i) => { const w = data[F[i].id].walk; state.gap += m === 'near' ? -w : m === 'away' ? w : 0; });
  state.gap = Math.max(1, Math.min(rules.far, state.gap));
  const lands = moves.map((m, i) => { const a = data[F[i].id][m]; return !!(a && a.damage && state.gap <= a.reach); });
  // a light hit stops a heavy and a throw; a throw misses someone who steps away
  const works = moves.map((m, i) => lands[i] && !((m === 'heavy' || m === 'grab') && moves[1 - i] === 'light' && lands[1 - i]) && !(m === 'grab' && moves[1 - i] === 'away'));
  works.forEach((ok, i) => {
    const m = moves[i], foe = F[1 - i];
    if (m === 'special') F[i].energy -= rules.energy;
    if (!ok) return;
    const guard = moves[1 - i] !== 'block' || m === 'grab' ? 1 : m === 'heavy' ? 0.5 : 0.1;
    foe.hp -= data[F[i].id][m].damage * guard;
    if (guard === 1) state.gap = Math.min(rules.far, state.gap + 1);
  });
  F.forEach((f, i) => { f.energy = Math.min(rules.energy, f.energy + (moves[i] === 'block' ? 1 : 0.5)); });
}
function result(state) {
  if (state.first) return null;
  const share = state.f.map((f) => f.hp / data[f.id].hp), out = share.map((s) => s <= 0);
  if (!out[0] && !out[1] && state.tick < rules.ticks) return null;
  if (out[0] && out[1]) return { winner: null, reason: 'double knockout' };
  const d = share[0] - share[1];
  return { winner: Math.abs(d) < 1e-9 ? null : d > 0 ? 0 : 1, reason: out[0] || out[1] ? 'knockout' : 'time' };
}

function observe(state, who) {
  const see = (f) => { const d = data[f.id]; return [f.hp / 60, f.energy / rules.energy, d.walk - 1].concat(['light', 'heavy', 'grab', 'special'].flatMap((m) => [d[m].damage / 25, state.gap <= d[m].reach ? 1 : 0])); };
  return [state.gap / rules.far, state.tick / rules.ticks].concat(see(state.f[who]), see(state.f[1 - who]));
}
function describe(state, move, who) {
  const mine = data[state.f[who].id], a = mine[move] && mine[move].damage ? mine[move] : null;
  return MOVES.map((m) => (m === move ? 1 : 0)).concat(a ? [a.damage / 25, state.gap <= a.reach ? 1 : 0, (a.reach - state.gap) / rules.far] : [0, 0, 0]);
}
module.exports = {
  title: 'Fighting game (one on one, simultaneous choices)',
  data, rules, size: 1, heat: 0.25, hard: (state, move) => HARD[move] || 0, start, turn, actions, act, result, observe, describe,
  missing: ['Exact timing: one step is one choice, and nothing is counted in frames', 'Combos and more than one arena'],
  editable: /^(hp|(light|heavy|grab|special)\.damage)$/,
  limits: { pieces: 8, perPiece: 5 },
  nudge: ['hp', 'light.damage', 'heavy.damage', 'grab.damage', 'special.damage'],
};
