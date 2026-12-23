// Guess balance changes from watched rounds: node studies/guess.js studies/<name>
// With "score" after it: compare the guesses with changes.csv, what the developers really did.
// The rule is fixed for all studies. Do not tune it to a patch you have already read.
//   nerf: in at least 40% of its side's rounds, and those rounds were won at least as often as the side's average
//   buff: in at most 5% of its side's rounds
// Things that both sides can take go under "both" in pool.json; each side of a round then counts once.
const fs = require('fs'), path = require('path');
const { rows } = require('../core/data');
const NERF = 0.4, BUFF = 0.05, PRIOR = 10;

function table(dir) {
  const list = rows(fs.readFileSync(path.join(dir, 'rounds.csv'), 'utf8')), pool = JSON.parse(fs.readFileSync(path.join(dir, 'pool.json'), 'utf8')), out = [];
  const both = pool.both || [], half = (side) => list.map((r) => ({ has: r[side].split(';').filter(Boolean), won: r.winner === side }));
  for (const side of ['attackers', 'defenders', ...(pool.both ? ['both'] : [])]) {
    const sides = side === 'both' ? [...half('attackers'), ...half('defenders')] : half(side);
    const average = sides.filter((r) => r.won).length / sides.length;
    const odd = sides.flatMap((r) => r.has).find((id) => ![...both, ...(side === 'both' ? [...pool.attackers, ...pool.defenders] : pool[side])].includes(id));
    if (odd) throw new Error(`"${odd}" is not one of the ${side}`);
    for (const id of pool[side]) {
      const mine = sides.filter((r) => r.has.includes(id)), wins = mine.filter((r) => r.won).length;
      const pick = mine.length / sides.length, edge = (wins + PRIOR * average) / (mine.length + PRIOR) - average;
      out.push({ id, side, rounds: mine.length, wins, pick, edge, guess: pick >= NERF && edge >= 0 ? 'nerf' : pick <= BUFF ? 'buff' : '' });
    }
  }
  return { rounds: list.length, rows: out.sort((a, b) => b.pick - a.pick) };
}
// How often a random draw of as many operators would do at least this well.
const choose = (n, k) => { let x = 1; for (let i = 0; i < k; i += 1) x = (x * (n - i)) / (i + 1); return k < 0 || k > n ? 0 : x; };
const draws = (all, right, n) => Array.from({ length: n + 1 }, (_, k) => (choose(right, k) * choose(all - right, n - k)) / choose(all, n));
function score(list, changes) {
  const parts = ['nerf', 'buff'].map((kind) => {
    const really = new Set(changes.filter((c) => c.change === kind).map((c) => c.id)), guessed = list.filter((r) => r.guess === kind).map((r) => r.id);
    return { kind, really: [...really], guessed, right: guessed.filter((id) => really.has(id)) };
  });
  const [a, b] = parts.map((p) => draws(list.length, p.really.length, p.guessed.length)), right = parts[0].right.length + parts[1].right.length;
  let atLeast = 0;
  a.forEach((x, i) => b.forEach((y, j) => { if (i + j >= right) atLeast += x * y; }));
  return { parts, right, guesses: parts.reduce((s, p) => s + p.guessed.length, 0), byChance: parts.reduce((s, p) => s + (p.guessed.length * p.really.length) / list.length, 0), atLeast };
}
const merge = (list) => `${list.reduce((s, x) => s + x.right, 0)} of ${list.reduce((s, x) => s + x.guesses, 0)} right, ${list.reduce((s, x) => s + x.byChance, 0).toFixed(1)} by chance`;
module.exports = { table, score, merge };

if (require.main === module) {
  const { rounds, rows: all } = table(process.argv[2]);
  if (process.argv[3] === 'score') {
    const changes = rows(fs.readFileSync(path.join(process.argv[2], 'changes.csv'), 'utf8')), sure = changes.filter((c) => c.counts === 'yes');
    const popular = all.map((r) => ({ ...r, guess: r.pick >= NERF ? 'nerf' : r.pick <= BUFF ? 'buff' : '' }));
    for (const [name, list, real] of [['locked guesses', all, sure], ['locked guesses, unclear changes counted too', all, changes], ['pick rate alone (not locked)', popular, sure]]) {
      const s = score(list, real);
      console.log(`${name}: ${s.right} of ${s.guesses} right, ${s.byChance.toFixed(1)} expected by chance (at least as good in ${Math.round(s.atLeast * 100)}% of random draws)`);
      for (const p of s.parts) console.log(`  ${p.kind}: right ${p.right.join(', ') || '-'} | wrong ${p.guessed.filter((id) => !p.right.includes(id)).join(', ') || '-'} | missed ${p.really.filter((id) => !p.right.includes(id)).join(', ') || '-'}`);
    }
    return;
  }
  console.log(`${rounds} rounds\n`);
  for (const r of all) console.log(`${r.id.padEnd(12)}${(r.side === 'both' ? 'both' : r.side.slice(0, -3)).padEnd(8)}${String(Math.round(r.pick * 100)).padStart(4)}%  won ${String(r.wins).padStart(2)} of ${String(r.rounds).padStart(2)}  ${(r.edge >= 0 ? '+' : '') + (r.edge * 100).toFixed(1).padStart(4)}  ${r.guess}`);
}
