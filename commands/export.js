// Everything found so far in forms other programs read: CSV for spreadsheets, one JSON file, and a report for the browser.
const fs = require('fs');
const path = require('path');
const { report } = require('../core/report');
const { covered } = require('../core/coverage');
const { findings } = require('../core/findings');

const cell = (v) => { const s = v === undefined || v === null ? '' : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
function csv(rows) {
  const heads = [...new Set(rows.flatMap(Object.keys))];
  return '\uFEFF' + [heads, ...rows.map((r) => heads.map((h) => r[h]))].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'; // the mark tells Excel that it is UTF-8
}

module.exports = ({ open, options, json, stop }) => ({
  export(folder) {
    const { game, file } = open(), out = path.resolve(folder || file('export')), has = (n) => fs.existsSync(file('results', n + '.json')), read = (n) => (has(n) ? json(file('results', n + '.json')) : undefined);
    const baseline = read('baseline'), skill = read('skill'), detail = read('detail'), rules = read('rules'), real = read('real'), targets = read('targets');
    if (!baseline) stop(`There is nothing to export for ${game.name} yet. Run "measure" or "auto" first.`);
    const by = (list) => Object.fromEntries((list || []).map((r) => [r.id, r])), s = by(skill && skill.pieces), r = by(real && real.pieces), name = (id) => (Object.hasOwn(game.data, id) ? game.info(id).name : id);
    const patches = fs.existsSync(file('patches')) ? fs.readdirSync(file('patches')).filter((f) => f.endsWith('.json')).flatMap((f) => json(file('patches', f)).map((e) => ({ patch: f.replace('.json', ''), id: e.id, name: name(e.id), number: e.path, from: e.from, to: e.to, reason: e.reason }))) : [];
    const pieces = baseline.pieces.map(({ ci95, ...p }) => ({ ...p, low95: ci95 && ci95[0], high95: ci95 && ci95[1],
      ...(s[p.id] && Object.fromEntries(skill.summary.levels.map((l, i) => [`winRateSkill${l}`, s[p.id].winRates[i]]).concat([['skillEffect', s[p.id].kind]]))),
      ...(r[p.id] && { realGames: r[p.id].games, realPickRate: r[p.id].pickRate, realWinRate: r[p.id].winRate, simulatedAndReal: r[p.id].together }) }));
    const named = (rows) => rows.map(({ z, sure, ...x }) => ({ ...(x.id !== undefined && { name: name(x.id) }), ...(x.a !== undefined && { nameA: name(x.a), nameB: name(x.b) }), ...x, standsOut: sure }));
    const sheets = { pieces, patches,
      ...(detail && { conditions: detail.conditions, 'pieces-by-condition': named(detail.pieces), partners: named(detail.pairs), matchups: named(detail.matchups), actions: detail.moves.map((m) => ({ ...(m.id && { name: name(m.id) }), ...m })) }),
      ...(rules && { rules: rules.map(({ mostChanged: m, ...x }) => ({ ...x, mostChanged: m && name(m.id), byHowMuch: m && m.change })) }),
      ...(real && { real: real.pieces.map(({ ci95, noise, ...x }) => ({ ...x, low95: ci95[0], high95: ci95[1] })) }) };
    const coverage = covered(game, file), found = findings({ baseline, skill, detail, rules, real, targets, name });
    const flat = Object.fromEntries(Object.entries(sheets).filter(([, rows]) => rows.length)), wanted = Object.keys(flat).map((n) => n + '.csv').concat('findings.json', 'report.html');
    // Only replaces its own files. A folder with anything else in it is left alone.
    if (folder && fs.existsSync(out)) { const others = fs.readdirSync(out).filter((f) => !f.startsWith('.') && !wanted.includes(f)); if (others.length && !fs.existsSync(path.join(out, 'findings.json'))) stop(`${out} already holds other files (${others.slice(0, 3).join(', ')}). Name a new or empty folder.`); }
    fs.mkdirSync(out, { recursive: true });
    if (!folder) fs.writeFileSync(path.join(out, '.gitignore'), '*\n'); // can be made again at any time
    for (const [n, rows] of Object.entries(flat)) fs.writeFileSync(path.join(out, n + '.csv'), csv(rows));
    const all = { game: game.title || game.name, made: new Date().toISOString(), findings: found, coverage, summaries: { baseline: baseline.summary, skill: skill && skill.summary, detail: detail && detail.summary, real: real && real.summary }, ...flat };
    fs.writeFileSync(path.join(out, 'findings.json'), JSON.stringify(all, null, 1) + '\n');
    fs.writeFileSync(path.join(out, 'report.html'), report({ title: all.game, found, coverage, baseline, skill, detail, rules, real, patches, pieces, name }));
    console.log(`Exported to ${out}: ${wanted.join(', ')}`);
  },
});
