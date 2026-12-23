// Turns what a player sees and may do into the numbers the net needs, so an adapter can return plain data.
// Numbers are scaled, words become yes/no inputs, and the id of a piece also brings that piece's current numbers.
// A list that always has the same length is read by position. Any other list is a pile: its items are added up.
const MOST = 300;
const plain = (v) => Array.isArray(v) && v.every((x) => typeof x === 'number');

function walk(data, piles, value, key, add, lists) {
  const type = typeof value;
  if (type === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${key} is ${value}, not a normal number`);
    add(key, value);
  } else if (type === 'boolean') add(key, value ? 1 : 0);
  else if (type === 'string') {
    if (key.startsWith('piece ')) return; // names and texts in the data say nothing the id doesn't
    add(`${key}=${value}`, 1);
    if (Object.hasOwn(data, value)) walk(data, piles, data[value], `piece ${key}`, add, lists);
  } else if (Array.isArray(value)) {
    const pile = piles.has(key);
    if (lists) lists(key, value.length);
    if (pile) add(`${key}.length`, value.length);
    value.forEach((v, i) => walk(data, piles, v, `${key}[${pile ? '' : i}]`, add, lists));
  } else if (value) for (const k in value) walk(data, piles, value[k], `${key}.${k}`, add, lists);
}

// Looks at examples [see, action] and decides how to read them. undefined: number lists that need no work.
function study(game, examples) {
  const size = plain(examples[0][0]) && plain(examples[0][1]) && examples[0].flat().length;
  if (size && examples.every(([s, a]) => plain(s) && plain(a) && s.length + a.length === size)) {
    const top = Array(size).fill(0);
    for (const e of examples) e.flat().forEach((x, i) => { top[i] = Math.max(top[i], Math.abs(x)); });
    return top.some((x) => x > 4) ? { scale: top.map((x) => (x > 4 ? x : 1)) } : undefined;
  }
  const piles = new Set();
  const each = (e, add, lists) => { walk(game.data, piles, e[0], 'see', add, lists); walk(game.data, piles, e[1], 'do', add, lists); };
  for (let found = true; found;) {
    const length = new Map();
    found = false;
    for (const e of examples) each(e, () => {}, (key, n) => { if (!length.has(key)) length.set(key, n); else if (length.get(key) !== n && !piles.has(key)) { piles.add(key); found = true; } });
  }
  const stats = new Map();
  for (const e of examples) {
    const row = new Map();
    each(e, (key, x) => row.set(key, (row.get(key) || 0) + x));
    for (const [key, x] of row) {
      const s = stats.get(key) || { n: 0, min: x, max: x };
      s.n++; s.min = Math.min(s.min, x); s.max = Math.max(s.max, x);
      stats.set(key, s);
    }
  }
  // what never changes teaches nothing
  const keys = [...stats].filter(([, s]) => s.min !== s.max || s.n < examples.length).sort((a, b) => b[1].n - a[1].n).slice(0, MOST);
  if (!keys.length) throw new Error('observe and the actions never change, so there is nothing to learn from');
  return { piles: [...piles], keys: keys.map(([k]) => k), scale: keys.map(([, s]) => Math.max(Math.abs(s.min), Math.abs(s.max)) || 1) };
}

// -> (state, actions, who) => one list of numbers per action
function reader(game, plan) {
  if (!plan || !plan.keys) return (state, actions, who) => {
    const see = game.observe(state, who);
    return actions.map((a) => { const x = Float64Array.from(see.concat(game.describe(state, a, who))); if (plan) for (let i = 0; i < x.length; i++) x[i] /= plan.scale[i]; return x; });
  };
  const at = new Map(plan.keys.map((k, i) => [k, i])), piles = new Set(plan.piles);
  const into = (x) => (key, v) => { const i = at.get(key); if (i !== undefined) x[i] += v / plan.scale[i]; };
  return (state, actions, who) => {
    const see = new Float64Array(plan.keys.length);
    walk(game.data, piles, game.observe(state, who), 'see', into(see));
    return actions.map((a) => { const x = see.slice(); walk(game.data, piles, game.describe(state, a, who), 'do', into(x)); return x; });
  };
}
module.exports = { study, reader, walk, plain };
