// The parallel work. Every job gets { part, of, args } and returns plain data; args.game names the game,
// args.patch is a patch file to apply first, args.boost raises one number of some pieces, and args.brain a learned player to use (else games without autoplay are random).
const { load, play } = require('./game');
const Patch = require('./patch');
const Learn = require('./learn');

function setup(args) {
  const game = load(args.game);
  if (args.patch) Patch.apply(game, Patch.read(args.patch));
  if (args.boost) Patch.boost(game, args.boost);
  const player = args.brain && Learn.player(game, Learn.readBrain(args.brain));
  return { game, match: (cfg) => play(game, player ? { ...cfg, players: [player, player] } : cfg) };
}
const points = (r, side) => (r.winner == null ? 0.5 : r.winner === side ? 1 : 0);

// Random loadouts: results per piece.
function measure({ part, of, args }) {
  const { game, match } = setup(args), pieces = {}, reasons = {}, left = [0, 0, 0];
  let length = 0;
  for (let n = part; n < args.matches; n += of) {
    const seed = args.seed + n, rng = game.rng(seed), loadouts = [game.draft(rng), game.draft(rng)];
    const r = match({ loadouts, scene: n, seed });
    reasons[r.reason] = (reasons[r.reason] || 0) + 1;
    left[r.winner == null ? 2 : r.winner] += 1;
    length += r.length || 0;
    loadouts.forEach((loadout, t) => game.ids(loadout).forEach((id, i) => {
      const s = (pieces[id] = pieces[id] || { games: 0, wins: 0, draws: 0, sums: {} });
      s.games += 1;
      if (r.winner === t) s.wins += 1;
      if (r.winner == null) s.draws += 1;
      const extra = r.pieces ? r.pieces[t][i] : {};
      for (const k in extra) s.sums[k] = (s.sums[k] || 0) + extra[k];
    }));
  }
  return { pieces, reasons, left, length };
}

// Mirror matches (same loadout twice) and swapped sides: neither side may have an advantage.
function fairness({ part, of, args }) {
  const { game, match } = setup(args), out = { mirror: [0, 0], swap: [0, 0] };
  const add = (key, r) => { if (r.winner != null) { out[key][0] += 1; out[key][1] += r.winner === 0 ? 1 : 0; } };
  for (let n = part; n < args.matches; n += of) {
    const rng = game.rng(7000000 + n), a = game.draft(rng), b = game.draft(rng), seed = 7000000 + n;
    add('mirror', match({ loadouts: [a, a], scene: n, seed }));
    add('swap', match({ loadouts: n % 2 ? [a, b] : [b, a], scene: n, seed }));
  }
  return out;
}

// Every pair of drafted loadouts, from both sides. args.teams: [loadout]
function league({ part, of, args }) {
  const { match } = setup(args), T = args.teams, out = [];
  let n = 0;
  for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) for (let k = 0; k < args.seeds; k++) for (const [x, y] of [[a, b], [b, a]]) {
    if (n++ % of !== part) continue;
    out.push([x, y, points(match({ loadouts: [T[x], T[y]], scene: k, seed: 5000000 + a * 10000 + b * 100 + k }), 0)]);
  }
  return out;
}

// A quick look at some pieces: each is put into random loadouts. Its seeds are never the referee's.
function probe({ part, of, args }) {
  const { game, match } = setup(args), out = {};
  let n = 0;
  for (const id of args.ids) for (let k = 0; k < args.matches; k++) {
    if (n++ % of !== part) continue;
    const seed = 8000000 + n, rng = game.rng(seed), loadouts = [game.draft(rng), game.draft(rng)];
    const has = (l) => game.ids(l).includes(id);
    if (!loadouts.some(has)) game.put(loadouts[k % 2], id, k);
    const mine = has(loadouts[0]) ? 0 : 1, s = (out[id] = out[id] || [0, 0]);
    s[0] += 1;
    s[1] += points(match({ loadouts, scene: k, seed }), mine);
  }
  return out;
}

// Learned player against another one, sides alternating. args.rival: brain file or null for random play.
function duel({ part, of, args }) {
  const game = load(args.game), me = Learn.player(game, Learn.readBrain(args.brain));
  const rival = args.rival ? Learn.player(game, Learn.readBrain(args.rival)) : undefined;
  return Learn.duel(game, me, rival, { from: part, step: of, matches: args.matches, seed: 9000000 });
}
module.exports = { measure, fairness, league, probe, duel };
