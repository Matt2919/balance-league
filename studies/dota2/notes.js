// Turn a hero's official patch notes into buff and nerf lines.
const WORSE_WHEN_UP = /cooldown|mana ?cost|manacost|cast point|cast time|channel time|delay|backswing|base attack time|attack time|damage taken|incoming damage|self.?damage|health cost|health loss|restore time|recharge|charge time|wind.?up|activation time|fade time|penalty|mana per second|mana drain per|transformation time|respawn time|gold bounty|damage reduction (?:for|to) (?:illusions|creeps)|hits to (?:kill|destroy) (?:enemy)?$|experience required|spawn interval|tick interval|interval/i;
const UP = /\b(increased|improved|increases|raised)\b/i, DOWN = /\b(decreased|reduced|lowered|decreases)\b/i;
const mean = (s) => { const n = (s.match(/-?\d+(?:\.\d+)?/g) || []).map((x) => Math.abs(Number(x))); return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null; };

// 1 = buff, -1 = nerf, 0 = not clear
function line(text) {
  const t = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(), subject = t.split(/\b(?:increased|decreased|reduced|improved|rescaled|changed|lowered|from)\b/i)[0];
  const sign = WORSE_WHEN_UP.test(subject) && !/enem(?:y|ies)|cooldown (?:reduction|advance)|mana ?cost reduction/i.test(subject) ? -1 : 1, range = t.match(/from (.+?) to (.+?)(?:$|\.\s|\()/i);
  if (/talent.*(?:changed from|replaced)/i.test(t)) return 0;
  if (UP.test(t)) return sign;
  if (DOWN.test(t)) return -sign;
  if (range) { const a = mean(range[1]), b = mean(range[2]); return a === null || b === null || a === b ? 0 : b > a ? sign : -sign; }
  if (/no longer (?:pierces|dispels|stuns|affects|applies|provides|grants|deals|slows|works|gives|reveals|ignores|heals|disables)/i.test(t)) return -1;
  if (/\bnow also\b|\bcan now\b|no longer (?:interrupt|require|consume|break|cancel|cost|get|is dispel)/i.test(t)) return 1;
  return 0;
}
function hero(h) {
  const notes = [...(h.hero_notes || []), ...(h.talent_notes || []), ...(h.abilities || []).flatMap((a) => a.ability_notes || []), ...(h.subsections || []).flatMap((s) => [...(s.general_notes || []), ...(s.notes || []), ...(s.abilities || []).flatMap((a) => a.ability_notes || [])])];
  const signs = notes.map((n) => line(n.note || '')), buffs = signs.filter((s) => s > 0).length, nerfs = signs.filter((s) => s < 0).length;
  return { buffs, nerfs, unclear: signs.length - buffs - nerfs, change: buffs > nerfs ? 'buff' : nerfs > buffs ? 'nerf' : 'mixed' };
}
module.exports = { line, hero };
