// Commands that look closer than one win rate per piece: skill levels, conditions, rules and what is left out.
const pool = require('../core/pool');
const Patch = require('../core/patch');
const { analyse } = require('../core/analyse');
const { numberPaths } = require('../core/data');
const { covered } = require('../core/coverage');
const { round, pct, se, spread } = require('../core/stats');

const LEVELS = [0.1, 0.25, 0.5, 0.75, 1];
const name = (rows, id) => (rows[id] && rows[id].name) || id;

module.exports = ({ open, options, total, stop, rowsOf, canVary }) => ({
  // The same matches at every level. Then each level plays the one below it, since levels that play alike would prove nothing.
  async skill(matches = 10000, as = 'skill') {
    const { game, save, args } = open(), n = 2 * Math.round(matches / 2);
    if (!canVary(game, args.brain)) stop(`${game.name} has only one level of play. ${game.play ? 'Its play() must accept "skill": see ADAPTERS.md.' : 'Random play has no skill.'}`);
    const runs = [], ladder = [];
    for (const skill of LEVELS) runs.push(rowsOf(game, total(await pool.run('measure', { ...args, skill, matches: n, seed: 40000000 })).pieces));
    for (let i = 1; i < LEVELS.length; i++) { const { 0: g, 1: w } = total(await pool.run('ladder', { ...args, levels: [LEVELS[i], LEVELS[i - 1]], matches: Math.min(n, 4000), seed: 45000000 })); ladder.push({ better: LEVELS[i], worse: LEVELS[i - 1], winRate: round(w / g), real: w / g - 0.5 > 3 * Math.sqrt(0.25 / g) }); }
    const at = runs.map((rows) => Object.fromEntries(rows.map((r) => [r.id, r]))), last = LEVELS.length - 1;
    const pieces = runs[last].filter((r) => at.every((x) => x[r.id])).map((r) => {
      const low = at[0][r.id], line = at.map((x) => x[r.id]), change = r.winRate - low.winRate, noise = Math.hypot(se(r), se(low));
      const kind = Math.abs(change) < Math.max(0.03, 3.5 * noise) ? 'the same at every level' : change > 0 ? (r.winRate > 0.55 && low.winRate < 0.45 ? 'strong when played well, weak for beginners' : 'better when played well') : r.winRate < 0.45 && low.winRate > 0.55 ? 'strong for beginners, weak when played well' : 'better for beginners';
      return { id: r.id, name: r.name, group: r.group, games: line.map((x) => x.games), winRates: line.map((x) => x.winRate), change: round(change), kind };
    }).sort((a, b) => b.change - a.change);
    const spreads = runs.map((rows) => spread(rows).corrected);
    save(`results/${as}.json`, { summary: { game: game.name, patch: args.patch && require('path').basename(args.patch), matches: n, seed: 40000000, levels: LEVELS, spreads, ladder }, pieces });
    console.log(`Skill levels ${LEVELS.join(', ')} (0 random, 1 the best the league has). Spread at each: ${spreads.map(pct).join(', ')}.`);
    console.log(`Each level against the one below: ${ladder.map((l) => pct(l.winRate)).join(', ')}.${ladder.some((l) => !l.real) ? ' Near 50% means those two levels play alike.' : ''}`);
    const moved = pieces.filter((p) => p.kind !== 'the same at every level');
    console.log(moved.length ? `${moved.length} of ${pieces.length} pieces depend on skill:` : 'No piece clearly depends on skill.');
    for (const p of moved.length > 12 ? moved.slice(0, 6).concat(moved.slice(-6)) : moved) console.log(`${p.name}: ${p.winRates.map(pct).join(' -> ')}  ${p.kind}`);
  },

  async detail(matches = 20000) {
    const { game, save, args } = open(), info = Object.fromEntries(Object.keys(game.data).map((id) => [id, game.info(id)]));
    const list = (await pool.run('records', { ...args, matches: +matches, seed: 50000000 })).flat().sort((a, b) => a.n - b.n), d = analyse(list);
    save('results/detail.json', { summary: { game: game.name, patch: args.patch && require('path').basename(args.patch), matches: +matches, seed: 50000000, skill: args.skill, tooRare: d.tooRare }, conditions: d.conditions, pieces: d.pieces, pairs: d.pairs.slice(0, 2000), matchups: d.matchups.slice(0, 2000), moves: d.moves });
    const show = (title, rows, say) => { const sure = rows.filter((r) => r.sure); console.log(`${title}: ${rows.length ? `${sure.length} of ${rows.length} stand out` : 'nothing to compare'}`); for (const r of sure.slice(0, 5)) console.log(`  ${say(r)}: ${pct(r.winRate)}, expected ${pct(r.expected)} (${r.games} games)`); };
    for (const c of d.conditions.filter((c) => ['side', 'start'].includes(c.condition))) console.log(`${c.value}: wins ${pct(c.winRate)}`);
    show('Pieces under a condition', d.pieces, (r) => `${name(info, r.id)}, ${r.condition} ${r.value}`);
    show('Partners', d.pairs, (r) => `${name(info, r.a)} with ${name(info, r.b)}`);
    show('Opponents', d.matchups, (r) => `${name(info, r.a)} against ${name(info, r.b)}`);
    const never = d.moves.filter((m) => m.possible > 200 && m.share < 0.01);
    if (d.moves.length) console.log(`Actions: ${d.moves.length}, hardly ever chosen: ${never.map((m) => `${m.id ? name(info, m.id) + ' ' : ''}${m.action}`).join(', ') || 'none'}`);
    if (d.tooRare.pairs + d.tooRare.matchups) console.log(`Seen fewer than 20 times, so left out: ${d.tooRare.pairs} pairs, ${d.tooRare.matchups} matchups. More matches find more.`);
  },

  // Raises and lowers one number of the game at a time, on the same matches.
  async rules(matches = 4000) {
    const { game, save, args } = open(), out = [];
    if (!game.rules) stop(`${game.name} names no "rules" in its adapter, so there is nothing to try. See ADAPTERS.md.`);
    const run = async (boost) => {
      const s = total(await pool.run('measure', { ...args, boost, matches: +matches, seed: 60000000 })), rows = rowsOf(game, s.pieces);
      return { rows, spread: spread(rows).corrected, draws: round(s.left[2] / matches), length: round(s.length / matches, 1), left: round((s.left[0] + s.left[2] / 2) / matches) };
    };
    const line = (rule, from, to, r, base) => {
      const was = Object.fromEntries(base.rows.map((x) => [x.id, x])), most = r.rows.filter((x) => was[x.id]).map((x) => ({ id: x.id, change: round(x.winRate - was[x.id].winRate) })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change))[0];
      return { rule, from, to, spread: r.spread, draws: r.draws, averageLength: r.length, leftWinRate: r.left, mostChanged: most };
    };
    const base = await run();
    out.push({ ...line('as it is', null, null, base, base), mostChanged: undefined });
    for (const p of numberPaths({ rules: game.rules })) for (const sign of [-1, 1]) {
      const now = Patch.get(game, 'rules', p), boost = { path: p, ids: ['rules'], sign };
      Patch.boost(game, boost);
      const to = Patch.get(game, 'rules', p);
      Patch.set(game, 'rules', p, now);
      out.push(line(p, now, to, await run(boost), base));
    }
    save('results/rules.json', out);
    for (const r of out) console.log(`${r.from === null ? r.rule : `${r.rule} ${r.from} -> ${round(r.to, 2)}`}: spread ${pct(r.spread)}, draws ${pct(r.draws)}, length ${r.averageLength}${r.mostChanged ? `, most changed ${r.mostChanged.id} ${r.mostChanged.change > 0 ? '+' : ''}${pct(r.mostChanged.change)}` : ''}`);
    if (!game.play && args.brain) console.log('The player was not taught again for these rules, so large effects need a second look.');
  },

  coverage() {
    const { game, file } = open();
    for (const c of covered(game, file)) console.log(`${{ yes: 'yes    ', no: 'NO     ', 'not yet': 'not yet' }[c.state]}  ${c.what}: ${c.how}`);
  },
});
