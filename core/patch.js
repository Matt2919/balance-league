// Balance patches: [{ id, path, from, to, reason }]. They change the adapter's `data` in memory only.
const fs = require('fs');
const LIMITS = { pieces: 16, perPiece: 4, change: 0.2, step: () => 0 };

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const limits = (game) => ({ ...LIMITS, ...game.limits });
function find(game, id, path) {
  const keys = path.split('.'), last = keys.pop();
  return [keys.reduce((o, k) => (o == null ? o : o[k]), game.data[id]), last];
}
function get(game, id, path) { const [obj, key] = find(game, id, path); return obj && obj[key]; }

function problems(game, patch) {
  const L = limits(game), out = [], per = {}, seen = new Set();
  for (const e of patch) {
    const label = `${e.id} ${e.path}`;
    if (!Object.hasOwn(game.data, e.id)) { out.push(`${label}: no such piece`); continue; }
    if (!game.editable.test(e.path)) { out.push(`${label}: this value may not change`); continue; }
    const now = get(game, e.id, e.path);
    if (typeof now !== 'number') { out.push(`${label}: not a number in the game data`); continue; }
    if (Math.abs(now - e.from) > 1e-9) out.push(`${label}: "from" is ${e.from} but the game has ${now}`);
    // small whole numbers, such as a cost, move by a fixed step instead of a percentage
    const step = L.step(e.path);
    const ok = Number.isFinite(e.to) && (step ? Math.abs(e.to - now) <= step && Number.isInteger(e.to) : Math.abs(e.to - now) <= Math.abs(now) * L.change + 1e-9);
    if (!ok) out.push(`${label}: ${now} to ${e.to} is over the limit`);
    if (seen.has(label)) out.push(`${label}: listed twice`);
    seen.add(label);
    per[e.id] = (per[e.id] || 0) + 1;
    if (per[e.id] === L.perPiece + 1) out.push(`${e.id}: more than ${L.perPiece} changes`);
  }
  if (Object.keys(per).length > L.pieces) out.push(`more than ${L.pieces} pieces`);
  return out;
}
function apply(game, patch) {
  const bad = problems(game, patch);
  if (bad.length) throw new Error('Bad patch:\n' + bad.join('\n'));
  for (const e of patch) { const [obj, key] = find(game, e.id, e.path); obj[key] = e.to; }
}
const ids = (patch) => [...new Set(patch.map((e) => e.id))];
module.exports = { limits, read, get, problems, apply, ids };
