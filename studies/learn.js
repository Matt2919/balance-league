// Learn from past patches which things get nerfed or buffed next.
// Input: patches [{ patch, time }], days [{ day, id, picks, bans, wins }], changes [{ patch, id, change, buffs, nerfs }].
const DAY = 86400, FEATURES = ['contest', 'pick', 'ban', 'win', 'strength', 'contestWin', 'trend', 'winTrend', 'last', 'lastSize', 'older', 'since', 'touched'];
const z = (list) => { const m = list.reduce((a, b) => a + b, 0) / list.length, s = Math.sqrt(list.reduce((a, b) => a + (b - m) ** 2, 0) / list.length) || 1; return list.map((x) => Math.max(-3, Math.min(3, (x - m) / s))); };

// One row per patch and hero; only uses what was known before the patch came out.
function rowsFor({ patches, days, changes }, k, { least = 14, most = 45 } = {}) {
  const at = patches[k].time, before = Math.floor(at / DAY), since = k ? Math.ceil(patches[k - 1].time / DAY) : before - most, from = Math.max(before - most, Math.min(since, before - least));
  const count = (a, b) => { const o = new Map(); for (const r of days) if (r.day >= a && r.day < b) { const x = o.get(r.id) || { picks: 0, bans: 0, wins: 0 }; x.picks += r.picks; x.bans += r.bans; x.wins += r.wins; o.set(r.id, x); } return o; };
  const now = count(from, before), old = count(from - Math.max(21, before - from), from), games = (o) => [...o.values()].reduce((s, r) => s + r.picks, 0) / 10 || 1, gn = games(now), go = games(old);
  const ids = [...new Set([...now.keys(), ...old.keys()])].sort((a, b) => a - b), none = { picks: 0, bans: 0, wins: 0 };
  const rate = (o, g, id) => { const r = o.get(id) || none; return { pick: Math.log((r.picks + 1) / g), ban: Math.log((r.bans + 1) / g), contest: Math.log((r.picks + r.bans + 1) / g), win: (r.wins + 15) / (r.picks + 30) }; };
  const a = ids.map((id) => rate(now, gn, id)), b = ids.map((id) => rate(old, go, id)), col = {};
  for (const f of ['pick', 'ban', 'contest', 'win']) col[f] = z(a.map((r) => r[f]));
  col.trend = z(a.map((r, i) => r.contest - b[i].contest)); col.winTrend = z(a.map((r, i) => r.win - b[i].win));
  const past = patches.slice(0, k).map((p) => p.patch).reverse(), by = new Map(changes.map((c) => [c.patch + ' ' + c.id, c])), sign = (c) => (!c ? 0 : c.change === 'buff' ? 1 : c.change === 'nerf' ? -1 : 0);
  return ids.map((id, i) => {
    const h = past.slice(0, 12).map((p) => by.get(p + ' ' + id)), real = by.get(patches[k].patch + ' ' + id), gap = h.findIndex(Boolean);
    const x = { contest: col.contest[i], pick: col.pick[i], ban: col.ban[i], win: col.win[i], strength: col.contest[i] + col.win[i], contestWin: col.contest[i] * col.win[i], trend: col.trend[i], winTrend: col.winTrend[i],
      last: sign(h[0]), lastSize: h[0] ? Math.max(-1, Math.min(1, (h[0].buffs - h[0].nerfs) / 5)) : 0, older: h.slice(1, 5).reduce((s, c) => s + sign(c), 0) / 2, since: gap < 0 ? 1 : gap / 12, touched: h.slice(0, 5).filter(Boolean).length / 5 };
    return { patch: patches[k].patch, id, x: FEATURES.map((f) => x[f]), change: real ? real.change : '' };
  });
}
// Logistic regression with a small penalty, by Newton steps.
function fit(rows, kind, penalty = 5) {
  const X = rows.map((r) => [1, ...r.x]), y = rows.map((r) => (r.change === kind ? 1 : 0)), n = X[0].length, w = new Array(n).fill(0);
  for (let step = 0; step < 12; step += 1) {
    const g = w.map((v, j) => (j ? -penalty * v : 0)), H = w.map((_, i) => w.map((__, j) => (i === j ? (i ? penalty : 1e-6) : 0)));
    X.forEach((x, r) => { const p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0))), q = p * (1 - p); for (let i = 0; i < n; i += 1) { g[i] += (y[r] - p) * x[i]; for (let j = 0; j < n; j += 1) H[i][j] += q * x[i] * x[j]; } });
    for (let i = 0; i < n; i += 1) { const d = H[i][i]; for (let j = i; j < n; j += 1) H[i][j] /= d; g[i] /= d; for (let r = 0; r < n; r += 1) if (r !== i) { const f = H[r][i]; if (f) { for (let j = i; j < n; j += 1) H[r][j] -= f * H[i][j]; g[r] -= f * g[i]; } } }
    g.forEach((v, j) => { w[j] += v; });
  }
  return w;
}
const chance = (w, x) => 1 / (1 + Math.exp(-(w[0] + x.reduce((s, v, j) => s + v * w[j + 1], 0))));
module.exports = { FEATURES, rowsFor, fit, chance };
