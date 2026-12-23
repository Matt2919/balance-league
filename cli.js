#!/usr/bin/env node
// The balance league:  node cli.js <command> <game> ...   (no arguments: help)
const fs = require('fs');
const path = require('path');
const { load, names, play } = require('./core/game');
const pool = require('./core/pool');
const Patch = require('./core/patch');
const Learn = require('./core/learn');
const { Z, round, pct, se, wilson, spread } = require('./core/stats');

const HELP = `node cli.js <command> <game> [arguments] [--patch file] [--brain file | random]
<game> is a name in games/ or the path of an adapter folder in another project.

  games                                list the games in games/
  check    <game> [matches]            is the adapter sound, and does neither side have an advantage?
  learn    <game> [rounds] [matches] [seed]   teach a player by self-play -> brain.json, or the --brain file
  measure  <game> [matches] [seed] [name]   win rate of every piece in random loadouts -> results/<name>.json, .md
  tune     <game> [rounds] [matches]   no-agent balancer: nudge the furthest outliers -> patches/rule.json
  validate <game> <patch>              does a patch keep to the limits?
  probe    <game> <patch> [matches]    quick test of the patched pieces (never uses the referee's seeds)
  league   <game> [name]               round robin of the drafted teams in teams/*.json
  referee  <game> <before> <after>...  compare measured results and judge each patch -> results/referee.md`;

const argv = process.argv.slice(2);
const flag = (name) => { const at = argv.indexOf('--' + name); return at < 0 ? undefined : argv.splice(at, 2)[1]; };
const options = { patch: flag('patch'), brain: flag('brain') };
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
  if (brain && command !== 'learn' && command !== 'validate' && command !== 'referee' && !fs.existsSync(brain)) stop(`${game.name} has no learned player yet. Run "learn ${gameName}" first, or add --brain random.`);
  const args = { game: game.dir, patch: patchFile(options.patch), brain };
  return { game, file, save, patchFile, args };
}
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
  async check(matches = 2000) {
    const { game, args } = open(), bad = [];
    const ids = Object.keys(game.data);
    for (const id of ids) if (!game.nudge.some((p) => typeof Patch.get(game, id, p) === 'number')) bad.push(`${id}: no "nudge" value exists`);
    for (const p of game.nudge) if (!game.editable.test(p)) bad.push(`nudge ${p} is not editable`);
    const once = () => { const rng = game.rng(5), loadouts = [game.draft(rng), game.draft(rng)]; return JSON.stringify(play(game, { loadouts, seed: 5 })); };
    if (once() !== once()) bad.push('the same seed gave two different matches');
    const sum = total(await pool.run('fairness', { ...args, matches: +matches }));
    for (const k in sum) {
      const [n, w] = [sum[k][0], sum[k][1]], err = Z * Math.sqrt(0.25 / n), ok = Math.abs(w / n - 0.5) <= err * 1.3; // 2.5 standard errors, as two things are tested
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
    const summary = { game: game.name, matches: +matches, seed: +seed, patch: args.patch && path.basename(args.patch), player: game.play ? 'built in' : args.brain ? 'learned' : 'random', seconds: round(seconds, 1), matchesPerSecond: round(matches / seconds, 1), averageLength: round(sum.length / matches, 1), ends: sum.reasons, leftWinRate: round(left), spread: s };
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

  // Round 1 reads results/baseline.json; later rounds measure the patch so far on new seeds and correct it.
  async tune(rounds = 1, matches = 20000) {
    const { game, file, save, args } = open(), L = Patch.limits(game), factor = {}, off = (r) => Math.abs(r.winRate - 0.5);
    let rows = json(file('results/baseline.json')).pieces, patch;
    for (let k = 1; k <= rounds; k++) {
      if (k > 1) rows = rowsOf(game, total(await pool.run('measure', { ...args, patch: file('patches/rule.json'), matches: +matches, seed: 10000000 + k * 1000000 })).pieces);
      for (const r of rows.slice().sort((a, b) => off(b) - off(a))) {
        if (!factor[r.id] && Object.keys(factor).length >= L.pieces) continue;
        factor[r.id] = Math.max(1 - L.change, Math.min(1 + L.change, (factor[r.id] || 1) + (0.5 - r.winRate) * 1.5));
      }
      patch = [];
      for (const id in factor) for (const p of game.nudge.filter((x) => typeof Patch.get(game, id, x) === 'number').slice(0, L.perPiece)) {
        const from = Patch.get(game, id, p), x = from * factor[id], to = !Number.isInteger(from) ? round(x) : factor[id] > 1 ? Math.floor(x + 1e-9) : Math.ceil(x - 1e-9);
        if (to !== from) patch.push({ id, path: p, from, to, reason: `win rate ${pct(rows.find((r) => r.id === id).winRate)} in round ${k}` });
      }
      save('patches/rule.json', patch);
      console.log(`round ${k}: spread before this change ${pct(spread(rows).corrected)}, ${patch.length} values changed on ${Patch.ids(patch).length} pieces`);
    }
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
      for (const k of ['matches', 'seed', 'player']) if (after.summary[k] !== before.summary[k]) stop(`${n} was not measured with the same ${k} as ${beforeName}`);
      const ids = Patch.ids(Patch.read(patchFile(after.summary.patch))), count = { kept: 0, unproven: 0, rejected: 0 };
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
};

if (command === 'games') for (const n of names()) console.log(`${n}: ${load(n).title}`);
else if (!Object.hasOwn(commands, command || '')) { console.log(HELP); process.exitCode = command ? 1 : 0; }
else Promise.resolve(commands[command](...rest)).catch((e) => stop(e.stack));
