// Guess Dota 2 patches: node studies/dota2/run.js <folder for raw data> <first patch> [last patch]
// The rule: before each patch, learn from all earlier patches, then name every hero that is at least 50% likely to be nerfed or buffed.
// Version 2 (the default) does not guess a patch that comes within 10 days of the last one: those are quick repairs. Add "v1" for the locked first version.
// It never sees the patch it guesses. A patch that is not in changes.csv is only guessed, not scored ("next" is the coming one).
const fs = require('fs'), path = require('path');
const { rowsFor, fit, chance } = require('../learn');
const v1 = process.argv.includes('v1'), [, , dir, first, last = first] = process.argv.filter((a) => a !== 'v1'), SURE = 0.5, WAIT = v1 ? 0 : 10 * 86400;
const table = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const name = new Map(table(path.join(dir, 'heroes.csv')).map(([id, n]) => [Number(id), n]));
const patches = [...table(path.join(dir, 'patches.csv')).map(([patch, time]) => ({ patch, time: Number(time) })), { patch: 'next', time: Math.floor(Date.now() / 1000) }];
const days = table(path.join(dir, 'days.csv')).map((r) => r.map(Number)).map(([day, id, picks, bans, wins]) => ({ day, id, picks, bans, wins }));
const changes = table(path.join(__dirname, 'changes.csv')).map(([patch, id, buffs, nerfs, , change]) => ({ patch, id: Number(id), buffs: Number(buffs), nerfs: Number(nerfs), change }));

const rows = patches.map((_, k) => (k < 4 ? [] : rowsFor({ patches, days, changes }, k))), known = rows.map((r) => (r.some((x) => x.change) ? r : []));
const total = {}, add = (key, right, n, luck) => { const t = total[key] = total[key] || { right: 0, n: 0, luck: 0 }; t.right += right; t.n += n; t.luck += luck; };
console.log('patch,hero,guess,sure,real');
for (let k = patches.findIndex((p) => p.patch === first); k <= patches.findIndex((p) => p.patch === last); k += 1) {
  if (patches[k].time - patches[k - 1].time < WAIT) continue;
  const past = known.slice(0, k).flat(), strength = (r) => r.x[4];
  for (const kind of ['nerf', 'buff']) {
    const w = fit(past, kind), list = rows[k].map((r) => ({ ...r, sure: chance(w, r.x) })).sort((a, b) => b.sure - a.sure), mine = list.filter((r) => r.sure >= SURE);
    for (const r of mine) console.log([patches[k].patch, name.get(r.id), kind, r.sure.toFixed(2), known[k].length ? r.change || 'none' : '?'].join(','));
    if (!known[k].length) continue;
    const luck = (mine.length * list.filter((r) => r.change === kind).length) / list.length, hit = (l) => l.filter((r) => r.change === kind).length;
    const old = [...list].sort((a, b) => (kind === 'nerf' ? strength(b) - strength(a) : strength(a) - strength(b))).slice(0, mine.length);
    for (const g of [kind, 'all']) { add(`${g}, learned rule`, hit(mine), mine.length, luck); add(`${g}, old rule with as many guesses`, hit(old), mine.length, luck); }
    add(`${kind}s that really happened`, hit(mine), hit(list), 0);
  }
}
for (const [key, t] of Object.entries(total)) console.error(`${key}: ${t.right} of ${t.n} (${Math.round((100 * t.right) / t.n)}%)${t.luck ? `, by chance ${t.luck.toFixed(1)} (${Math.round((100 * t.luck) / t.n)}%)` : ' found'}`);
