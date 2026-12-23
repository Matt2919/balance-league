// Let agents decide the guesses, with no formula.
//   node studies/dota2/agents.js brief <raw folder> <out folder> <patch> [names]   what an agent may see before that patch
//   node studies/dota2/agents.js score <raw folder> <out folder> <patch>...        compare answers-<patch>.csv (hero,guess,sure,reason) with the real patch
//   node studies/dota2/agents.js vote <raw folder> <out folder>                       next-agents.csv from the answers next-*.csv: at least two agents, 70% sure on average
// Only names an agent is at least 70% sure about count; add "all" to score every name. Let agents name from 50% and cut here: the limit was measured that way.
// Without "names" heroes get codes, new for each patch, and the patch and date are left out: agents may remember old patches.
// A brief shows the last 4 patches, so one agent may only get patches that are at least 5 apart.
const fs = require('fs'), path = require('path');
const codes = require('./codes');
const [, , what, dir, out, ...rest] = process.argv, DAY = 86400, open = rest.includes('names'), SURE = rest.includes('all') ? 0 : 0.7;
const table = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const name = new Map(table(path.join(dir, 'heroes.csv')).map(([id, n]) => [Number(id), n]));
const patches = [...table(path.join(dir, 'patches.csv')).map(([patch, t]) => ({ patch, time: Number(t) })), { patch: 'next', time: Math.floor(Date.now() / 1000) }];
const changes = new Map(table(path.join(__dirname, 'changes.csv')).map(([patch, id, buffs, nerfs, , change]) => [patch + ' ' + id, { buffs, nerfs, change }]));
const label = (patch) => (open ? name : codes(patch, name.keys()));

if (what === 'brief') {
  const patch = rest[0], k = patches.findIndex((p) => p.patch === patch), before = Math.floor(patches[k].time / DAY), prev = Math.ceil(patches[k - 1].time / DAY);
  const from = Math.max(before - 45, Math.min(prev, before - 14)), days = table(path.join(dir, 'days.csv')).map((r) => r.map(Number));
  const count = (a, b) => { const o = new Map(); let picks = 0; for (const [d, id, p, n, w] of days) if (d >= a && d < b) { const x = o.get(id) || [0, 0, 0]; o.set(id, [x[0] + p, x[1] + n, x[2] + w]); picks += p; } return { o, games: picks / 10 }; };
  const now = count(from, before), old = count(from - Math.max(21, before - from), from), code = label(patch), pct = (x, g) => ((100 * x) / g).toFixed(1);
  const lines = [...new Set([...now.o.keys(), ...old.o.keys()])].map((id) => {
    const [p, b, w] = now.o.get(id) || [0, 0, 0], q = old.o.get(id) || [0, 0, 0], past = patches.slice(k - 4, k).reverse().map((x) => { const c = changes.get(x.patch + ' ' + id); return c ? `+${c.buffs}-${c.nerfs}` : '0'; });
    return [code.get(id), pct(p, now.games), pct(b, now.games), p ? pct(w, p) : '', pct(q[0] + q[1], old.games), ...past];
  }).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const intro = `${Math.round(now.games)} professional matches. The last patch came ${Math.round((patches[k].time - patches[k - 1].time) / DAY)} days earlier.\npick, ban: % of matches. win: % of its matches. contest_before: pick + ban in the period before. ago1 to ago4: the last four patches, newest first, +buff lines -nerf lines, 0 = not changed.\n`;
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, `brief-${patch}.csv`), intro + 'hero,pick,ban,win,contest_before,ago1,ago2,ago3,ago4\n' + lines.map((l) => l.join(',')).join('\n') + '\n');
} else if (what === 'vote') {
  const files = fs.readdirSync(out).filter((f) => /^next-.*\.csv$/.test(f)), votes = {};
  for (const f of files) for (const [h, g, sure] of table(path.join(out, f))) (votes[`${h},${g}`] = votes[`${h},${g}`] || []).push(Number(sure));
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, kept = Object.entries(votes).filter(([, l]) => l.length > 1 && mean(l) >= SURE - 1e-9).sort((a, b) => mean(b[1]) - mean(a[1]));
  fs.writeFileSync(path.join(__dirname, 'next-agents.csv'), 'hero,guess,votes,sure\n' + kept.map(([k, l]) => `${k},${l.length},${mean(l).toFixed(2)}\n`).join(''));
} else {
  const sum = {};
  for (const patch of rest.filter((p) => !['names', 'all'].includes(p))) {
    const code = label(patch), seen = fs.readFileSync(path.join(out, `brief-${patch}.csv`), 'utf8').trim().split('\n').slice(3).map((l) => l.split(',')[0]);
    const real = new Map([...code].map(([id, c]) => [c, (changes.get(patch + ' ' + id) || { change: '' }).change])), said = table(path.join(out, `answers-${patch}.csv`));
    const bad = said.find(([h, g]) => !seen.includes(h) || !['nerf', 'buff'].includes(g));
    if (bad) throw new Error(`${patch}: cannot read "${bad.slice(0, 2)}"`);
    for (const kind of ['nerf', 'buff']) {
      const mine = said.filter((r) => r[1] === kind && Number(r[2]) >= SURE), right = mine.filter((r) => real.get(r[0]) === kind).length, luck = (mine.length * seen.filter((h) => real.get(h) === kind).length) / seen.length;
      for (const g of [kind, 'all']) { const t = sum[g] = sum[g] || [0, 0, 0]; t[0] += right; t[1] += mine.length; t[2] += luck; }
    }
  }
  for (const [g, [r, n, l]] of Object.entries(sum)) console.log(!n ? `${g}: no names` : `${g}: ${r} of ${n} right (${Math.round((100 * r) / n)}%), by chance ${l.toFixed(1)}`);
}
