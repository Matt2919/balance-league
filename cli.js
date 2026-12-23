#!/usr/bin/env node
// The balance league:  node cli.js <command> <game> ...   (no arguments: help)
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { load, names, play } = require('./core/game');
const pool = require('./core/pool');
const Patch = require('./core/patch');
const Learn = require('./core/learn');
const { inspect, editable } = require('./core/contract');
const { closeAll } = require('./core/program');
const { Z, round, pct, se, wilson, spread } = require('./core/stats');
const Real = require('./core/real');

const HELP = `node cli.js <command> <game> [arguments] [--patch file] [--brain file | random]
<game> is a name in games/ or the path of an adapter folder in another project.

Start here
  new      <folder> [js | python]      a small working game to change into yours
  check    <game> [matches]            what is wrong with the adapter, and does either side have an advantage?
  auto     <game> [matches]            learn, measure, patch, judge the patch and export, in one go

One step at a time
  games                                list the games in games/
  learn    <game> [rounds] [matches] [seed]   teach a player by self-play -> brain.json, or the --brain file
  measure  <game> [matches] [seed] [name]   win rate of every piece in random loadouts -> results/<name>.json, .md
  levers   <game> [matches]            which numbers make a piece stronger? -> results/levers.json, for tune
  tune     <game> [rounds] [matches]   no-agent balancer: nudge the furthest outliers -> patches/rule.json
  validate <game> <patch>              does a patch keep to the limits?
  probe    <game> <patch> [matches]    quick test of the patched pieces (never uses the referee's seeds)
  league   <game> [name]               round robin of the drafted teams in teams/*.json
  referee  <game> <before> <after>...  compare measured results and judge each patch -> results/referee.md

Your targets
  targets  <game> [matches]            does the game meet targets.json, and did an update break any? Exits with 1 if so
  accept   <game>                      compare later updates with the last "targets" run -> accepted.json

Look closer
  skill    <game> [matches]            every piece with beginners, average and strong players -> results/skill.json
  detail   <game> [matches]            maps, sides, match length, partners, opponents, actions -> results/detail.json
  rules    <game> [matches]            what the numbers of the game itself do (time limit, energy...) -> results/rules.json
  coverage <game>                      what the league takes into account for this game, and what it doesn't

Real matches
  watch    <game> <video>...           read gameplay videos -> observations/<video>.json, and pictures for an agent
  real     <game>                      win and pick rates from observations/, next to the simulation -> results/real.json

  export   <game> [folder]             all findings as spreadsheets, one data file and a report for the browser

--skill 0.25   measure, tune, probe or league with weaker players (0 to 1)
--meta         draw the teams seen in real matches instead of random ones
--real         tune toward what real matches show
--strict       targets also exits with 1 when a target is unsure, or was missed before too`;

const argv = process.argv.slice(2);
const flag = (name) => { const at = argv.indexOf('--' + name); return at < 0 ? undefined : argv.splice(at, 2)[1]; };
const has = (name) => { const at = argv.indexOf('--' + name); return at >= 0 && !!argv.splice(at, 1); };
const options = { patch: flag('patch'), brain: flag('brain'), skill: flag('skill'), meta: has('meta'), real: has('real'), strict: has('strict') };
const [command, gameName, ...rest] = argv;
const add = (into, from) => { for (const k in from) into[k] = typeof from[k] === 'object' ? add(into[k] || {}, from[k]) : (into[k] || 0) + from[k]; return into; };
const total = (parts) => parts.reduce(add, {});
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const stop = (text) => { console.error(text); process.exit(1); };

function open() {
  const game = load(gameName), file = (...p) => path.join(game.dir, ...p);
  const save = (name, text) => { fs.mkdirSync(path.dirname(file(name)), { recursive: true }); fs.writeFileSync(file(name), typeof text === 'string' ? text : JSON.stringify(text, null, 1) + '\n'); };
  // a patch may be named or given as a path
  const patchFile = (p) => p && [path.resolve(p), file('patches', p), file('patches', p + '.json')].find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) || (p ? stop(`No patch ${p}`) : undefined);
  const brain = game.play || options.brain === 'random' ? undefined : options.brain ? path.resolve(options.brain) : file('brain.json');
  if (brain && !['learn', 'auto', 'check', 'validate', 'referee', 'coverage', 'watch', 'real', 'export'].includes(command) && !fs.existsSync(brain)) stop(`${game.name} has no learned player yet. Run "learn ${gameName}" first, or add --brain random.`);
  const args = { game: game.dir, patch: patchFile(options.patch), brain, copies: game.copies };
  if (options.skill !== undefined) {
    args.skill = +options.skill;
    if (!(args.skill >= 0 && args.skill <= 1)) stop('--skill is a number from 0 to 1.');
    if (!canVary(game, brain)) stop(`${game.name} has only one level of play. ${game.play ? 'Its play() must accept "skill": see ADAPTERS.md.' : 'Random play has no skill.'}`);
  }
  if (options.meta) args.drafts = Real.drafts(game);
  return { game, file, save, patchFile, args };
}
const canVary = (game, brain) => (game.play ? !!game.skill : !!brain);
function rowsOf(game, pieces) {
  return Object.entries(pieces).map(([id, s]) => {
    const winRate = ((s.wins || 0) + (s.draws || 0) / 2) / s.games;
    return { id, ...game.info(id), games: s.games, wins: s.wins, draws: s.draws, winRate: round(winRate), ci95: wilson(winRate, s.games), ...Object.fromEntries(Object.entries(s.sums).map(([k, v]) => [k, round(v / s.games, 3)])) };
  }).sort((a, b) => b.winRate - a.winRate);
}
const spreads = (rows) => {
  const out = { all: spread(rows) };
  for (const g of new Set(rows.map((r) => r.group))) if (g) out[g] = spread(rows.filter((r) => r.group === g));
  return out;
};

const commands = {
  new(folder, language = 'js') {
    const from = path.join(__dirname, 'templates', language);
    if (!folder || !fs.existsSync(from)) stop(`Say where, and in which language: node cli.js new <folder> [${fs.readdirSync(path.join(__dirname, 'templates')).join(' | ')}]`);
    const taken = fs.readdirSync(from).filter((f) => fs.existsSync(path.join(folder, f)));
    if (taken.length) stop(`${folder} already has ${taken.join(', ')}. Nothing was changed.`);
    fs.cpSync(from, folder, { recursive: true });
    const cli = path.relative(process.cwd(), __filename);
    console.log(`Made ${path.join(folder, fs.readdirSync(from).join(', '))}. It is a small game that works. Try it, then put your own rules in:\n\n  node ${cli} check ${folder}\n  node ${cli} auto ${folder}`);
  },

  async check(matches = 2000) {
    const { game, args } = open(), { bad, warn } = inspect(game);
    if (args.brain && !fs.existsSync(args.brain)) args.brain = undefined; // a new adapter is checked with random play
    if (warn.length) console.log(warn.map((w) => 'Note: ' + w).join('\n'));
    if (bad.length) { console.log(bad.join('\n')); process.exitCode = 1; return; }
    const ids = Object.keys(game.data);
    const sum = total(await pool.run('fairness', { ...args, matches: +matches }));
    for (const k in sum) {
      const [n, w] = [sum[k][0], sum[k][1]];
      if (!n) { bad.push(`${k}: every match was a draw`); continue; }
      const err = Z * Math.sqrt(0.25 / n), ok = Math.abs(w / n - 0.5) <= err * 1.3; // 2.5 standard errors, as two things are tested
      console.log(`${k === 'mirror' ? 'same loadout on both sides' : 'random loadouts'}: left wins ${pct(w / n)} of ${n} decided (50% ± ${pct(err)} expected)`);
      if (!ok) bad.push(`${k}: one side has an advantage`);
    }
    console.log(bad.length ? bad.join('\n') : `${game.title}: ${ids.length} pieces, ok`);
    process.exitCode = bad.length ? 1 : 0;
  },

  async learn(rounds = 25, matches = 400, seed = 1) {
    const { game, file, save, args } = open();
    if (game.play) stop(`${game.name} plays itself; there is nothing to learn.`);
    if (args.patch) Patch.apply(game, Patch.read(args.patch));
    const t0 = Date.now(), curve = [];
    const { net, first, best, played } = Learn.learn(game, { rounds: +rounds, matches: +matches, seed: +seed, log: (p) => { curve.push(p); console.log(`round ${p.round}: ${p.played} matches played, beats random play in ${pct(p.againstRandom)}`); } });
    const target = args.brain, extra = options.brain ? '-' + path.basename(target, '.json') : '';
    fs.writeFileSync(target, JSON.stringify({ game: game.name, patch: args.patch && path.basename(args.patch), played, net }) + '\n');
    save(`work/first${extra}.json`, JSON.stringify({ net: first }));
    const exam = async (rival) => { const s = total(await pool.run('duel', { ...args, brain: target, rival, matches: 4000 })); return round(s[1] / s[0]); };
    const report = { played, seed: +seed, kept: curve[best].round, seconds: round((Date.now() - t0) / 1000, 1), curve, exam: { matches: 4000, againstRandom: await exam(null), againstRoundOne: await exam(file(`work/first${extra}.json`)) } };
    save(`results/learning${extra}.json`, report);
    console.log(`Kept the player from round ${report.kept}. Exam on 4,000 unseen matches: ${pct(report.exam.againstRandom)} against random play, ${pct(report.exam.againstRoundOne)} against itself after round 1. ${report.seconds}s.`);
  },

  async measure(matches = 20000, seed = 1000000, name = 'baseline') {
    const { game, save, args } = open(), t0 = Date.now();
    const sum = total(await pool.run('measure', { ...args, matches: +matches, seed: +seed })), seconds = (Date.now() - t0) / 1000;
    const rows = rowsOf(game, sum.pieces), s = spreads(rows), left = (sum.left[0] + sum.left[2] / 2) / matches;
    const summary = { game: game.name, matches: +matches, seed: +seed, patch: args.patch && path.basename(args.patch), player: game.play ? 'built in' : args.brain ? 'learned' : 'random', skill: args.skill, teams: args.drafts && 'as in real matches', seconds: round(seconds, 1), matchesPerSecond: round(matches / seconds, 1), averageLength: round(sum.length / matches, 1), ends: sum.reasons, leftWinRate: round(left), spread: s };
    const extra = Object.keys(rows[0]).filter((k) => !['id', 'name', 'group', 'games', 'wins', 'draws', 'winRate', 'ci95'].includes(k));
    const table = (list) => [`| Piece | Games | Win rate | 95% interval | ${extra.join(' | ')} |`, '|---|---|---|---|' + '---|'.repeat(extra.length || 1)].concat(list.map((r) => `| ${r.name} | ${r.games} | ${pct(r.winRate)} | ${pct(r.ci95[0])} to ${pct(r.ci95[1])} | ${extra.map((k) => r[k]).join(' | ')} |`)).join('\n');
    const md = [`# ${game.title}: ${name}`, '', `${matches} random matches from seed ${seed}, ${summary.matchesPerSecond} per second, ${summary.player} player. Left side won ${pct(left)}. Ends: ${JSON.stringify(sum.reasons)}.`, '',
      `Spread of win rates around 50% (standard deviation, sampling noise removed): ${Object.entries(s).map(([k, v]) => `${k} ${pct(v.corrected)}`).join(', ')}. ${s.all.outside45to55} of ${rows.length} pieces are outside 45% to 55%.`, ''];
    for (const g of new Set(rows.map((r) => r.group))) {
      const list = rows.filter((r) => r.group === g), label = g ? ` (${g})` : '';
      if (list.length <= 24) md.push(`## Win rates${label}`, '', table(list), '');
      else md.push(`## Strongest${label}`, '', table(list.slice(0, 10)), '', `## Weakest${label}`, '', table(list.slice(-10).reverse()), '');
    }
    save(`results/${name}.json`, { summary, pieces: rows });
    save(`results/${name}.md`, md.join('\n'));
    console.log(md.slice(0, 5).join('\n') + `\nStrongest: ${rows.slice(0, 5).map((r) => `${r.id} ${pct(r.winRate)}`).join(', ')}. Weakest: ${rows.slice(-5).reverse().map((r) => `${r.id} ${pct(r.winRate)}`).join(', ')}.`);
  },

  // Raises one number at a time for half of the pieces, then for the other half, on the same matches.
  async levers(matches = 2000) {
    const { game, save, args } = open(), out = [], ids = Object.keys(game.data);
    for (const p of editable(game).slice(0, 40)) {
      const has = ids.filter((id) => typeof Patch.get(game, id, p) === 'number' && Patch.get(game, id, p) !== 0), half = [0, 1].map((k) => has.filter((_, i) => i % 2 === k));
      if (has.length < 2) continue;
      const runs = [];
      for (const list of half) runs.push(total(await pool.run('measure', { ...args, boost: { path: p, ids: list }, matches: +matches, seed: 20000000 })).pieces);
      let up = 0, n = 0;
      half.forEach((list, k) => list.forEach((id) => { const a = runs[k][id], b = runs[1 - k][id]; if (!a || !b) return; n += a.games; up += a.wins + a.draws / 2 - (b.wins + b.draws / 2); }));
      const gain = up / n, sure = Math.abs(gain) > Math.max(0.01, 3 * Math.sqrt(0.5 / n)), coarse = has.every((id) => Patch.stepOf(game, id, p));
      out.push({ path: p, gain: round(gain), use: sure && !coarse ? (gain < 0 ? '-' : '') + p : undefined, note: coarse ? 'moves by 1, too coarse for tune' : sure ? undefined : 'no clear effect' });
    }
    out.sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain));
    save('results/levers.json', out);
    console.log('Win rate gained when a number goes up by the most a patch may change it:');
    for (const l of out) console.log(`${l.path}: ${l.gain > 0 ? '+' : ''}${pct(l.gain)}${l.note ? ` (${l.note})` : ''}`);
  },

  // Several rounds keep the best patch found. Round 1 reads results/baseline.json; later rounds measure the patch so far on new seeds and correct it.
  async tune(rounds = 1, matches = 20000) {
    const { game, file, save, args } = open(), L = Patch.limits(game), factor = {}, off = (r) => Math.abs(r.winRate - 0.5);
    // "-cooldown" is a number that makes a piece weaker when it goes up
    if (!game.nudge && !fs.existsSync(file('results/levers.json'))) await commands.levers();
    const nudge = (game.nudge || json(file('results/levers.json')).filter((l) => l.use).map((l) => l.use)).map((p) => ({ down: p.startsWith('-'), p: p.replace(/^-/, '') }));
    if (!nudge.length) stop('No number is known to make a piece stronger, so there is nothing to tune with. Name some in "nudge".');
    const at = (rows, factor, patch) => ({ rows, factor, patch, spread: spread(rows).corrected });
    // --real: what real matches showed on top of the simulation is added to every measurement
    const shift = options.real ? Real.shift(file) : {}, real = (rows) => rows.map((r) => ({ ...r, winRate: round(Math.max(0.01, Math.min(0.99, r.winRate + (shift[r.id] || 0)))) }));
    let best = at(real(json(file('results/baseline.json')).pieces), {}, []), pull = 1.5;
    for (let k = 1; k <= rounds; k++) {
      const factor = { ...best.factor }, patch = [];
      for (const r of best.rows.slice().sort((a, b) => off(b) - off(a))) {
        if (!factor[r.id] && Object.keys(factor).length >= L.pieces) continue;
        factor[r.id] = Math.max(1 - L.change, Math.min(1 + L.change, (factor[r.id] || 1) + (0.5 - r.winRate) * pull));
      }
      for (const id in factor) for (const { p, down } of nudge.filter((x) => typeof Patch.get(game, id, x.p) === 'number').slice(0, L.perPiece)) {
        const from = Patch.get(game, id, p), f = down ? 2 - factor[id] : factor[id], x = from * f, to = !Number.isInteger(from) ? round(x) : f > 1 ? Math.floor(x + 1e-9) : Math.ceil(x - 1e-9);
        if (to !== from) patch.push({ id, path: p, from, to, reason: `win rate ${pct(best.rows.find((r) => r.id === id).winRate)} in round ${k}` });
      }
      save('patches/rule.json', patch);
      const did = `round ${k}: ${patch.length} values changed on ${Patch.ids(patch).length} pieces, spread was ${pct(best.spread)}`;
      if (+rounds === 1) { console.log(did); return patch; }
      const next = at(real(rowsOf(game, total(await pool.run('measure', { ...args, patch: file('patches/rule.json'), matches: +matches, seed: 10000000 + k * 1000000 })).pieces)), factor, patch);
      console.log(`${did} and became ${pct(next.spread)}${next.spread < best.spread ? '' : ', so not kept. The next step is half as big'}`);
      if (next.spread < best.spread) best = next; else pull /= 2;
    }
    save('patches/rule.json', best.patch);
    return best.patch;
  },

  validate(p) {
    const { game, patchFile } = open(), bad = Patch.problems(game, Patch.read(patchFile(p)));
    console.log(bad.length ? bad.join('\n') : 'patch is valid');
    process.exitCode = bad.length ? 1 : 0;
  },

  async probe(p, matches = 200) {
    const { game, file, patchFile, args } = open(), patch = patchFile(p), entries = Patch.read(patch), bad = Patch.problems(game, entries), n = Math.min(300, +matches);
    if (bad.length) stop('Bad patch:\n' + bad.join('\n'));
    const sum = total(await pool.run('probe', { ...args, patch, ids: Patch.ids(entries), matches: n })), was = Object.fromEntries(json(file('results/baseline.json')).pieces.map((r) => [r.id, r.winRate]));
    console.log(`win rate before -> after (after is ± ${(98 / Math.sqrt(n)).toFixed(0)} points)`);
    for (const id of Patch.ids(entries)) console.log(`${id}: ${pct(was[id])} -> ${pct(sum[id][1] / sum[id][0])}`);
  },

  async league(name = 'league') {
    const { game, file, save, args } = open(), T = [];
    for (const f of fs.readdirSync(file('teams')).filter((x) => x.endsWith('.json')).sort()) for (const t of json(file('teams', f))) {
      const by = path.basename(f, '.json');
      let loadout;
      try { loadout = game.loadout(t); } catch (e) { stop(`${by}: ${t.name}: ${e.message}`); }
      T.push({ team: `${by}: ${t.name}`, by, loadout, ids: game.ids(loadout), games: 0, points: 0 });
    }
    const matches = (await pool.run('league', { ...args, teams: T.map((t) => t.loadout), seeds: 3 })).flat();
    for (const [x, y, p] of matches) { T[x].games++; T[y].games++; T[x].points += p; T[y].points += 1 - p; }
    const group = (key) => {
      const g = {};
      for (const t of T) for (const id of [].concat(t[key])) add((g[id] = g[id] || {}), { picks: 1, games: t.games, points: t.points });
      return Object.fromEntries(Object.entries(g).map(([id, s]) => [id, { picks: s.picks, winRate: round(s.points / s.games) }]));
    };
    const teams = T.map((t) => ({ team: t.team, winRate: round(t.points / t.games), ids: t.ids })).sort((a, b) => b.winRate - a.winRate);
    const pieces = group('ids'), styles = group('by');
    const summary = { patch: args.patch && path.basename(args.patch), matches: matches.length, teams: T.length, spread: round(Math.sqrt(teams.reduce((s, t) => s + (t.winRate - 0.5) ** 2, 0) / teams.length)), piecesUsed: Object.keys(pieces).length };
    save(`results/${name}.json`, { summary, styles, teams, pieces });
    console.log([JSON.stringify(summary), JSON.stringify(styles)].concat(teams.map((t) => `${pct(t.winRate)} ${t.team}: ${t.ids.join(' ')}`)).join('\n'));
  },

  referee(beforeName, ...afterNames) {
    const { game, file, save, patchFile } = open(), read = (n) => json(file('results', n + '.json')), before = read(beforeName), was = Object.fromEntries(before.pieces.map((r) => [r.id, r]));
    const groups = Object.keys(before.summary.spread), off = (r) => Math.abs(r.winRate - 0.5), top = (rows) => pct(rows[0].winRate);
    const line = (name, d, more) => `| ${name} | ${groups.map((g) => pct(d.summary.spread[g].corrected)).join(' | ')} | ${d.summary.spread.all.outside45to55} | ${top(d.pieces)} | ${more.join(' | ')} |`;
    const heads = [`| Patch | ${groups.map((g) => 'Spread, ' + g).join(' | ')} | Outside 45% to 55% | Highest win rate | Kept | Unproven | Rejected | Newly unbalanced | Verdict |`, '|---|' + '---|'.repeat(groups.length + 7), line('none', before, ['', '', '', '', ''])], detail = [];
    for (const n of afterNames) {
      const after = read(n), now = Object.fromEntries(after.pieces.map((r) => [r.id, r]));
      for (const k of ['matches', 'seed', 'player', 'skill', 'teams']) if (after.summary[k] !== before.summary[k]) stop(`${n} was not measured with the same ${k} as ${beforeName}`);
      const ids = Patch.ids(Patch.read(patchFile(after.summary.patch))).filter((id) => was[id] && now[id]), count = { kept: 0, unproven: 0, rejected: 0 };
      detail.push(`## ${n}`, '', '| Piece | Before | After | Verdict |', '|---|---|---|---|');
      for (const id of ids) {
        const gain = off(was[id]) - off(now[id]), noise = Z * Math.hypot(se(was[id]), se(now[id])), v = gain > noise ? 'kept' : gain < -noise ? 'rejected' : 'unproven';
        count[v]++;
        detail.push(`| ${was[id].name} | ${pct(was[id].winRate)} | ${pct(now[id].winRate)} | ${v} |`);
      }
      // many pieces are tested at once, so ask for 3.5 standard errors before blaming the patch
      const broken = after.pieces.filter((r) => !ids.includes(r.id) && off(r) > 0.05 && off(r) - off(was[r.id]) > 3.5 * Math.hypot(se(r), se(was[r.id])));
      const pass = after.summary.spread.all.corrected < before.summary.spread.all.corrected && !broken.length && !count.rejected;
      heads.push(line(n, after, [count.kept, count.unproven, count.rejected, broken.map((r) => r.name).join(', ') || 'none', pass ? 'pass' : 'fail']));
      detail.push('');
    }
    const md = ['# Referee report', '', `${game.title}. The same ${before.summary.matches} random matches from seed ${before.summary.seed}, before and after each patch.`, ''].concat(heads, '', detail).join('\n');
    save('results/referee.md', md);
    console.log(md);
  },

  // From rules to report. A learned game is judged with two separately taught players, since one can mislead.
  async auto(matches = 10000) {
    const { game, file } = open(), step = (text) => console.log(`\n== ${text}`), second = file('work/second.json');
    step('Checking the adapter');
    await commands.check();
    if (process.exitCode) return;
    // a player is taught again when a file next to it has changed since
    const changed = Math.max(...fs.readdirSync(game.dir, { withFileTypes: true }).filter((f) => f.isFile() && !['brain.json', 'targets.json', 'accepted.json'].includes(f.name)).map((f) => fs.statSync(file(f.name)).mtimeMs));
    const teach = (brain, seed) => new Promise((resolve) => {
      if (fs.existsSync(brain) && fs.statSync(brain).mtimeMs > changed) { console.log(`Already taught: ${brain}`); return resolve(); }
      spawn(process.execPath, [__filename, 'learn', gameName, 25, 400, seed, '--brain', brain], { stdio: 'inherit' }).on('close', (code) => (code ? stop('Teaching failed.') : resolve()));
    });
    if (!game.play) {
      step('Teaching two players');
      fs.mkdirSync(path.dirname(second), { recursive: true });
      await Promise.all([teach(file('brain.json'), 1), teach(second, 2)]);
    }
    step('Measuring every piece');
    await commands.measure(matches);
    // what a single win rate hides, and all of it on paper
    const look = async (patch) => {
      if (canVary(game, !game.play)) {
        step('Beginners against strong players');
        await commands.skill(matches / 2);
        if (patch) { options.patch = patch; await commands.skill(matches / 2, 'skill-' + patch); options.patch = undefined; }
      }
      step('Maps, sides, partners, opponents and actions');
      await commands.detail(matches);
      if (game.rules) { step('The numbers of the game itself'); await commands.rules(matches / 5); }
      if (fs.existsSync(file('targets.json'))) { step('Your targets'); await commands.targets(matches); process.exitCode = 0; }
      step('Export');
      commands.export();
    };
    step('Writing a patch with a simple rule');
    if (!game.nudge) await commands.levers();
    if (!(await commands.tune(5, matches)).length) { console.log('The rule found nothing better than the game as it is.'); return look(); }
    const names = game.play ? [''] : ['', '-second'];
    for (const n of names) for (const [name, patch] of [['ref-before', undefined], ['ref-rule', 'rule']]) {
      Object.assign(options, { patch, brain: n ? second : undefined });
      step(`Playing unseen matches: ${name}${n}`);
      await commands.measure(matches, 30000000, name + n);
    }
    Object.assign(options, { patch: undefined, brain: undefined });
    step('Judging the patch');
    const report = [];
    for (const n of names) { commands.referee('ref-before' + n, 'ref-rule' + n); report.push(...['ref-before', 'ref-rule'].map((r) => json(file('results', `${r}${n}.json`)))); }
    const spreadOf = (r) => pct(r.summary.spread.all.corrected);
    await look('rule');
    step('In short');
    names.forEach((n, i) => console.log(`${game.play ? 'Spread' : i ? 'Second player: spread' : 'First player: spread'} ${spreadOf(report[2 * i])} before the patch, ${spreadOf(report[2 * i + 1])} after (lower is better balanced).`));
    if (!game.play) {
      const same = alike(report[0].pieces, report[2].pieces);
      console.log(`The two players agree ${same.toFixed(2)} about which pieces are strong (1 is perfect).${same < 0.9 ? ' That is low: what one of them finds may not hold for the other.' : ''}`);
    }
    console.log(`Everything is in ${file('results')}. The patch is a suggestion: ${file('patches', 'rule.json')}`);
  },
};
for (const f of fs.readdirSync(path.join(__dirname, 'commands'))) Object.assign(commands, require('./commands/' + f)({ open, options, total, json, stop, rowsOf, spreads, alike, canVary }));

// Correlation of two sets of win rates.
function alike(a, b) {
  const other = Object.fromEntries(b.map((r) => [r.id, r.winRate])), x = a.map((r) => [r.winRate, other[r.id]]).filter((r) => r[1] !== undefined);
  const mean = (f) => x.reduce((s, r) => s + f(r), 0) / x.length, [ma, mb] = [mean((r) => r[0]), mean((r) => r[1])];
  return mean((r) => (r[0] - ma) * (r[1] - mb)) / Math.sqrt(mean((r) => (r[0] - ma) ** 2) * mean((r) => (r[1] - mb) ** 2));
}

process.on('exit', closeAll);
if (command === 'games') for (const n of names()) console.log(`${n}: ${load(n).title}`);
else if (command === 'new') commands.new(gameName, ...rest);
else if (!Object.hasOwn(commands, command || '')) { console.log(HELP); process.exitCode = command ? 1 : 0; }
else Promise.resolve().then(() => commands[command](...rest)).catch((e) => stop(process.env.DEBUG ? e.stack : e.message));
