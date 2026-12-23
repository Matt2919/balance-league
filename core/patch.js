// Balance patches: [{ id, path, from, to, reason }]. They change the adapter's `data` in memory only.
// The id "rules" means the numbers of the game itself, such as the length of a match.
const fs = require('fs');
const LIMITS = { pieces: 16, perPiece: 4, change: 0.2 };

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const limits = (game) => ({ ...LIMITS, ...game.limits });
const isRules = (game, id) => id === 'rules' && !!game.rules && !Object.hasOwn(game.data, id);
function find(game, id, path) {
  const keys = path.split('.'), last = keys.pop();
  return [keys.reduce((o, k) => (o == null ? o : o[k]), isRules(game, id) ? game.rules : game.data[id]), last];
}
function get(game, id, path) { const [obj, key] = find(game, id, path); return obj && obj[key]; }
function set(game, id, path, to) { const [obj, key] = find(game, id, path); obj[key] = to; }

// Small whole numbers, such as a cost, move by 1 instead of a percentage. Unless the game says which ones they are,
// that is a value below 5 where every piece has a whole number: 20% could not move it.
function stepOf(game, id, path) {
  const L = limits(game), now = get(game, id, path);
  if (isRules(game, id)) return Math.abs(now) < 5 && Number.isInteger(now) ? 1 : 0;
  if (L.step) return L.step(path);
  return Math.abs(now) < 5 && whole(game, path) ? 1 : 0;
}
const whole = (game, path) => Object.keys(game.data).every((id) => { const v = get(game, id, path); return typeof v !== 'number' || Number.isInteger(v); });
// Raises one number of some pieces by the largest change a patch may make, to see what it does. sign -1 lowers it.
function boost(game, { path, ids, sign = 1 }) {
  const L = limits(game), round = isRules(game, ids[0]) ? Number.isInteger(get(game, 'rules', path)) : whole(game, path);
  for (const id of ids) { const [obj, key] = find(game, id, path), to = obj[key] + sign * (stepOf(game, id, path) || Math.abs(obj[key]) * L.change); obj[key] = !round ? to : sign > 0 ? Math.ceil(to - 1e-9) : Math.floor(to + 1e-9); }
}

function problems(game, patch) {
  const L = limits(game), out = [], per = {}, seen = new Set();
  for (const e of patch) {
    const label = `${e.id} ${e.path}`;
    if (!Object.hasOwn(game.data, e.id) && !isRules(game, e.id)) { out.push(`${label}: no such piece`); continue; }
    if (!isRules(game, e.id) && !game.editable.test(e.path)) { out.push(`${label}: this value may not change`); continue; }
    const now = get(game, e.id, e.path);
    if (typeof now !== 'number') { out.push(`${label}: not a number in the game data`); continue; }
    if (Math.abs(now - e.from) > 1e-9) out.push(`${label}: "from" is ${e.from} but the game has ${now}`);
    const step = stepOf(game, e.id, e.path);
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
  for (const e of patch) set(game, e.id, e.path, e.to);
}
const ids = (patch) => [...new Set(patch.map((e) => e.id))];
module.exports = { limits, read, get, set, stepOf, boost, problems, apply, ids };
