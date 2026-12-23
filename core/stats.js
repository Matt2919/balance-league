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
module.exports = { Z, round, pct, se, wilson, spread };
