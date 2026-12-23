// An honest list of what the league takes into account for one game. "not yet": possible now, but not run.
const fs = require('fs');

function covered(game, file) {
  const ran = (name) => fs.existsSync(file('results', name + '.json')), row = (what, able, name, how, mend) => ({ what, state: !able ? 'no' : !name || ran(name) ? 'yes' : 'not yet', how: able ? how : mend });
  const real = fs.existsSync(file('observations')) && fs.readdirSync(file('observations')).some((f) => /\.(json|csv)$/.test(f));
  const list = [
    row('Every piece and its numbers', true, 'baseline', 'measure'),
    row('Skill level', game.play ? game.skill : true, 'skill', 'skill', 'let play() accept skill, two numbers from 0 to 1, and set "skill": true'),
    game.play ? row('Actions that are hard to carry out', game.skill, null, 'part of play()', 'let play() use skill') : { what: 'Actions that are hard to carry out', state: 'yes', how: 'give an action "hard", 0 to 1, or export hard(state, action, who). Without it every input succeeds' },
    row('Maps', !!game.scenes, 'detail', 'detail', 'name them in "scenes", in the order that scene counts through'),
    row('Side and match length', true, 'detail', 'detail'),
    row('Who starts', !game.play, 'detail', 'detail', 'return first: 0 or 1 from play()'),
    row('Partners in a team', (game.size || 1) > 1 || !!game.ids && game.ids(game.draft(game.rng(1))).length > 1, 'detail', 'detail', 'one piece a side, so there are none'),
    row('Opponents', true, 'detail', 'detail'),
    row('Which actions are used', !game.play, 'detail', 'detail', 'the game plays itself. Return numbers per piece in "pieces" instead'),
    row('Numbers of the game itself', !!game.rules, 'rules', 'rules', 'put them in "rules" and read them from there'),
    { what: 'Real matches', state: real ? (ran('real') ? 'yes' : 'not yet') : 'no', how: real ? 'real' : 'none seen so far: use watch on a video, or put a match log in observations/' },
  ];
  // only the person who wrote the adapter knows what was left out of it
  for (const what of game.missing || []) list.push({ what, state: 'no', how: 'the adapter says this is left out' });
  if (!game.missing) list.push({ what: 'Anything else', state: 'no', how: 'the adapter does not say what it leaves out. List it in "missing"' });
  return list;
}
module.exports = { covered };
