// Reads the pieces from the game's own file: JSON ("units.json", or "units.json#heroes" for one part of it) or CSV.
// In a CSV the first column is the id, and a heading such as "light.damage" makes a group.
const fs = require('fs');
const path = require('path');

// -> [headings, ...rows]
function table(text) {
  const cells = (line) => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].slice(0, line.endsWith(',') ? undefined : -1).map((m) => m[1].trim().replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"'));
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim()).map(cells);
}
const rows = (text) => { const [head, ...list] = table(text); return list.map((r) => Object.fromEntries(head.map((h, i) => [h.toLowerCase(), r[i]]).filter(([, v]) => v !== undefined && v !== ''))); };
function csv(text) {
  const [head, ...rows] = table(text), out = {};
  for (const row of rows) {
    const piece = (out[row[0]] = {});
    head.forEach((h, i) => {
      if (!i || row[i] === undefined || row[i] === '') return;
      const keys = h.split('.'), last = keys.pop();
      keys.reduce((o, k) => (o[k] = o[k] || {}), piece)[last] = isNaN(row[i]) ? row[i] : +row[i];
    });
  }
  return out;
}
function readData(source, dir) {
  if (typeof source === 'string') {
    const [name, part] = source.split('#'), file = path.resolve(dir, name);
    if (!fs.existsSync(file)) throw new Error(`data: there is no file ${file}`);
    const text = fs.readFileSync(file, 'utf8');
    source = /\.csv$/i.test(name) ? csv(text) : JSON.parse(text);
    if (part) source = part.split('.').reduce((o, k) => o && o[k], source);
    if (!source) throw new Error(`data: ${name} has no "${part}"`);
  }
  return Array.isArray(source) ? Object.fromEntries(source.map((p, i) => [p.id ?? p.name ?? i, p])) : source;
}
// Every path to a number in the pieces, the most common first.
function numberPaths(data) {
  const count = new Map();
  const go = (o, at) => { for (const k in o) { const p = at + k; if (typeof o[k] === 'number') count.set(p, (count.get(p) || 0) + 1); else if (o[k] && typeof o[k] === 'object') go(o[k], p + '.'); } };
  for (const id in data) go(data[id], '');
  return [...count].sort((a, b) => b[1] - a[1]).map(([p]) => p);
}
module.exports = { readData, numberPaths, rows };
