// Finds the usual mistakes in a new adapter and says how to mend them.
const { play } = require('./game');
const { walk, plain } = require('./reader');
const { numberPaths } = require('./data');
const Patch = require('./patch');

const NEEDS = {
  start: 'start({ loadouts, rng, scene }) returns a new state', turn: 'turn(state) returns 0 or 1', actions: 'actions(state) returns a list of legal actions',
  act: 'act(state, action) changes the state', result: 'result(state) returns null, or { winner: 0, 1 or null } at the end',
  observe: 'observe(state, who) returns what that player can see (the state itself if nothing is hidden)',
};
const editable = (game) => numberPaths(game.data).filter((p) => game.editable.test(p));
const match = (game, seed, more) => { const rng = game.rng(seed); return play(game, { loadouts: [game.draft(rng), game.draft(rng)], seed, scene: seed, ...more }); };
const print = (r) => JSON.stringify([r.winner, r.length, r.pieces]);

// Watches random matches for answers of the wrong kind.
function rules(game) {
  const bad = new Set(), guard = { ...game };
  let size;
  const still = (name, state, run) => {
    const was = JSON.stringify(state), out = run();
    if (JSON.stringify(state) !== was) bad.add(`${name} changes the state. Only act may do that.`);
    return out;
  };
  guard.actions = (state) => {
    const who = game.turn(state);
    if (who !== 0 && who !== 1) throw new Error(`turn must return 0 or 1, but it returned ${JSON.stringify(who)}`);
    const list = still('actions', state, () => game.actions(state));
    if (!Array.isArray(list) || !list.length) throw new Error('actions must return a list with at least one action. If a player can do nothing, offer a "pass".');
    const see = still('observe', state, () => game.observe(state, who));
    if (see === undefined) throw new Error('observe returned nothing');
    for (const a of list) {
      const does = still('describe', state, () => game.describe(state, a, who));
      if (typeof does === 'number') bad.add('actions that are only a number tell the player little. Use words such as "cell 4", or add describe(state, action, who).');
      for (const [name, v] of [['observe', see], ['describe', does]]) walk(game.data, new Set(), v, name, () => {});
      if (plain(see) && plain(does)) {
        size = size || see.length + does.length;
        if (size !== see.length + does.length) bad.add('observe or describe returns number lists of different lengths. Keep the length fixed, or return an object with names.');
      }
    }
    return list;
  };
  let cut = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const r = match(guard, seed);
    if (r.reason === 'too long') cut++;
    else if (![0, 1, null].includes(r.winner)) throw new Error(`the winner must be 0, 1 or null (a draw), but it was ${JSON.stringify(r.winner)}`);
  }
  if (cut > 4) bad.add(`${cut} of 20 random matches were cut off after ${game.maxDecisions || 2000} decisions. Add a time limit to the game, or raise maxDecisions.`);
  return [...bad];
}

// Do the numbers in the data matter? Plays the same matches with and without a change, until one differs.
function dead(game) {
  const before = [], out = [], until = Date.now() + 15000; // slow games: look at the first numbers only
  for (const p of (game.nudge ? game.nudge.map((x) => x.replace(/^-/, '')) : editable(game)).slice(0, 25)) {
    const ids = Object.keys(game.data).filter((id) => typeof Patch.get(game, id, p) === 'number').filter((_, i) => i % 2 === 0), was = ids.map((id) => Patch.get(game, id, p));
    let same = true, n = 0;
    while (same && n < 300 && Date.now() < until) {
      const seeds = Array.from({ length: 25 }, () => ++n);
      for (const s of seeds) before[s] = before[s] || print(match(game, s));
      Patch.boost(game, { path: p, ids });
      try { same = seeds.every((s) => print(match(game, s)) === before[s]); } finally { ids.forEach((id, i) => Patch.set(game, id, p, was[i])); }
    }
    if (same && n >= 100) out.push(`${p}: changing it changed nothing in ${n} matches. Does the game read it from data?`);
  }
  return out;
}

// -> { bad: must be mended, warn: worth a look }
function inspect(game) {
  const bad = [], warn = [], ids = Object.keys(game.data || {});
  if (!ids.length) return { bad: ['data is empty. It must be { id: { ...numbers } }, or the name of a JSON or CSV file.'], warn };
  if (!editable(game).length) bad.push('no number in the data may change. Check "editable".');
  if (ids.length < game.size) bad.push(`a side needs ${game.size} different pieces, but there are only ${ids.length}`);
  for (const p of game.nudge || []) if (!game.editable.test(p.replace(/^-/, ''))) bad.push(`nudge ${p} is not editable`);
  if (game.nudge) for (const id of ids) if (!game.nudge.some((p) => typeof Patch.get(game, id, p.replace(/^-/, '')) === 'number')) bad.push(`${id}: no "nudge" value exists`);
  if (!game.play) for (const k in NEEDS) if (typeof game[k] !== 'function') bad.push(`${k} is missing: ${NEEDS[k]}`);
  if (bad.length) return { bad, warn };
  try {
    if (!game.play) bad.push(...rules(game));
    if (print(match(game, 5)) !== print(match(game, 5))) bad.push('the same seed gave two different matches. Take all luck from the rng or seed you are given, and start every match from a clean state.');
    if (!bad.length) warn.push(...dead(game));
  } catch (e) {
    const at = (e.stack || '').split('\n').find((l) => /^\s+at /.test(l) && l.includes(game.dir)); // a mistake in the adapter itself
    bad.push(e.message + (at ? '\n ' + at.trimEnd() : ''));
  }
  return { bad, warn };
}
module.exports = { inspect, editable };
