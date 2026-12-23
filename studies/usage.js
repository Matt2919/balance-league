// Guess balance changes from published usage and win rates: node studies/usage.js studies/<name>
// With "score" after it: compare the guesses with changes.csv, what the developers really did.
// The rule is fixed for all studies. Do not tune it to a patch you have already read.
//   strength = how far above the average a character is in win rate, plus the same for usage (log scale), at the highest rank
//   nerf: the strongest quarter    buff: the weakest quarter
const fs = require('fs'), path = require('path');
const { rows } = require('../core/data');
const { score, merge } = require('./guess');

const z = (list) => { const m = list.reduce((a, b) => a + b, 0) / list.length, s = Math.sqrt(list.reduce((a, b) => a + (b - m) ** 2, 0) / list.length); return list.map((x) => (x - m) / s); };
function guess(list, value) {
  const order = list.map((r, i) => ({ id: r.id, value: value[i] })).sort((a, b) => b.value - a.value), n = Math.round(list.length / 4);
  return order.map((r, i) => ({ ...r, guess: i < n ? 'nerf' : i >= order.length - n ? 'buff' : '' }));
}
function rules(list) {
  const win = z(list.map((r) => Number(r.win))), use = z(list.map((r) => Math.log(Number(r.use))));
  return { 'usage and win rate (the rule)': guess(list, win.map((w, i) => w + use[i])), 'win rate alone': guess(list, win), 'usage alone': guess(list, use) };
}
const names = (list, kind) => list.filter((r) => r.guess === kind).map((r) => r.id).join(', ');

if (require.main === module) {
  const dir = process.argv[2], read = (f) => rows(fs.readFileSync(path.join(dir, f), 'utf8')), all = read('usage.csv');
  const own = fs.existsSync(path.join(dir, 'own.csv')) ? read('own.csv') : [], real = process.argv[3] === 'score' && read('changes.csv'), total = {};
  for (const patch of [...new Set(all.map((r) => r.patch))]) {
    if (real && !real.some((c) => c.patch === patch)) { console.log(`\n${patch}: not in changes.csv, not scored`); continue; }
    const list = all.filter((r) => r.patch === patch), sets = rules(list), mine = own.filter((r) => r.patch === patch);
    if (mine.length) sets['own judgement'] = list.map((r) => ({ id: r.id, guess: (mine.find((m) => m.id === r.id) || { guess: '' }).guess }));
    console.log(`\n${patch}, ${list.length} characters, data of ${list[0].month}`);
    for (const [name, g] of Object.entries(sets)) {
      if (!real) { console.log(`  ${name}\n    nerf ${names(g, 'nerf')}\n    buff ${names(g, 'buff')}`); continue; }
      const s = score(g, real.filter((c) => c.patch === patch));
      (total[name] = total[name] || []).push(s);
      console.log(`  ${name}: ${s.right} of ${s.guesses} right, ${s.byChance.toFixed(1)} by chance (${Math.round(s.atLeast * 100)}%)`);
      for (const p of s.parts) console.log(`    ${p.kind}: right ${p.right.join(', ') || '-'} | wrong ${p.guessed.filter((id) => !p.right.includes(id)).join(', ') || '-'}`);
    }
  }
  if (real) { console.log('\nAll patches together'); for (const [name, list] of Object.entries(total)) console.log(`  ${name}: ${merge(list)}`); }
}
