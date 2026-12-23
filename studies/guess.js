// Guess balance changes from watched rounds: node studies/guess.js studies/<name>
// The rule is fixed for all studies. Do not tune it to a patch you have already read.
//   nerf: in at least 40% of its side's rounds, and those rounds were won at least as often as the side's average
//   buff: in at most 5% of its side's rounds
const fs = require('fs'), path = require('path');
const { rows } = require('../core/data');
const NERF = 0.4, BUFF = 0.05, PRIOR = 10;

function table(dir) {
  const list = rows(fs.readFileSync(path.join(dir, 'rounds.csv'), 'utf8')), pool = JSON.parse(fs.readFileSync(path.join(dir, 'pool.json'), 'utf8')), out = [];
  for (const side of ['attackers', 'defenders']) {
    const average = list.filter((r) => r.winner === side).length / list.length;
    const seen = list.flatMap((r) => r[side].split(';').filter(Boolean)), odd = seen.find((id) => !pool[side].includes(id));
    if (odd) throw new Error(`"${odd}" is not one of the ${side}`);
    for (const id of pool[side]) {
      const mine = list.filter((r) => r[side].split(';').includes(id)), wins = mine.filter((r) => r.winner === side).length;
      const pick = mine.length / list.length, edge = (wins + PRIOR * average) / (mine.length + PRIOR) - average;
      out.push({ id, side, rounds: mine.length, wins, pick, edge, guess: pick >= NERF && edge >= 0 ? 'nerf' : pick <= BUFF ? 'buff' : '' });
    }
  }
  return { rounds: list.length, rows: out.sort((a, b) => b.pick - a.pick) };
}
module.exports = { table };

if (require.main === module) {
  const { rounds, rows: all } = table(process.argv[2]);
  console.log(`${rounds} rounds\n`);
  for (const r of all) console.log(`${r.id.padEnd(12)}${r.side.slice(0, -3).padEnd(8)}${String(Math.round(r.pick * 100)).padStart(4)}%  won ${String(r.wins).padStart(2)} of ${String(r.rounds).padStart(2)}  ${(r.edge >= 0 ? '+' : '') + (r.edge * 100).toFixed(1).padStart(4)}  ${r.guess}`);
}
