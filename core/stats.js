// The numbers every report shares.
const Z = 1.96;
const round = (x, n = 4) => +x.toFixed(n);
const pct = (x) => (100 * x).toFixed(1) + '%';
const se = (r) => Math.sqrt((r.winRate * (1 - r.winRate)) / r.games);
function wilson(p, n, z = Z) {
  const mid = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return [round(mid - half), round(mid + half)];
}
// How far win rates lie from 50%: as measured, and with the sampling noise taken out.
function spread(rows) {
  const mean = (f) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
  const raw = mean((r) => (r.winRate - 0.5) ** 2), noise = mean((r) => se(r) ** 2);
  return { pieces: rows.length, measured: round(Math.sqrt(raw)), corrected: round(Math.sqrt(Math.max(0, raw - noise))), outside45to55: rows.filter((r) => Math.abs(r.winRate - 0.5) > 0.05).length };
}
// How far a piece's win rate may be off because of who plays it: the noise that is left with a few players, each with
// their own style. The luck of the matches is taken out. pieces: with and against each player [games, points].
function styles(pieces) {
  const part = (key) => {
    let sum = 0, n = 0, many = 0;
    for (const id in pieces) {
      const cells = Object.values(pieces[id][key] || {}).map(Object.values).filter(([g]) => g > 1);
      if (cells.length < 2) continue;
      const rates = cells.map(([g, w]) => w / g), mean = rates.reduce((a, b) => a + b, 0) / rates.length;
      const luck = cells.reduce((s, [g, w]) => s + ((w / g) * (1 - w / g)) / g, 0) / cells.length;
      sum += rates.reduce((s, r) => s + (r - mean) ** 2, 0) / (rates.length - 1) - luck; n += 1; many = Math.max(many, cells.length);
    }
    return n ? Math.max(0, sum / n) / many : 0;
  };
  return Math.sqrt(part('with') + part('against'));
}
module.exports = { styles, Z, round, pct, se, wilson, spread };
