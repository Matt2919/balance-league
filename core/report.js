// The findings as one page that needs no other file. Every chart also exists as a table.
const { pct } = require('./stats');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const show = (v) => (v === null || v === undefined ? '' : v);
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

const CSS = `
:root{color-scheme:light;--page:#f9f9f9;--surface:#fff;--ink:#191919;--soft:#666;--grid:#e7e7e7;--axis:#c2c2c2;--one:#257de0;--two:#f47230;--mid:#efefef;--red:#dc3c3d;--ring:rgba(11,11,11,.1)}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--page:#0b0b0b;--surface:#191919;--ink:#efefef;--soft:#9c9c9c;--grid:#303030;--axis:#474747;--one:#338ced;--two:#e76624;--mid:#383838;--ring:rgba(255,255,255,.1)}}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1000px;margin:0 auto;padding:32px 16px 64px}h1{font-size:26px;margin:0 0 4px}h2{font-size:18px;margin:0 0 4px}
p{margin:0 0 12px}.soft{color:var(--soft)}section{background:var(--surface);border:1px solid var(--ring);border-radius:12px;padding:20px;margin-top:20px}
dl{display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:8px 20px;margin:0}dt{font-weight:600}dd{margin:0}
.wide{overflow-x:auto}svg{display:block;max-width:100%;height:auto}svg text{fill:var(--soft);font-size:12px}svg text.ink{fill:var(--ink)}
.grid{stroke:var(--grid)}.half{stroke:var(--soft);stroke-width:1.5;stroke-dasharray:6 4}.many{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px}
.many h3{font-size:14px;margin:0}[data-tip]{outline-offset:2px}[data-tip]:hover .mark,[data-tip]:focus .mark{filter:brightness(.85)}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:left;padding:6px 10px 6px 0;border-bottom:1px solid var(--grid);vertical-align:top}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
th button{all:unset;cursor:pointer;font-weight:600}th button:focus-visible{outline:2px solid var(--one)}details{margin-top:12px}summary{cursor:pointer;color:var(--soft)}
input{font:inherit;padding:6px 10px;border:1px solid var(--axis);border-radius:8px;background:var(--surface);color:var(--ink);margin-bottom:8px;width:260px;max-width:100%}
.key{display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 6px 0 14px}.key:first-child{margin-left:0}
#tip{position:fixed;pointer-events:none;background:var(--ink);color:var(--surface);padding:6px 10px;border-radius:6px;font-size:13px;white-space:pre-line;max-width:280px;display:none;z-index:2}
@media(max-width:600px){dl{grid-template-columns:1fr;gap:0}dd{margin-bottom:10px}}`;

const JS = `
const tip=document.getElementById('tip');
const put=(el,x,y)=>{tip.textContent=el.dataset.tip;tip.style.display='block';tip.style.left=Math.max(8,Math.min(x+12,innerWidth-tip.offsetWidth-8))+'px';tip.style.top=(y+tip.offsetHeight+24>innerHeight?y-tip.offsetHeight-10:y+16)+'px'};
addEventListener('mousemove',e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(el)put(el,e.clientX,e.clientY);else tip.style.display='none'});
addEventListener('focusin',e=>{const el=e.target.closest('[data-tip]');if(el){const b=el.getBoundingClientRect();put(el,b.left+b.width/2,b.bottom)}else tip.style.display='none'});
document.querySelectorAll('table.sort').forEach(t=>t.querySelectorAll('th button').forEach((b,i)=>b.onclick=()=>{const up=b.dataset.up=b.dataset.up==='1'?'0':'1',v=r=>r.cells[i].dataset.v??r.cells[i].textContent;
const rows=[...t.tBodies[0].rows].sort((x,y)=>{const a=v(x),c=v(y),n=a!==''&&c!==''&&!isNaN(a)&&!isNaN(c);return a===''?1:c===''?-1:(n?a-c:a.localeCompare(c))*(up==='1'?-1:1)});t.tBodies[0].append(...rows)}));
document.querySelectorAll('input[data-for]').forEach(i=>i.oninput=()=>{for(const r of document.getElementById(i.dataset.for).tBodies[0].rows)r.hidden=!r.textContent.toLowerCase().includes(i.value.toLowerCase())});`;

// cols: [heading, (row) => value, 'pct' | 'n' | undefined]
function table(rows, cols, id) {
  const td = (r) => cols.map(([, f, kind]) => { const v = show(f(r)); return kind ? `<td class="n" data-v="${esc(v)}">${v === '' ? '' : kind === 'pct' ? pct(v) : esc(typeof v === 'number' ? v.toLocaleString('en') : v)}</td>` : `<td>${esc(v)}</td>`; }).join('');
  return `<div class="wide"><table class="sort"${id ? ` id="${id}"` : ''}><thead><tr>${cols.map(([h, , kind]) => `<th${kind ? ' class="n"' : ''}><button>${esc(h)}</button></th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${td(r)}</tr>`).join('')}</tbody></table></div>`;
}
const section = (title, note, body) => `<section><h2>${esc(title)}</h2>${note ? `<p class="soft">${esc(note)}</p>` : ''}${body}</section>`;
const asTable = (body) => `<details><summary>As a table</summary>${body}</details>`;
const range = (values) => { const lo = Math.min(...values, 0.4), hi = Math.max(...values, 0.6); return [Math.max(0, Math.floor(lo * 10) / 10), Math.min(1, Math.ceil(hi * 10) / 10)]; };

// One row per piece with dots on a shared scale of win rates. dots: [{ at, color, low?, high? }]
function dots(rows) {
  const W = 940, L = 190, R = 60, H = 24, top = 24, all = rows.flatMap((r) => r.dots.flatMap((d) => [d.low ?? d.at, d.high ?? d.at])), [lo, hi] = range(all), x = (v) => L + ((v - lo) / (hi - lo)) * (W - L - R), bottom = top + rows.length * H;
  const ticks = Array.from({ length: Math.round((hi - lo) * 10) + 1 }, (_, i) => lo + i / 10);
  return `<div class="wide"><svg viewBox="0 0 ${W} ${bottom + 8}" width="${W}" role="img" aria-label="Win rates">${ticks.map((t) => `<line class="${Math.abs(t - 0.5) < 1e-9 ? 'half' : 'grid'}" x1="${x(t)}" x2="${x(t)}" y1="${top - 4}" y2="${bottom}"/><text x="${x(t)}" y="12" text-anchor="middle">${Math.round(t * 100)}%</text>`).join('')}
${rows.map((r, i) => { const y = top + i * H + H / 2, xs = r.dots.map((d) => x(d.at)); return `<g data-tip="${esc(r.tip)}" tabindex="0"><rect x="0" y="${y - H / 2}" width="${W}" height="${H}" fill="transparent"/><text class="ink" x="${L - 12}" y="${y + 4}" text-anchor="end">${esc(cut(r.name, 26))}</text>${r.dots.length > 1 ? `<line x1="${Math.min(...xs)}" x2="${Math.max(...xs)}" y1="${y}" y2="${y}" stroke="var(--axis)" stroke-width="2"/>` : ''}${r.dots.map((d) => `${d.low === undefined ? '' : `<line x1="${x(d.low)}" x2="${x(d.high)}" y1="${y}" y2="${y}" stroke="${d.color}" stroke-width="2" opacity=".45"/>`}<circle class="mark" cx="${x(d.at)}" cy="${y}" r="5" fill="${d.color}" stroke="var(--surface)" stroke-width="2"/>`).join('')}${r.dots.length === 1 ? `<text x="${W - R + 10}" y="${y + 4}">${pct(r.dots[0].at)}</text>` : ''}</g>`; }).join('')}</svg></div>`;
}
// One small chart per piece: win rate from the weakest players to the best.
function lines(pieces, levels) {
  const W = 226, H = 120, L = 40, R = 12, T = 10, B = 20, [lo, hi] = range(pieces.flatMap((p) => p.winRates)), x = (i) => L + (i / (levels.length - 1)) * (W - L - R), y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  return `<div class="many">${pieces.map((p) => `<div><h3>${esc(p.name)}</h3><div class="soft">${pct(p.winRates[0])} to ${pct(p.winRates.at(-1))}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(p.name)} by skill">${[lo, hi].map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v * 100)}%</text>`).join('')}<line class="half" x1="${L}" x2="${W - R}" y1="${y(0.5)}" y2="${y(0.5)}"/><text x="${L}" y="${H - 4}">weak</text><text x="${W - R}" y="${H - 4}" text-anchor="end">strong</text><polyline points="${p.winRates.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="var(--one)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${p.winRates.map((v, i) => `<g data-tip="${esc(`${p.name}, skill ${levels[i]}\n${pct(v)} of ${p.games[i].toLocaleString('en')} games`)}" tabindex="0"><circle cx="${x(i)}" cy="${y(v)}" r="14" fill="transparent"/><circle class="mark" cx="${x(i)}" cy="${y(v)}" r="4" fill="var(--one)" stroke="var(--surface)" stroke-width="2"/></g>`).join('')}</svg></div>`).join('')}</div>`;
}
// Who beats whom. Blue: the piece on the left wins more, red: less.
function heat(ids, rows, name) {
  const C = 36, L = 110, T = 84, at = new Map(rows.flatMap((r) => [[`${r.a}\n${r.b}`, { p: r.winRate, g: r.games }], [`${r.b}\n${r.a}`, { p: 1 - r.winRate, g: r.games }]])), W = L + ids.length * C + 40, H = T + ids.length * C;
  const fill = (p) => `color-mix(in oklab, ${p >= 0.5 ? 'var(--one)' : 'var(--red)'} ${Math.round(Math.min(1, Math.abs(p - 0.5) * 2) * 100)}%, var(--mid))`;
  return `<div class="wide"><svg viewBox="0 0 ${W} ${H}" width="${W}" style="max-width:none" role="img" aria-label="Win rate of each piece against each other">${ids.map((id, i) => `<text class="ink" x="${L - 8}" y="${T + i * C + C / 2 + 4}" text-anchor="end">${esc(cut(name(id), 14))}</text><text class="ink" transform="translate(${L + i * C + C / 2 + 4},${T - 8}) rotate(-45)">${esc(cut(name(id), 12))}</text>`).join('')}${ids.flatMap((a, i) => ids.map((b, j) => { const c = at.get(`${a}\n${b}`); return c ? `<g data-tip="${esc(`${name(a)} against ${name(b)}\nwins ${pct(c.p)} of ${c.g.toLocaleString('en')} games`)}" tabindex="0"><rect class="mark" x="${L + j * C + 1}" y="${T + i * C + 1}" width="${C - 2}" height="${C - 2}" rx="4" style="fill:${fill(c.p)}"/></g>` : ''; })).join('')}</svg></div><p class="soft"><span class="key" style="background:var(--one)"></span>the piece on the left wins<span class="key" style="background:var(--mid)"></span>even<span class="key" style="background:var(--red)"></span>it loses</p>`;
}

function report({ title, found, coverage, baseline, skill, detail, rules, real, patches, pieces, name }) {
  const out = [], sorted = [...baseline.pieces].sort((a, b) => b.winRate - a.winRate), few = sorted.length <= 30, shown = few ? sorted : sorted.slice(0, 15).concat(sorted.slice(-15));
  out.push(section('What stands out', '', `<dl>${found.map((f) => `<dt>${esc(f.about)}</dt><dd>${esc(f.text)}</dd>`).join('')}</dl>`));
  out.push(section(few ? 'Win rate of every piece' : 'The 15 strongest and the 15 weakest', 'Dot: win rate. Line: where the true value lies with 95% certainty.', dots(shown.map((r) => ({ name: r.name, tip: `${r.name}\nwins ${pct(r.winRate)} of ${r.games.toLocaleString('en')} games\n${pct(r.ci95[0])} to ${pct(r.ci95[1])}`, dots: [{ at: r.winRate, low: r.ci95[0], high: r.ci95[1], color: 'var(--one)' }] })))));
  if (skill) {
    const S = skill.summary, moved = skill.pieces.filter((p) => p.kind !== 'the same at every level').sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    out.push(section('How skill changes a piece', `Both sides play at the same level, from ${S.levels[0]} (barely better than chance) to 1 (the best player the league has, which may be weaker than a human expert). ${moved.length ? `${moved.length} of ${skill.pieces.length} pieces clearly change${moved.length > 12 ? '; the 12 largest' : ''}.` : 'No piece clearly changes.'}`,
      lines(moved.slice(0, 12), S.levels) + asTable(table(skill.pieces, [['Piece', (p) => p.name], ...S.levels.map((l, i) => [`Skill ${l}`, (p) => p.winRates[i], 'pct']), ['Change', (p) => p.change, 'pct'], ['Effect', (p) => p.kind]]))));
  }
  if (detail) {
    const ids = [...new Set(detail.matchups.flatMap((r) => [r.a, r.b]))].sort((a, b) => sorted.findIndex((r) => r.id === a) - sorted.findIndex((r) => r.id === b));
    const versus = table(detail.matchups.slice(0, 300), [['Piece', (r) => name(r.a)], ['Against', (r) => name(r.b)], ['Games', (r) => r.games, 'n'], ['Wins', (r) => r.winRate, 'pct'], ['Expected', (r) => r.expected, 'pct'], ['Stands out', (r) => (r.sure ? 'yes' : '')]]);
    if (ids.length) out.push(section('Who beats whom', 'Expected: what the two win rates promise. A large difference is a counter.', ids.length <= 20 ? heat(ids, detail.matchups, name) + asTable(versus) : versus));
    if (detail.pairs.length) out.push(section('Partners', 'Pieces in the same team that do better or worse together than their win rates promise.', table(detail.pairs.slice(0, 100), [['Piece', (r) => name(r.a)], ['With', (r) => name(r.b)], ['Games', (r) => r.games, 'n'], ['Wins', (r) => r.winRate, 'pct'], ['Expected', (r) => r.expected, 'pct'], ['Stands out', (r) => (r.sure ? 'yes' : '')]])));
    out.push(section('Maps, sides and length', `${detail.pieces.filter((r) => r.sure).length} of ${detail.pieces.length} pieces under a condition stand out.`, table(detail.conditions, [['Condition', (r) => r.condition], ['Value', (r) => r.value], ['Teams', (r) => r.sides, 'n'], ['Wins', (r) => r.winRate, 'pct'], ['Draws', (r) => r.draws, 'pct'], ['Average length', (r) => r.averageLength, 'n']])
      + `<details><summary>Pieces that depend on them most</summary>${table(detail.pieces.slice(0, 100), [['Piece', (r) => name(r.id)], ['Condition', (r) => `${r.condition} ${r.value}`], ['Games', (r) => r.games, 'n'], ['Wins', (r) => r.winRate, 'pct'], ['Expected', (r) => r.expected, 'pct'], ['Stands out', (r) => (r.sure ? 'yes' : '')]])}</details>`));
    if (detail.moves.length) out.push(section('Actions', 'How often each was chosen when it was possible.', `<details${detail.moves.length > 20 ? '' : ' open'}><summary>${detail.moves.length} actions</summary><input data-for="moves" placeholder="Find an action" aria-label="Find an action">` + table(detail.moves.slice(0, 500), [...(detail.moves[0].id ? [['Piece', (m) => name(m.id)]] : []), ['Action', (m) => m.action], ['Possible', (m) => m.possible, 'n'], ['Chosen', (m) => m.share, 'pct'], ['Wins when used', (m) => m.winRateWhenUsed, 'pct']], 'moves') + '</details>'));
  }
  if (rules) out.push(section('Rules of the game', 'One number changed at a time. A smaller spread means pieces closer together.', table(rules, [['Rule', (r) => r.rule], ['From', (r) => r.from, 'n'], ['To', (r) => r.to, 'n'], ['Spread', (r) => r.spread, 'pct'], ['Draws', (r) => r.draws, 'pct'], ['Length', (r) => r.averageLength, 'n'], ['Changes most', (r) => (r.mostChanged ? `${name(r.mostChanged.id)} ${r.mostChanged.change > 0 ? '+' : ''}${pct(r.mostChanged.change)}` : '')]])));
  if (real) {
    const both = real.pieces.filter((r) => r.simulated !== undefined);
    out.push(section('Real matches', `${real.summary.matches} matches from ${real.summary.sources.length} files. Together: both, weighed by how certain they are.`, (both.length ? `<p class="soft"><span class="key" style="background:var(--one)"></span>simulated<span class="key" style="background:var(--two)"></span>real</p>` + dots(both.slice(0, 20).map((r) => ({ name: r.name, tip: `${r.name}\nreal ${pct(r.winRate)} of ${r.games} games\nsimulated ${pct(r.simulated)}\ntogether ${pct(r.together)}`, dots: [{ at: r.simulated, color: 'var(--one)' }, { at: r.winRate, color: 'var(--two)' }] }))) : '')
      + asTable(table(real.pieces, [['Piece', (r) => r.name], ['Games', (r) => r.games, 'n'], ['Picked', (r) => r.pickRate, 'pct'], ['Wins', (r) => r.winRate, 'pct'], ['From', (r) => r.ci95[0], 'pct'], ['To', (r) => r.ci95[1], 'pct'], ['Simulated', (r) => r.simulated, 'pct'], ['Together', (r) => r.together, 'pct']]))));
  }
  if (patches.length) out.push(section('Suggested changes', 'From the patch files. None of them is in the game.', table(patches, [['Patch', (p) => p.patch], ['Piece', (p) => p.name], ['Number', (p) => p.number], ['From', (p) => p.from, 'n'], ['To', (p) => p.to, 'n'], ['Why', (p) => p.reason]])));
  out.push(section('Every piece', '', `<input data-for="all" placeholder="Find a piece" aria-label="Find a piece">` + table(pieces, [['Piece', (p) => p.name], ['Group', (p) => p.group], ['Games', (p) => p.games, 'n'], ['Wins', (p) => p.winRate, 'pct'], ['From', (p) => p.low95, 'pct'], ['To', (p) => p.high95, 'pct'], ...(skill ? [['Skill', (p) => p.skillEffect]] : [])], 'all')));
  out.push(section('What this does and does not take into account', '', table(coverage, [['', (c) => ({ yes: 'Yes', no: 'No', 'not yet': 'Not run yet' })[c.state]], ['What', (c) => c.what], ['How', (c) => c.how]])));
  const b = baseline.summary;
  return `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}: balance report</title><style>${CSS}</style></head><body><main><h1>${esc(title)}</h1><p class="soft">Balance report, ${new Date().toLocaleDateString('sv')}. ${b.matches.toLocaleString('en')} simulated matches, ${esc(b.player)} player.</p>${out.join('\n')}</main><div id="tip" role="status"></div><script>${JS}</script></body></html>\n`;
}
module.exports = { report };
