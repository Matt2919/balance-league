// Loads a game and plays one match of it. A game is a folder with an index.js, or a game.json for a program in any
// language. It is in games/ or in another project. What must be in it is in ../ADAPTERS.md.
const fs = require('fs');
const path = require('path');
const { readData } = require('./data');
const { connect } = require('./program');
const GAMES = path.join(__dirname, '..', 'games');

// A small seeded random generator, so a seed fixes a whole match.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mainFile = (dir) => ['index.js', 'index.cjs', 'game.json'].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
const names = () => fs.readdirSync(GAMES).filter((d) => mainFile(path.join(GAMES, d)));
const sample = (list, n, rng) => {
  const a = list.slice();
  for (let i = 0; i < n; i++) { const j = i + Math.floor(rng() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
};
// What a game gets unless it says otherwise: a loadout is a list of `size` different ids.
const usual = (own, size = own.size || 1) => ({
  rng: mulberry,
  info: (id) => ({ name: own.data[id].name || id }),
  draft: (rng) => sample(Object.keys(own.data), size, rng),
  ids: (loadout) => loadout,
  editable: /./,
  describe: (state, action) => action,
  hard: (state, action) => (action && action.hard) || 0,
  put: (loadout, id, k) => { loadout[k % loadout.length] = id; },
  // a drafted team from a file -> a loadout, or an error if it breaks the rules
  loadout: ({ picks }) => {
    if (picks.length !== size || new Set(picks).size !== size || !picks.every((id) => Object.hasOwn(own.data, id))) throw new Error(`needs ${size} different known ids: ${picks.join(' ')}`);
    return picks;
  },
});
// `game` is a name in games/ or the path of an adapter folder in another project.
function load(game) {
  const dir = names().includes(game) ? path.join(GAMES, game) : path.resolve(game || '');
  const main = game && mainFile(dir);
  if (!main) throw new Error(`No game "${game}". Give the path of an adapter folder, or one of: ${names().join(', ')}. To start a new one: node cli.js new <folder>`);
  const file = require(main), own = { ...(file.default || file) };
  own.data = readData(own.data || {}, dir);
  if (main.endsWith('.json')) Object.assign(own, connect(own, dir));
  if (Array.isArray(own.editable)) { const list = own.editable; own.editable = { test: (p) => list.includes(p) }; }
  return { title: path.basename(dir), size: 1, ...usual(own), ...own, name: path.basename(dir), dir };
}

const randomPlayer = (state, actions, who, rng) => Math.floor(rng() * actions.length);

// -> { winner: 0 | 1 | null, reason, length, pieces? }
// A game that plays itself has play(). Any other game is played decision by decision by players[0] and players[1].
// skill: two numbers from 0 to 1, how well each side plays. An action that is hard to do then fails more often.
function play(game, { loadouts, seed, scene = 0, players = [randomPlayer, randomPlayer], skill, watch }) {
  if (game.play) return game.play({ loadouts, seed, scene, rng: mulberry(seed), ...(skill && { skill }) });
  const state = game.start({ loadouts, rng: mulberry(seed ^ 0x2545f491), scene });
  // the draft, the game and the players each get their own luck, or who starts would depend on who was drafted
  const rng = mulberry(seed ^ 0x5bd1e995);
  let result, first, length = 0;
  while (!(result = game.result(state))) {
    if (++length > (game.maxDecisions || 2000)) return { winner: null, reason: 'too long', length };
    const who = game.turn(state), actions = game.actions(state);
    first ??= who;
    let pick = actions.length > 1 ? players[who](state, actions, who, rng) : 0;
    if (skill && skill[who] < 1 && actions.length > 1) {
      const hard = game.hard(state, actions[pick], who);
      if (hard && rng() < hard * (1 - skill[who])) pick = (pick + 1 + Math.floor(rng() * (actions.length - 1))) % actions.length; // something else comes out
    }
    if (watch) watch(state, actions, pick, who);
    game.act(state, actions[pick]);
  }
  return { reason: 'finished', first, ...result, length };
}
module.exports = { load, names, play, mulberry, randomPlayer };
