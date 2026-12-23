// Hidden hero names for the agents: a new code for every hero in every patch, the same each time it runs.
const { mulberry } = require('../../core/game');
module.exports = (patch, heroIds) => {
  const r = mulberry([...patch].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7)), l = [...heroIds].sort((a, b) => a - b);
  for (let i = l.length - 1; i > 0; i -= 1) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return new Map(l.map((id, i) => [id, 'H' + String(i + 1).padStart(3, '0')]));
};
