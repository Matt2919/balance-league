// Holds the game to the designer's own targets, and says what an update changed since the state that was accepted.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pool = require('../core/pool');
const Targets = require('../core/targets');
const { numberPaths } = require('../core/data');
const Patch = require('../core/patch');
const { round, pct, styles } = require('../core/stats');

const SEED = 70000000, RULES = 'rules of the game';
const numbers = (game) => {
  const paths = numberPaths(game.data), out = {};
  for (const id in game.data) out[id] = Object.fromEntries(paths.map((p) => [p, Patch.get(game, id, p)]).filter(([, v]) => typeof v === 'number'));
  if (game.rules) out[RULES] = Object.fromEntries(numberPaths({ rules: game.rules }).map((p) => [p, Patch.get(game, 'rules', p)]));
  return out;
};
const edits = (was, now) => [...new Set([...Object.keys(was), ...Object.keys(now)])].flatMap((id) => {
  if (!now[id] || !was[id]) return [`${id} ${now[id] ? 'is new' : 'is gone'}`];
  return [...new Set([...Object.keys(was[id]), ...Object.keys(now[id])])].filter((p) => was[id][p] !== now[id][p]).map((p) => `${id} ${p} ${was[id][p] ?? 'none'} -> ${now[id][p] ?? 'none'}`);
});
// the numbers of the pieces and rules that are in both states, as they were
const undo = (was, now) => Object.keys(now).filter((id) => was[id]).flatMap((id) => Object.keys(now[id]).filter((path) => was[id][path] !== undefined && was[id][path] !== now[id][path]).map((path) => ({ id: id === RULES ? 'rules' : id, path, to: was[id][path] })));
const WORDS = { pass: 'met', fail: 'missed', unsure: 'unsure' };
const CLOSER = 3000; // extra games per changed piece at most; all of them together get as many as the whole run has matches
const some = (list, n = 10) => list.slice(0, n).concat(list.length > n ? [`and ${list.length - n} more`] : []);

module.exports = ({ open, options, total, json, stop, rowsOf, canVary }) => ({
  async targets(matches) {
    const sums = (parts) => Object.fromEntries(Object.entries(total(parts.map((p) => p.games))).map(([id, s]) => [id, Object.values(s)]));
    const { game, file, save, args } = open();
    if (args.skill !== undefined) stop('Skill levels go into targets.json, under "skill".');
    if (!fs.existsSync(file('targets.json'))) stop(`Write what you want in ${file('targets.json')}, for example { "pieces": [0.45, 0.55], "draws": [0, 0.05] }. See TARGETS.md.`);
    const wanted = json(file('targets.json')), bad = Targets.problems(game, wanted), levels = Object.keys(wanted.skill || {});
    if (levels.length && !canVary(game, args.brain)) bad.push('skill: this game has only one level of play. See ADAPTERS.md.');
    if (bad.length) stop(bad.join('\n'));
    const accepted = fs.existsSync(file('accepted.json')) ? json(file('accepted.json')) : undefined, n = +(matches || (accepted ? accepted.summary.matches : 20000));
    const summary = { game: game.name, matches: n, seed: SEED, patch: args.patch && path.basename(args.patch), teams: args.drafts && 'as in real matches', player: game.play ? 'built in' : args.brain ? crypto.createHash('sha1').update(fs.readFileSync(args.brain)).digest('hex').slice(0, 12) : 'random' };
    if (accepted && accepted.summary.teams !== summary.teams) stop('The accepted run used other teams. Use --meta for both or for neither.');
    if (args.patch) Patch.apply(game, Patch.read(args.patch));
    const rows = [], runs = {}, now = numbers(game), changed = accepted ? edits(accepted.numbers, now) : [];
    const touched = new Set(accepted ? Object.keys(now).filter((id) => id !== RULES && JSON.stringify(now[id]) !== JSON.stringify(accepted.numbers[id])) : []);
    for (const level of ['', ...levels]) {
      const goal = level ? wanted.skill[level] : wanted, before = accepted && accepted.runs[level];
      const parts = await pool.run('measure', { ...args, matches: n, seed: SEED, track: true, before: before && before.winners, ...(level && { skill: +level }) });
      const winners = Array.from({ length: n }, (_, i) => parts[i % parts.length].winners[Math.floor(i / parts.length)]).join('');
      const sum = total(parts.map(({ winners: _, ...p }) => p));
      const found = Targets.results(goal, rowsOf(game, sum.pieces), { matches: n, style: styles(sum.pieces), left: (sum.left[0] + sum.left[2] / 2) / n, draws: sum.left[2] / n, length: sum.length / n, squares: sum.squares, started: sum.first[0], first: sum.first[1] });
      // the very same matches can be compared one by one, which shows far smaller changes, as long as the draft is the same
      const shifts = before && accepted.summary.player === summary.player && before.teams === sum.teams && before.winners.length === n ? sum.shifts : undefined;
      runs[level] = { winners, teams: sum.teams };
      const old = accepted && accepted.rows.filter((r) => (r.skill || '') === level);
      let seen = accepted ? Targets.compare(found, old, shifts) : found.map((r) => ({ ...r, broken: r.status === 'fail' }));
      // leave out what is clear already, and changes that made no difference in any match
      const look = seen.filter((r) => touched.has(r.id) && !r.broken && r.status !== 'pass' && !(shifts && shifts[r.id] && !shifts[r.id][2])).map((r) => r.id), each = Math.min(CLOSER, Math.floor(n / look.length));
      if (look.length && each >= 100) {
        const more = { ...args, ids: look, each, from: n, tries: 200 * n, seed: SEED, ...(level && { skill: +level }) };
        const fresh = await pool.run('focus', more);
        seen = Targets.closer(seen, sums(fresh), styles(sum.pieces));
        // the same matches with the old numbers, for those that miss their target now
        const missed = seen.filter((r) => look.includes(r.id) && r.status === 'fail' && !r.broken).map((r) => r.id);
        if (missed.length) seen = Targets.blame(seen, sums(await pool.run('focus', { ...more, ids: missed, undo: undo(accepted.numbers, now), after: fresh.map((p) => p.seen) })));
      }
      rows.push(...seen.map((r) => ({ ...(level && { skill: level }), ...r })));
    }
    const count = (s) => rows.filter((r) => r.status === s).length;
    const show = (r, x) => (r.target === 'length' ? round(x, 1) : pct(x)), label = (r) => `${r.name}${r.skill ? ` at skill ${r.skill}` : ''}`;
    const say = (r) => `${label(r)}: ${r.was !== undefined && r.was !== r.value ? `${show(r, r.was)} -> ` : ''}${show(r, r.value)}, wanted ${show(r, r.range[0])} to ${show(r, r.range[1])}`;
    const far = (r) => Math.max(r.range[0] - r.value, r.value - r.range[1]), broken = rows.filter((r) => r.broken).sort((a, b) => far(b) - far(a));
    const known = rows.filter((r) => r.status === 'fail' && !r.broken && r.wasStatus === 'fail'), near = rows.filter((r) => r.status === 'fail' && !r.broken && r.wasStatus !== 'fail'), moved = rows.filter((r) => r.moved && !r.broken).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)), mended = rows.filter((r) => r.wasStatus === 'fail' && (r.status === 'pass' || (r.moved && r.status !== 'fail')));
    const more = Targets.enough(rows, n), md = [`# ${game.title}: targets`, '', `${count('pass')} met, ${count('fail')} missed, ${count('unsure')} unsure, over ${n} matches${summary.patch ? ` with the patch ${summary.patch}` : ''}.`];
    const list = (title, items, most) => { if (items.length) md.push('', `## ${title}`, '', ...some(items, most).map((x) => `- ${x}`)); };
    list('Numbers changed since the accepted state', changed);
    list('Win rates of the changed pieces', rows.filter((r) => touched.has(r.id) && !r.broken).map((r) => `${say(r)}: ${WORDS[r.status]}`));
    list(accepted ? 'Broken or made worse by the update' : 'Missed', broken.map(say), 30);
    list('No longer missed', mended.map(say));
    list('Moved, but still not missed', moved.filter((r) => r.status !== 'fail' && !touched.has(r.id) && !mended.includes(r)).map(say));
    list('Missed, though the update moved it too little to blame', near.map(say));
    list('Missed before too', known.map(say));
    if (accepted && !broken.length) md.push('', `The update breaks no target.${moved.length || changed.length ? '' : ' Nothing moved.'}`);
    if (count('unsure')) md.push('', `Unsure means that the range is neither clearly met nor clearly missed.${more ? ` About ${more.toLocaleString('en')} matches would settle half of these.` : ''}`);
    if (changed.length && !game.play && args.brain && accepted.summary.player === summary.player) md.push('', 'The player was taught before these numbers changed. Run "learn" again to be sure.');
    save('results/targets.json', JSON.stringify({ summary: { ...summary, pass: count('pass'), fail: count('fail'), unsure: count('unsure'), broken: broken.length }, rows, runs, numbers: now }) + '\n');
    save('results/targets.md', md.join('\n') + '\n');
    console.log(md.join('\n'));
    process.exitCode = broken.length || (options.strict && count('pass') < rows.length) ? 1 : 0;
  },

  // From now on an update is compared with this state.
  accept() {
    const { game, file, save } = open();
    if (!fs.existsSync(file('results/targets.json'))) stop('Run "targets" first, then accept what it shows.');
    const last = json(file('results/targets.json'));
    if (last.summary.patch) stop(`The last run had the patch ${last.summary.patch}, which is not in the game. Put it in the game, or run "targets" without it.`);
    if (edits(last.numbers, numbers(game)).length) stop('The numbers changed since the last run. Run "targets" again first.');
    save('accepted.json', JSON.stringify({ summary: last.summary, rows: last.rows.map(({ skill, plain, ...r }) => { const { was, wasStatus, change, moved, broken, ...kept } = plain || r; return { ...(skill && { skill }), ...kept }; }), runs: last.runs, numbers: last.numbers }) + '\n');
    console.log(`Accepted: ${last.summary.pass} targets met, ${last.summary.fail} missed, ${last.summary.unsure} unsure. "targets" now warns when an update breaks one. Keep ${file('accepted.json')} in git.`);
  },
});
