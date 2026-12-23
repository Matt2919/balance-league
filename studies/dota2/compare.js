// Agents against the learned rule, each held to the same number of names per patch: node studies/dota2/compare.js <raw folder> <patch>...
// Where the agents were equally sure about several heroes, the average over them counts.
const fs = require('fs'), path = require('path');
const { rowsFor, fit, chance } = require('../learn'), codes = require('./codes');
const [, , dir, ...list] = process.argv, table = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const patches = table(path.join(dir, 'patches.csv')).map(([patch, t]) => ({ patch, time: Number(t) }));
const days = table(path.join(dir, 'days.csv')).map((r) => r.map(Number)).map(([day, id, picks, bans, wins]) => ({ day, id, picks, bans, wins }));
const changes = table(path.join(__dirname, 'changes.csv')).map(([patch, id, buffs, nerfs, , change]) => ({ patch, id: Number(id), buffs: Number(buffs), nerfs: Number(nerfs), change }));
const heroes = table(path.join(dir, 'heroes.csv')).map(([id]) => Number(id));
const rows = patches.map((_, k) => (k < 4 ? [] : rowsFor({ patches, days, changes }, k))), known = rows.map((r) => (r.some((x) => x.change) ? r : []));
const total = {}, add = (key, right, n) => { const t = total[key] = total[key] || [0, 0]; t[0] += right; t[1] += n; };
const top = (l, n) => { // expected hits among the n surest, ties shared
  if (!n || !l.length) return 0;
  const s = [...l].sort((a, b) => b.sure - a.sure), edge = s[Math.min(n, s.length) - 1].sure, over = s.filter((r) => r.sure > edge), tie = s.filter((r) => r.sure === edge), hit = (x) => x.filter((r) => r.right).length;
  return hit(over) + (hit(tie) / tie.length) * (Math.min(n, s.length) - over.length);
};
for (const patch of list) {
  const k = patches.findIndex((p) => p.patch === patch), id = new Map([...codes(patch, heroes)].map(([i, c]) => [c, i])), real = new Map(rows[k].map((r) => [r.id, r.change]));
  const said = table(path.join(__dirname, 'agents', `answers-${patch}.csv`)).map(([h, guess, sure]) => ({ id: id.get(h), guess, sure: Number(sure) })).map((r) => ({ ...r, right: real.get(r.id) === r.guess }));
  for (const kind of ['nerf', 'buff']) {
    const w = fit(known.slice(0, k).flat(), kind), rule = rows[k].map((r) => ({ id: r.id, sure: chance(w, r.x), right: r.change === kind })), agents = said.filter((r) => r.guess === kind), few = rule.filter((r) => r.sure >= 0.5), n = Math.min(few.length, agents.length);
    for (const g of [kind, 'all']) {
      add(`${g}: rule, its own number of names`, top(rule, n), n); add(`${g}: agents, as few names as the rule`, top(agents, n), n);
      add(`${g}: agents, their own number of names`, top(agents, agents.length), agents.length); add(`${g}: rule, as many names as the agents`, top(rule, agents.length), agents.length);
      const sure = agents.filter((r) => r.sure >= 0.7); add(`${g}: agents, at least 70% sure`, top(sure, sure.length), sure.length); add(`${g}: rule, as many names as agents at 70%`, top(rule, sure.length), sure.length);
      const both = agents.filter((r) => few.some((f) => f.id === r.id)); add(`${g}: named by both`, both.filter((r) => r.right).length, both.length);
      add(`${g}: real changes the agents found`, agents.filter((r) => r.right).length, rule.filter((r) => r.right).length);
    }
    for (const r of agents) { const b = Math.min(0.8, Math.floor(r.sure * 10 + 1e-9) / 10); add(`agents ${Math.round(b * 100)}%${b === 0.8 ? ' or more' : ' to ' + Math.round(b * 100 + 9) + '%'} sure`, r.right ? 1 : 0, 1); }
  }
}
for (const [key, [r, n]] of Object.entries(total).sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (n) console.log(`${key}: ${r.toFixed(1)} of ${n} (${Math.round((100 * r) / n)}%)`);
