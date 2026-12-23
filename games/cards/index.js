// A small turn-based card duel. An example of a game with luck and hidden information.
// Each player brings 6 different cards, two copies of each. Mana grows by 1 a turn up to 6. The hero has 100 HP.
const unit = (name, cost, atk, hp, more) => ({ name, cost, atk, hp, ...more });
const data = {
  scout: unit('Scout', 1, 10, 15),
  squire: unit('Squire', 2, 15, 25),
  wall: unit('Wall', 2, 5, 45, { guard: true }),
  raider: unit('Raider', 2, 20, 10, { rush: true }),
  knight: unit('Knight', 3, 25, 35),
  archer: unit('Archer', 3, 35, 15),
  warden: unit('Warden', 3, 15, 50, { guard: true }),
  wolf: unit('Wolf', 3, 25, 20, { rush: true }),
  ogre: unit('Ogre', 4, 40, 50),
  paladin: unit('Paladin', 4, 25, 50, { guard: true }),
  champion: unit('Champion', 5, 45, 35, { rush: true }),
  drake: unit('Drake', 5, 50, 55),
  giant: unit('Giant', 6, 60, 80),
  bolt: { name: 'Bolt', cost: 1, damage: 15 },
  fireball: { name: 'Fireball', cost: 3, damage: 40 },
  storm: { name: 'Storm', cost: 4, damage: 25, all: true },
  mend: { name: 'Mend', cost: 2, heal: 25 },
  insight: { name: 'Insight', cost: 2, heal: 10, draw: 2 },
};
const rules = { hero: 100, board: 4, hand: 8, mana: 6 };

function draw(state, p, n) {
  for (; n > 0; n--) {
    if (!p.deck.length) { p.tired += 10; p.hp -= p.tired; continue; } // no cards left: growing damage ends the match
    const id = p.deck.pop();
    if (p.hand.length < rules.hand) p.hand.push(id);
  }
}
function begin(state) {
  const p = state.players[state.who];
  state.turns += 1;
  p.max = Math.min(rules.mana, p.max + 1);
  p.mana = p.max;
  for (const u of p.board) u.ready = true;
  draw(state, p, 1);
}
function start({ loadouts, rng }) {
  const state = { turns: 0, who: rng() < 0.5 ? 0 : 1, players: [] };
  for (const loadout of loadouts) {
    const deck = loadout.concat(loadout);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    state.players.push({ hp: rules.hero, mana: 0, max: 0, tired: 0, deck, hand: [], board: [] });
  }
  draw(state, state.players[state.who], 3);
  draw(state, state.players[1 - state.who], 4); // going second is worse, so it brings an extra card
  begin(state);
  return state;
}
function actions(state) {
  const me = state.players[state.who], foe = state.players[1 - state.who], out = [];
  const guards = foe.board.some((u) => data[u.id].guard);
  new Set(me.hand).forEach((id) => {
    const c = data[id];
    if (c.cost > me.mana || (c.hp && me.board.length >= rules.board)) return;
    if (c.damage && !c.all) { out.push({ type: 'cast', id, at: -1 }); foe.board.forEach((u, at) => out.push({ type: 'cast', id, at })); }
    else out.push({ type: c.hp ? 'unit' : 'cast', id });
  });
  me.board.forEach((u, by) => {
    if (!u.ready) return;
    if (!guards) out.push({ type: 'hit', by, at: -1 });
    foe.board.forEach((v, at) => { if (!guards || data[v.id].guard) out.push({ type: 'hit', by, at }); });
  });
  out.push({ type: 'end' });
  return out;
}
function act(state, a) {
  const me = state.players[state.who], foe = state.players[1 - state.who];
  if (a.type === 'end') { state.who = 1 - state.who; begin(state); return; }
  if (a.type === 'hit') {
    const u = me.board[a.by], v = foe.board[a.at];
    u.ready = false;
    if (v) { v.hp -= data[u.id].atk; u.hp -= data[v.id].atk; } else foe.hp -= data[u.id].atk;
  } else {
    const c = data[a.id];
    me.mana -= c.cost;
    me.hand.splice(me.hand.indexOf(a.id), 1);
    if (c.hp) me.board.push({ id: a.id, hp: c.hp, ready: !!c.rush });
    if (c.damage && c.all) for (const u of foe.board) u.hp -= c.damage;
    else if (c.damage) { if (a.at < 0) foe.hp -= c.damage; else foe.board[a.at].hp -= c.damage; }
    if (c.heal) me.hp = Math.min(rules.hero, me.hp + c.heal);
    if (c.draw) draw(state, me, c.draw);
  }
  for (const p of state.players) p.board = p.board.filter((u) => u.hp > 0);
}
function result(state) {
  const [a, b] = state.players.map((p) => p.hp > 0);
  return a && b ? null : { winner: a === b ? null : a ? 0 : 1 };
}

// What a player can see, as numbers near 0 to 1.
function observe(state, who) {
  const me = state.players[who], foe = state.players[1 - who];
  const side = (p) => [p.hp / rules.hero, p.hand.length / rules.hand, p.deck.length / 12, p.board.length / rules.board,
    p.board.reduce((s, u) => s + data[u.id].atk, 0) / 100, p.board.reduce((s, u) => s + u.hp, 0) / 100, p.board.some((u) => data[u.id].guard) ? 1 : 0];
  return [me.mana / rules.mana, state.turns / 20, me.board.filter((u) => u.ready).reduce((s, u) => s + data[u.id].atk, 0) / 100].concat(side(me), side(foe));
}
// One possible action, as numbers. Card values are read from `data`, so a patched card looks different to the player.
function describe(state, a, who) {
  const me = state.players[who], foe = state.players[1 - who], u = me.board[a.by], v = foe.board[a.at], c = a.id ? data[a.id] : {};
  return [a.type === 'unit', a.type === 'cast', a.type === 'hit', a.type === 'end', a.at === -1, c.guard, c.rush, c.all].map((x) => (x ? 1 : 0)).concat(
    [(c.cost || 0) / rules.mana, (c.draw || 0) / 2], [c.atk, c.hp, c.damage, c.heal, u && data[u.id].atk, u && u.hp, v && data[v.id].atk, v && v.hp].map((x) => (x || 0) / 50));
}
module.exports = {
  title: 'Card duel (turn-based, hidden hands, random draws)',
  data, rules, size: 6, start, turn: (state) => state.who, actions, act, result, observe, describe,
  info: (id) => ({ name: data[id].name, group: data[id].hp ? 'units' : 'spells', cost: data[id].cost }),
  missing: ['Building a deck on purpose: decks are random', 'More than one kind of match'],
  editable: /^(cost|atk|hp|damage|heal|draw)$/,
  limits: { pieces: 10, step: (path) => (/cost|draw/.test(path) ? 1 : 0) },
  nudge: ['atk', 'hp', 'damage', 'heal'],
};
