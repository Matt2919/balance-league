// The parallel work. Every job gets { part, of, args } and returns plain data; args.game names the game,
// args.patch is a patch file to apply first, args.boost raises one number of some pieces, and args.brain a learned player to use (else games without autoplay are random).
// args.undo puts numbers back to what they were. args.skill, from 0 to 1, is how well both sides play. args.drafts replaces random loadouts by these.
const { load, play } = require('./game');
const Patch = require('./patch');
const Learn = require('./learn');

function setup(args) {
  const game = load(args.game);
  if (args.patch) Patch.apply(game, Patch.read(args.patch));
  if (args.boost) Patch.boost(game, args.boost);
  for (const e of args.undo || []) Patch.set(game, e.id, e.path, e.to);
  if (args.drafts) game.draft = (rng) => structuredClone(args.drafts[Math.floor(rng() * args.drafts.length)]);
  const team = args.brain && Learn.readBrain(args.brain).map((net) => Learn.player(game, net, undefined, args.skill));
  const more = args.skill !== undefined && { skill: [args.skill, args.skill] };
  return { game, team, match: (cfg) => play(game, { ...cfg, ...more, ...(team && { players: Learn.seats(team, cfg.seed).map((i) => team[i]) }) }) };
}
const points = (r, side) => (r.winner == null ? 0.5 : r.winner === side ? 1 : 0);

// Random loadouts: results per piece. args.track adds what targets need; args.before is who won these matches last time.
function measure({ part, of, args }) {
  const { game, team, match } = setup(args), pieces = {}, reasons = {}, left = [0, 0, 0];
  const more = { squares: 0, first: [0, 0], teams: 0, shifts: {}, winners: '' };
  let length = 0;
  for (let n = part; n < args.matches; n += of) {
    const seed = args.seed + n, rng = game.rng(seed), loadouts = [game.draft(rng), game.draft(rng)];
    const r = match({ loadouts, scene: n, seed }), who = team && team.length > 1 && Learn.seats(team, seed);
    if (args.track) track(more, r, loadouts.map((l) => game.ids(l)), (args.before || '')[n]);
    reasons[r.reason] = (reasons[r.reason] || 0) + 1;
    left[r.winner == null ? 2 : r.winner] += 1;
    length += r.length || 0;
    loadouts.forEach((loadout, t) => game.ids(loadout).forEach((id, i) => {
      const s = (pieces[id] = pieces[id] || { games: 0, wins: 0, draws: 0, sums: {} });
      s.games += 1;
      if (r.winner === t) s.wins += 1;
      if (r.winner == null) s.draws += 1;
      if (who) for (const [key, i] of [['with', who[t]], ['against', who[1 - t]]]) { const c = ((s[key] = s[key] || {})[i] = s[key][i] || [0, 0]); c[0] += 1; c[1] += points(r, t); }
      const extra = r.pieces ? r.pieces[t][i] : {};
      for (const k in extra) s.sums[k] = (s.sums[k] || 0) + extra[k];
    }));
  }
  return { pieces, reasons, left, length, ...(args.track && more) };
}
const letter = (winner) => (winner == null ? '-' : String(winner)), worth = (was, side) => (was === '-' ? 0.5 : +was === side ? 1 : 0);
// a fingerprint of who met whom
const print = (teams) => { let sum = 0; for (const c of JSON.stringify(teams)) sum = (Math.imul(sum, 31) + c.charCodeAt(0)) >>> 0; return sum; };
function track(more, r, teams, was) {
  more.squares += (r.length || 0) ** 2;
  if (r.first != null && r.winner != null) { more.first[0] += 1; more.first[1] += r.winner === r.first ? 1 : 0; }
  more.winners += letter(r.winner);
  more.teams += print(teams);
  if (was) teams.forEach((ids, side) => { const d = points(r, side) - worth(was, side); for (const id of ids) { const s = (more.shifts[id] = more.shifts[id] || [0, 0, 0]); s[0] += 1; s[1] += d; s[2] += d * d; } });
}

// More random matches after the first args.from, but only those with one of args.ids in them, until each has args.each games.
// So the pieces an update changed get a sure answer without playing thousands of matches they are not in.
// args.after: what an earlier call saw in these matches, per worker. Then it also returns how far this one is behind it.
function focus({ part, of, args }) {
  const { game, match } = setup(args), want = Math.ceil(args.each / of), out = { games: {}, seen: {} }, open = new Set(args.ids);
  let n = args.from + part;
  for (let tries = 0; open.size && tries < args.tries / of; tries++, n += of) {
    const seed = args.seed + n, rng = game.rng(seed), loadouts = [game.draft(rng), game.draft(rng)], teams = loadouts.map((l) => game.ids(l));
    const here = teams.flatMap((ids, side) => ids.filter((id) => open.has(id)).map((id) => [id, side]));
    if (!here.length) continue;
    const r = match({ loadouts, scene: n, seed }), then = args.after && args.after[part][n], sum = print(teams);
    if (then && then[1] !== sum) return { games: {}, seen: {} }; // other teams: nothing to compare
    out.seen[n] = [letter(r.winner), sum];
    for (const [id, side] of here) {
      const s = (out.games[id] = out.games[id] || [0, 0, 0, 0]), p = points(r, side), d = then ? worth(then[0], side) - p : 0;
      s[0] += 1; s[1] += p; s[2] += d; s[3] += d * d;
    }
    for (const [id] of here) if (out.games[id][0] >= want) open.delete(id);
  }
  return out;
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

// Teaches one player per seed. Each worker takes its share of the seeds.
function teach({ part, of, args }) {
  const { game } = setup(args), mine = args.seeds.filter((_, i) => i % of === part);
  return mine.map((seed) => {
    const curve = [], log = (p) => { curve.push(p); console.log(`player ${args.seeds.indexOf(seed) + 1}, round ${p.round}: ${p.played} matches played, beats random play in ${(100 * p.againstRandom).toFixed(1)}%`); };
    const { net, first, best, played } = Learn.learn(game, { rounds: args.rounds, matches: args.matches, seed, log });
    return { seed, net: net.toJSON(), first: first.toJSON(), kept: curve[best].round, played, curve };
  });
}

// Learned player against another one, sides alternating. args.rival: brain file or null for random play.
function duel({ part, of, args }) {
  const game = load(args.game), team = (file) => Learn.readBrain(file).map((net) => Learn.player(game, net)), me = team(args.brain);
  const rival = args.rival ? team(args.rival) : undefined;
  return Learn.duel(game, me, rival, { from: part, step: of, matches: args.matches, seed: 9000000 });
}

// Every match on its own, for analyse.js. Also counts what the players could do and what they did.
function records({ part, of, args }) {
  const { game, match } = setup(args), out = [];
  const word = (state, a, who) => {
    const v = typeof a === 'number' ? game.describe(state, a, who) : a;
    if (typeof v === 'string') return v.replace(/\d+/g, '#');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    return [v.type ?? v.action ?? v.name].concat(Object.values(v).filter((x) => typeof x === 'string' && Object.hasOwn(game.data, x))).filter(Boolean).join(' ') || null;
  };
  for (let n = part; n < args.matches; n += of) {
    const seed = args.seed + n, rng = game.rng(seed), loadouts = [game.draft(rng), game.draft(rng)], moves = [{}, {}];
    const watch = (state, actions, pick, who) => {
      if (actions.length < 2) return;
      const words = actions.map((a) => word(state, a, who));
      for (const w of new Set(words)) if (w) (moves[who][w] = moves[who][w] || [0, 0])[0] += 1;
      if (words[pick]) moves[who][words[pick]][1] += 1;
    };
    const r = match({ loadouts, scene: n, seed, watch });
    out.push({ n, loadouts: loadouts.map((l) => game.ids(l)), winner: r.winner, length: r.length || 0, reason: r.reason, scene: game.scenes ? game.scenes[n % game.scenes.length] : undefined, first: r.first, tags: r.tags, moves: game.play ? undefined : moves });
  }
  return out;
}

// The same player at two levels, sides alternating. -> [matches, points of the better one]
function ladder({ part, of, args }) {
  const { game } = setup({ ...args, skill: undefined }), nets = args.brain && Learn.readBrain(args.brain), out = [0, 0];
  const at = Object.fromEntries(args.levels.map((s) => [s, nets && nets.map((net) => Learn.player(game, net, undefined, s))]));
  for (let n = part; n < args.matches; n += of) {
    const pair = n >> 1, side = n & 1, seed = args.seed + pair, rng = game.rng(seed), loadouts = [game.draft(rng), game.draft(rng)];
    const skill = side ? [args.levels[1], args.levels[0]] : args.levels;
    const r = play(game, { loadouts, scene: pair, seed, skill, ...(nets && { players: Learn.seats(nets, seed).map((i, k) => at[skill[k]][i]) }) });
    out[0] += 1;
    out[1] += points(r, side);
  }
  return out;
}
module.exports = { teach, measure, focus, fairness, league, probe, duel, records, ladder };
