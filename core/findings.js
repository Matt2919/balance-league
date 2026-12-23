// The results in plain sentences, most important first. Each says only what the numbers hold up.
const { pct, spread } = require('./stats');

function findings({ baseline, skill, detail, rules, real, targets, name }) {
  const out = [], say = (about, text) => out.push({ about, text }), rows = [...baseline.pieces].sort((a, b) => b.winRate - a.winRate), sp = spread(rows);
  const list = (items, n = 5) => items.slice(0, n).join(items.some((i) => i.includes(',')) ? '; ' : ', ') + (items.length > n ? ` and ${items.length - n} more` : '');
  const high = rows.filter((r) => r.ci95[0] > 0.55), low = rows.filter((r) => r.ci95[1] < 0.45).reverse();
  say('Balance', `Win rates lie ${pct(sp.corrected)} from 50% on average (noise removed), over ${baseline.summary.matches.toLocaleString('en')} matches.`);
  if (high.length) say('Too strong', `Certainly above 55%: ${list(high.map((r) => `${r.name} ${pct(r.winRate)}`))}.`);
  if (low.length) say('Too weak', `Certainly below 45%: ${list(low.map((r) => `${r.name} ${pct(r.winRate)}`))}.`);
  if (targets) {
    const s = targets.summary, miss = targets.rows.filter((r) => r.status === 'fail').sort((a, b) => !!a.id - !!b.id || Math.abs(b.value - 0.5) - Math.abs(a.value - 0.5)), show = (r, x) => (r.target === 'length' ? x.toFixed(1) : pct(x));
    say('Your targets', `${s.pass} met, ${s.fail} missed, ${s.unsure} unsure${s.patch ? `, with the patch ${s.patch}` : ''}.${miss.length ? ` Missed: ${list(miss.map((r) => `${r.name}${r.skill ? ` at skill ${r.skill}` : ''} (${show(r, r.value)} instead of ${show(r, r.range[0])} to ${show(r, r.range[1])})`))}.` : ''}`);
  }
  if (skill) {
    const last = skill.summary.levels.length - 1, line = (p) => `${p.name} (${pct(p.winRates[0])} to ${pct(p.winRates[last])})`, up = skill.pieces.filter((p) => p.change > 0 && p.kind !== 'the same at every level'), down = skill.pieces.filter((p) => p.change < 0 && p.kind !== 'the same at every level').reverse();
    if (up.length) say('Better when played well', `${list(up.map(line))}. A win rate over all players hides this.`);
    if (down.length) say('Better for beginners', `${list(down.map(line))}.`);
    if (!up.length && !down.length) say('Skill', 'No piece clearly gains or loses with skill at this number of matches.');
    const weak = skill.summary.ladder.filter((l) => !l.real);
    if (weak.length) say('Skill, with care', `Levels ${weak.map((l) => `${l.worse} and ${l.better}`).join(', ')} play about equally well, so the differences between them say little.`);
  }
  if (detail) {
    const c = detail.conditions, start = c.find((x) => x.value === 'moves first');
    if (start) { const off = Math.abs(start.winRate - 0.5) > 3 * Math.sqrt(0.25 / start.sides); say('Who starts', off ? `Moving first wins ${pct(start.winRate)}.` : `Moving first makes no clear difference (${pct(start.winRate)}).`); }
    const some = (rows2, about, text) => { const sure = rows2.filter((r) => r.sure); if (sure.length) say(about, `${list(sure.map(text), 4)}.`); };
    some(detail.pieces, 'Depends on the match', (r) => `${name(r.id)}, ${r.condition} ${r.value}: ${pct(r.winRate)} instead of ${pct(r.expected)}`);
    some(detail.pairs, 'Partners', (r) => `${name(r.a)} with ${name(r.b)}: ${pct(r.winRate)} instead of ${pct(r.expected)}`);
    some(detail.matchups, 'Counters', (r) => { const w = r.change >= 0; return `${name(w ? r.a : r.b)} beats ${name(w ? r.b : r.a)} ${pct(w ? r.winRate : 1 - r.winRate)}, expected ${pct(w ? r.expected : 1 - r.expected)}`; });
    const never = detail.moves.filter((m) => m.possible > 200 && m.share < 0.01);
    if (never.length) say('Hardly ever chosen', `${list(never.map((m) => `${m.id ? name(m.id) + ' ' : ''}${m.action}`), 8)}.`);
  }
  if (rules && rules.length > 1) {
    const base = rules[0], best = rules.slice(1).sort((a, b) => a.spread - b.spread)[0];
    if (base.spread - best.spread > 0.005) say('Rules of the game', `${best.rule} ${best.from} to ${+best.to.toFixed(2)} brings the pieces closest together: ${pct(base.spread)} to ${pct(best.spread)}, draws ${pct(base.draws)} to ${pct(best.draws)}. The player was not taught again for it.`);
  }
  if (real) {
    const off = real.pieces.filter((r) => r.differs);
    say('Real matches', `${real.summary.matches} matches seen${real.summary.agree !== null ? `, agreeing ${real.summary.agree} with the simulation` : ''}.${off.length ? ` They disagree about ${list(off.map((r) => `${r.name} (real ${pct(r.winRate)}, simulated ${pct(r.simulated)})`))}.` : ''}${real.summary.matches < 200 ? ' That is few, so treat them as a hint.' : ''}`);
  }
  return out;
}
module.exports = { findings };
