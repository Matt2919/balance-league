// Turns a gameplay video into pictures, the text on them, and from that text into matches: who fought, who won, when.
// Everything runs on this computer. ffmpeg cuts the video; macOS reads the text (or any program named in video.json).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { numberPaths } = require('./data');

const run = (cmd, args, more) => {
  const r = spawnSync(cmd, args, { maxBuffer: 1 << 30, encoding: 'utf8', ...more });
  if (r.error) throw new Error(r.error.code === 'ENOENT' ? `${cmd} is not installed` : r.error.code === 'ETIMEDOUT' ? `${cmd} did not answer` : r.error.message);
  if (r.status) throw new Error(`${cmd}: ${r.stderr.trim().split('\n').slice(-3).join('\n')}`);
  return r.stdout;
};
const length = (video) => +run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]);

// One picture every `every` seconds. -> [{ t, file }]
function frames(video, every, into) {
  run('ffmpeg', ['-v', 'error', '-nostdin', '-i', video, '-vf', `fps=1/${every}:round=up:start_time=0,scale='min(1280,iw)':-2`, '-q:v', '3', path.join(into, '%06d.jpg')]);
  return fs.readdirSync(into).filter((f) => f.endsWith('.jpg')).sort().map((f, i) => ({ t: +(i * every).toFixed(2), file: path.join(into, f) }));
}
// Overviews of 4 by 4 pictures for an agent or a person to look at.
function sheets(list, into, most = 24) {
  const step = Math.max(1, Math.ceil(list.length / (16 * most))), pick = list.filter((_, i) => i % step === 0), out = [];
  for (let i = 0; i < pick.length; i += 16) {
    const part = pick.slice(i, i + 16), name = `sheet-${String(out.length + 1).padStart(2, '0')}.jpg`, all = part.map((p) => `file 'file:${p.file.replace(/'/g, "'\\''")}'\nduration 1`).join('\n');
    run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-protocol_whitelist', 'file,pipe', '-i', 'pipe:0', '-vf', 'scale=480:-2,tile=4x4', '-frames:v', '1', path.join(into, name)], { input: all });
    out.push({ file: name, seconds: part.map((p) => p.t) });
  }
  return out;
}

function reader(own, sample) {
  if (own) return { cmd: own[0], args: own.slice(1) };
  if (os.platform() !== 'darwin') return null;
  const source = path.join(__dirname, 'ocr.swift'), tool = path.join(__dirname, '..', '.cache', 'ocr');
  if (!fs.existsSync(tool) || fs.statSync(tool).mtimeMs < fs.statSync(source).mtimeMs) {
    fs.mkdirSync(path.dirname(tool), { recursive: true });
    try { run('swiftc', ['-O', source, '-o', tool]); } catch (e) { console.log(`The text reader can't be built: ${e.message}`); return null; } // without Apple's developer tools
  }
  // macOS prepares the better reader when it is first used, which can take very long. Don't wait for it.
  const ready = !spawnSync(tool, [], { input: sample + '\n', timeout: 20000 }).error;
  if (!ready) console.log('macOS is still preparing its better text reader. The fast one is used now, which misses fancy letters; try again later.');
  return { cmd: tool, args: ready ? [] : ['fast'] };
}
// Adds the text to every picture. false: nothing here can read text.
function text(list, own) {
  const tool = list.length && reader(own, list[0].file);
  if (!tool) return false;
  const seen = new Map(run(tool.cmd, tool.args, { timeout: 60000 + list.length * 3000, input: list.map((f) => f.file).join('\n') + '\n' }).split('\n').filter(Boolean).map((l) => { const r = JSON.parse(l); return [r.file, r.lines]; }));
  for (const f of list) f.lines = seen.get(f.file) || [];
  return true;
}

// ---- from text to matches
const clean = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function near(a, b) { // the same but for one letter
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = a.length, k = b.length;
  while (i < j && i < k && a[i] === b[i]) i++;
  while (j > i && k > i && a[j - 1] === b[k - 1]) { j--; k--; }
  return j - i <= 1 && k - i <= 1;
}
// -> (text) => ids named in it. A misread letter is forgiven when only one name comes close.
function finder(game, more = {}) {
  const names = [];
  for (const id of Object.keys(game.data)) for (const n of new Set([id, game.info(id).name].concat(more[id] || []).map(clean))) if (n) names.push([n, id]);
  names.sort((a, b) => b[0].length - a[0].length);
  return (line) => {
    let rest = ` ${clean(line)} `;
    const out = new Set();
    for (const [n, id] of names) if (rest.includes(` ${n} `)) { out.add(id); rest = rest.replace(` ${n} `, '  '); }
    if (!out.size) for (const word of rest.trim().split(/\s+/).concat(rest.trim())) {
      if (word.length < 5) continue;
      const close = new Set(names.filter(([n]) => n.length >= 5 && near(n, word)).map(([, id]) => id));
      if (close.size === 1) out.add([...close][0]);
    }
    return [...out];
  };
}
const inside = (l, [x, y, w, h]) => { const cx = l.x + l.w / 2, cy = l.y + l.h / 2; return cx >= x && cx <= x + w && cy >= y && cy <= y + h; };
const regex = (s) => s && new RegExp(s, 'i');

// How to read the screen. video.json in the adapter folder changes any of it.
const USUAL = {
  every: 1,
  left: [0, 0, 0.5, 1], right: [0.5, 0, 0.5, 1], // where the names of each side stand: x, y, width, height from 0 to 1
  win: { left: '\\b(victory|you win|player 1 wins|p1 wins)\\b', right: '\\b(defeat|you lose|player 2 wins|p2 wins)\\b', draw: '\\b(draw|double k\\.?o)\\b' },
  named: '\\bwins?\\b|\\bwinner\\b', // a line like this with a name in it says who won
};

// A match ends when the screen says who won; the names seen before that are the two teams.
function matches(game, list, own = {}) {
  const S = { ...USUAL, ...own, win: { ...USUAL.win, ...own.win } }, find = finder(game, S.names), size = S.size || game.size || 1, out = [];
  const win = Object.fromEntries(Object.entries(S.win).map(([k, v]) => [k, regex(v)])), named = regex(S.named), start = regex(S.start), read = Object.entries(S.read || {}).map(([k, v]) => [k, regex(v)]);
  const fresh = (t) => ({ from: t, seen: [new Map(), new Map()], frames: 0, read: {} });
  let now = fresh(0), over = null;
  const verdict = (frame) => {
    const votes = new Set();
    for (const l of frame.lines) {
      for (const [k, side] of [['left', 0], ['right', 1], ['draw', null]]) if (win[k] && win[k].test(l.text)) votes.add(side);
      if (named && named.test(l.text)) for (const id of find(l.text)) { const by = [0, 1].filter((s) => now.seen[s].has(id)); if (by.length === 1) votes.add(by[0]); }
    }
    return votes;
  };
  const finish = (t) => {
    const why = [], teams = now.seen.map((m, side) => {
      const ranked = [...m].sort((a, b) => b[1] - a[1]), team = ranked.slice(0, size).map(([id]) => id);
      if (S.sides !== 1 || !side) {
        if (team.length < size) why.push(`${team.length} of ${size} names read on the ${side ? 'right' : 'left'}`);
        else if (ranked[size] && ranked[size][1] > ranked[size - 1][1] / 2) why.push(`also saw ${ranked[size][0]} on the ${side ? 'right' : 'left'}`);
      }
      return team;
    });
    if (S.sides === 1) teams[1] = [];
    if (over.size > 1) why.push('the screen named more than one winner');
    out.push({ from: now.from, to: t, loadouts: teams, winner: over.size > 1 ? null : [...over][0], length: +(t - now.from).toFixed(1), ...now.read, sure: !why.length, ...(why.length && { why: why.join('; ') }) });
  };
  for (const f of list) {
    const votes = verdict(f);
    if (over && !votes.size) { finish(over.at); now = fresh(f.t); over = null; }
    if (!over && start && f.lines.some((l) => start.test(l.text))) { const kept = now.seen; now = fresh(f.t); if (!S.fresh) now.seen = kept; } // names may be shown before the start
    if (!votes.size || !now.frames) f.lines.forEach((l) => [S.left, S.right].forEach((area, side) => { if (inside(l, area)) for (const id of find(l.text)) now.seen[side].set(id, (now.seen[side].get(id) || 0) + 1); }));
    for (const [k, r] of read) for (const l of f.lines) { const m = r.exec(l.text); if (m) now.read[k] = clean(m[1] ?? m[0]); }
    if (votes.size) { if (!over) { over = new Set(); over.at = f.t; } votes.forEach((v) => over.add(v)); }
    now.frames += 1;
  }
  if (over) finish(over.at);
  else if (now.seen.some((m) => m.size) && now.frames > 2) out.push({ from: now.from, to: list.at(-1).t, loadouts: now.seen.map((m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, size).map(([id]) => id)), sure: false, why: 'the video ends before the match does' });
  if (S.skills) for (const m of out) if (m.skill !== undefined) m.skill = S.skills[m.skill] ?? S.skills[Object.keys(S.skills).find((k) => clean(k) === m.skill)] ?? m.skill;
  return out;
}

// A name and its number are often two pieces of text next to each other.
function rowsOf(lines) {
  const out = [];
  for (const l of [...lines].sort((a, b) => a.x - b.x)) {
    const row = out.find((r) => Math.abs(r.y - (l.y + l.h / 2)) < l.h / 2);
    if (row) row.text += ' ' + l.text; else out.push({ y: l.y + l.h / 2, text: l.text });
  }
  return out.map((r) => r.text);
}
// Numbers on a screen that shows one piece only, such as a character screen: "HP 1,200".
function facts(game, list, own = {}) {
  const find = finder(game, own.names), last = (p) => clean(p.split('.').pop()), paths = numberPaths(game.data).filter((p) => last(p).length > 1), seen = new Map();
  for (const f of list) {
    const ids = new Set(f.lines.flatMap((l) => find(l.text)));
    if (ids.size !== 1) continue;
    const [id] = ids;
    for (const p of paths) {
      if (paths.filter((q) => last(q) === last(p)).length > 1 && !own.numbers?.[p]) continue; // two numbers with the same name
      const label = own.numbers?.[p] || `(?<![a-z])${last(p).replace(/ /g, '\\s*')}(?![a-z])\\s*[:=]?\\s*`, now = p.split('.').reduce((o, k) => o && o[k], game.data[id]);
      if (typeof now !== 'number') continue;
      for (const l of rowsOf(f.lines)) {
        const m = new RegExp(label + '([\\d][\\d.,]*)(?![\\d.,]*\\s*/)', 'i').exec(l), v = m && +m.at(-1).replace(/,/g, '');
        if (!m || !Number.isFinite(v)) continue;
        const key = `${id}\n${p}\n${v}`, s = seen.get(key) || { id, path: p, video: v, data: now, at: f.t, times: 0 };
        s.times += 1;
        seen.set(key, s);
      }
    }
  }
  return [...seen.values()].filter((s) => s.times > 1);
}
module.exports = { frames, sheets, text, matches, facts, length, finder };
