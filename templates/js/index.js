// A small duel that works. Change it into your game step by step, and run "check" after every step.
// Can your game already play itself, for example with its own AI? Then replace everything from start to observe with
//   play: ({ loadouts, seed }) => ({ winner: 0, 1 or null for a draw })

// The pieces to balance: heroes, cards, weapons... May also be a file: data = 'heroes.json' or 'heroes.csv'.
// The rules must read these numbers from here every time, or a balance patch has no effect.
const data = {
  knight: { hp: 60, hit: 10, smash: 24, heal: 10 },
  rogue: { hp: 45, hit: 14, smash: 27, heal: 8 },
  giant: { hp: 80, hit: 8, smash: 28, heal: 6 },
  priest: { hp: 50, hit: 9, smash: 20, heal: 18 },
  archer: { hp: 48, hit: 13, smash: 26, heal: 9 },
  monk: { hp: 58, hit: 12, smash: 20, heal: 12 },
};

module.exports = {
  title: 'My game',
  data,
  size: 1, // how many different pieces a side brings

  // A new match. loadouts[0] and loadouts[1] are the ids each side brings. Take all luck from rng(), not Math.random().
  start: ({ loadouts, rng }) => ({
    rng,
    turn: rng() < 0.5 ? 0 : 1,
    round: 0,
    sides: loadouts.map(([id]) => ({ id, hp: data[id].hp, ready: false, potions: 2 })),
  }),
  // Whose decision is it, 0 or 1?
  turn: (state) => state.turn,
  // What may that player do? Words, or objects such as { type: 'cast', card: 'bolt' }.
  actions(state) {
    const me = state.sides[state.turn];
    return ['hit', me.ready ? 'smash' : 'wind up'].concat(me.potions ? ['heal'] : []);
  },
  act(state, action) {
    const me = state.sides[state.turn], foe = state.sides[1 - state.turn], stats = data[me.id], luck = 0.5 + state.rng();
    if (action === 'hit') foe.hp -= stats.hit * luck;
    if (action === 'wind up') me.ready = true;
    if (action === 'smash') { foe.hp -= stats.smash * luck; me.ready = false; }
    if (action === 'heal') { me.hp = Math.min(stats.hp, me.hp + stats.heal); me.potions -= 1; }
    state.turn = 1 - state.turn;
    state.round += 1;
  },
  // null while the match goes on. Every match must end.
  result(state) {
    const [a, b] = state.sides.map((s) => s.hp > 0);
    if (a && b) return state.round < 200 ? null : { winner: null, reason: 'time' };
    return { winner: a ? 0 : 1, reason: 'knockout' };
  },
  // What that player can see, in any shape. Leave out what is hidden, or the player will use it.
  observe: (state, who) => ({ round: state.round, me: state.sides[who], foe: state.sides[1 - who] }),
};
