// Learns to play a game from its rules alone, by playing itself. No game knowledge lives here.
// A small neural net guesses the chance to win from what the player sees plus one possible action.
// It plays the action it likes best, watches who won, and corrects its guesses. It costs no tokens.
const fs = require('fs');
const { play, mulberry, randomPlayer } = require('./game');
const { study, reader } = require('./reader');

const TRUST = 0.9; // how much of the final result reaches each earlier move

class Net {
  constructor(inputs, hidden, rng) {
    this.inputs = inputs; this.hidden = hidden;
    this.w = Float64Array.from({ length: hidden * (inputs + 1) + hidden + 1 }, () => (rng() - 0.5) * 2 / Math.sqrt(inputs));
    this.h = new Float64Array(hidden);
  }
  // Log-odds of winning.
  score(x) {
    const { w, h, inputs, hidden } = this;
    let k = 0, out = w[w.length - 1];
    for (let j = 0; j < hidden; j++) {
      let s = w[k + inputs];
      for (let i = 0; i < inputs; i++) s += w[k + i] * x[i];
      k += inputs + 1;
      h[j] = Math.tanh(s);
      out += h[j] * w[hidden * (inputs + 1) + j];
    }
    return out;
  }
  // The same for all actions of one decision. They share what the player sees, so that part is added up only once.
  scores(rows) {
    if (rows.length < 2) return rows.map((x) => this.score(x));
    const { w, inputs, hidden } = this, a = rows[0], top = hidden * (inputs + 1);
    let same = inputs;
    for (let r = 1; r < rows.length; r++) { const b = rows[r]; let i = 0; while (i < same && a[i] === b[i]) i++; same = i; }
    const out = new Float64Array(rows.length).fill(w[w.length - 1]);
    for (let j = 0, k = 0; j < hidden; j++, k += inputs + 1) {
      let base = w[k + inputs];
      for (let i = 0; i < same; i++) base += w[k + i] * a[i];
      for (let r = 0; r < rows.length; r++) {
        const x = rows[r];
        let s = base;
        for (let i = same; i < inputs; i++) s += w[k + i] * x[i];
        out[r] += Math.tanh(s) * w[top + j];
      }
    }
    return Array.from(out);
  }
  // Adam on the log loss.
  train(samples, rate, rng, batch = 64) {
    const { w, h, inputs, hidden } = this, n = w.length, top = hidden * (inputs + 1);
    const m = (this.m = this.m || new Float64Array(n)), v = (this.v = this.v || new Float64Array(n)), g = new Float64Array(n);
    for (let i = samples.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [samples[i], samples[j]] = [samples[j], samples[i]]; }
    for (let at = 0; at + batch <= samples.length; at += batch) {
      g.fill(0);
      for (let b = at; b < at + batch; b++) {
        const [x, y] = samples[b], err = (1 / (1 + Math.exp(-this.score(x))) - y) / batch;
        g[n - 1] += err;
        for (let j = 0, k = 0; j < hidden; j++, k += inputs + 1) {
          g[top + j] += err * h[j];
          const d = err * w[top + j] * (1 - h[j] * h[j]);
          for (let i = 0; i < inputs; i++) g[k + i] += d * x[i];
          g[k + inputs] += d;
        }
      }
      this.t = (this.t || 0) + 1;
      const c = rate * Math.sqrt(1 - 0.999 ** this.t) / (1 - 0.9 ** this.t);
      for (let i = 0; i < n; i++) {
        m[i] = 0.9 * m[i] + 0.1 * g[i];
        v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i];
        w[i] -= c * m[i] / (Math.sqrt(v[i]) + 1e-8);
      }
    }
  }
  copy() { return fromJSON(this.toJSON()); }
  toJSON() { return { plan: this.plan, inputs: this.inputs, hidden: this.hidden, w: Array.from(this.w, (x) => +x.toFixed(5)) }; }
}
function fromJSON(j) { const n = new Net(j.inputs, j.hidden, () => 0.5); n.w = Float64Array.from(j.w); n.plan = j.plan; return n; }
// -> all the nets in a file. One player has its own style, so a file usually holds a few that were taught apart.
const readBrain = (file) => { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return (j.nets || [j.net]).map(fromJSON); };
// Which of them sit left and right in the match with this seed. Drawn by lot, so no player always gets the same map.
const seats = (team, seed) => { const rng = mulberry(seed ^ 0x1f83d9ab); return [0, 1].map(() => Math.floor(rng() * team.length)); };

// heat 0 always plays the best action; higher heat tries others more often. Games of bluff set their own.
// skill 1 plays as well as the net can. Below that the player makes mistakes, small ones more often than big ones; 0 is random.
function player(game, net, heat = game.heat || 0, skill = 1) {
  const read = reader(game, net.plan);
  if (skill < 1) heat += 1 / Math.max(skill, 0.001) - 1;
  return (state, actions, who, rng) => {
    const s = net.scores(read(state, actions, who));
    const top = Math.max(...s);
    if (!heat) return s.indexOf(top);
    // measured against how much the choices differ, since one move may hardly matter in a long match
    const mean = s.reduce((a, b) => a + b, 0) / s.length, scale = heat * Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length) + 1e-9;
    const p = s.map((x) => Math.exp((x - top) / scale));
    let r = rng() * p.reduce((a, b) => a + b, 0);
    for (let i = 0; i < p.length; i++) if ((r -= p[i]) < 0) return i;
    return p.length - 1;
  };
}

// me and rival are players or lists of players that take turns. -> [matches, points of `me`]
function duel(game, me, rival = randomPlayer, { from = 0, step = 1, matches, seed }) {
  const out = [0, 0];
  for (let n = from; n < matches; n += step) {
    // both sides of a pair of matches use the same loadouts, so luck in the draft cancels out
    const pair = n >> 1, rng = game.rng(seed + pair), loadouts = [game.draft(rng), game.draft(rng)], side = n & 1;
    const a = [me].flat(), b = [rival].flat(), mine = a[pair % a.length], other = b[Math.floor(pair / a.length) % b.length];
    const r = play(game, { loadouts, scene: pair, seed: seed + pair, players: side ? [other, mine] : [mine, other] });
    out[0] += 1;
    out[1] += r.winner == null ? 0.5 : r.winner === side ? 1 : 0;
  }
  return out;
}

// What players saw and could do in some random matches.
function examples(game, matches = 60, most = 6000) {
  const out = [];
  for (let n = 0; n < matches && out.length < most; n++) {
    const rng = game.rng(97000000 + n);
    play(game, { loadouts: [game.draft(rng), game.draft(rng)], scene: n, seed: 97000000 + n, watch: (state, actions, pick, who) => {
      // a copy, since the state goes on changing
      const see = JSON.stringify(game.observe(state, who));
      for (const a of actions) out.push([JSON.parse(see), JSON.parse(JSON.stringify(game.describe(state, a, who)))]);
    } });
  }
  return out;
}

function learn(game, { rounds = 40, matches = 400, hidden = 24, seed = 1, log = () => {} } = {}) {
  const rng = mulberry(seed), probe = game.start({ loadouts: [game.draft(rng), game.draft(rng)], rng, scene: 0 });
  const plan = study(game, examples(game)), read = reader(game, plan);
  const net = new Net(read(probe, game.actions(probe), game.turn(probe))[0].length, hidden, rng), past = [];
  net.plan = plan;
  let memory = [], n = 0;
  for (let round = 1; round <= rounds; round++) {
    const heat = 1 - 0.8 * (round / rounds), me = player(game, net, heat);
    const fresh = [];
    for (let k = 0; k < matches; k++) {
      // half the matches are against itself, half against random play or an older self, so it can't forget how to beat them
      const old = k % 2 ? past[Math.floor(rng() * past.length)] : null;
      const rival = k % 2 ? (old ? player(game, old, heat) : randomPlayer) : me;
      const side = (k >> 1) & 1, seen = [[], []];
      const s = 100000000 + seed * 1000000 + n++, draw = game.rng(s);
      const r = play(game, {
        loadouts: [game.draft(draw), game.draft(draw)], scene: k, seed: s, players: side ? [rival, me] : [me, rival],
        watch: (state, actions, pick, who) => { if (actions.length > 1 && (rival === me || who === side)) seen[who].push(read(state, [actions[pick]], who)[0]); },
      });
      // Going back from the end, each guess is pulled toward the result and toward the guess that followed it.
      seen.forEach((list, who) => {
        let y = r.winner == null ? 0.5 : r.winner === who ? 1 : 0;
        for (let i = list.length - 1; i >= 0; i--) { fresh.push([list[i], y]); y = TRUST * y + (1 - TRUST) / (1 + Math.exp(-net.score(list[i]))); }
      });
    }
    memory.push(fresh);
    if (memory.length > 4) memory.shift(); // older matches were played by a weaker self
    net.train(memory.flat(), 0.003 * (1 - 0.8 * (round / rounds)), rng);
    if (round % 5 === 0 || round === 1) {
      past.push(net.copy());
      const [g, w] = duel(game, player(game, net), undefined, { matches: 400, seed: 95000000 });
      log({ round, played: n, againstRandom: w / g });
    }
  }
  // Self-play can also get worse, so the version that does best against all the others is the one to keep.
  const points = past.map(() => 0);
  for (let a = 0; a < past.length; a++) for (let b = a + 1; b < past.length; b++) {
    const [g, w] = duel(game, player(game, past[a]), player(game, past[b]), { matches: 300, seed: 96000000 });
    points[a] += w / g; points[b] += 1 - w / g;
  }
  const best = points.indexOf(Math.max(...points));
  return { net: past[best], first: past[0], best, played: n };
}
module.exports = { Net, fromJSON, readBrain, seats, player, duel, learn, examples };
