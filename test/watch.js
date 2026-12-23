// Films matches of the fighting game, lets the league watch the film, and compares what it saw with what happened.
// Needs macOS and ffmpeg.  node test/watch.js [matches]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { load, play } = require('../core/game');
const Learn = require('../core/learn');
const Video = require('../core/video');

const FPS = 5, count = +(process.argv[2] || 6), dir = path.join(__dirname, '..', 'games', 'fighters'), game = load(dir), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'league-film-'));
const player = Learn.player(game, Learn.readBrain(path.join(dir, 'brain.json'))), film = [], truth = [];
const add = (seconds, texts, boxes = []) => { for (let i = 0; i < seconds * FPS; i++) film.push({ texts, boxes }); };

// a character screen with one number that differs from the data
const [odd] = Object.keys(game.data), shown = game.data[odd].hp + 7;
add(3, [[game.info(odd).name.toUpperCase(), 520, 80, 60], [`HP ${shown}`, 540, 260, 44]]);
for (let n = 0; n < count; n++) {
  const rng = game.rng(300 + n), loadouts = [game.draft(rng), game.draft(rng)], names = loadouts.map((l) => game.info(game.ids(l)[0]).name.toUpperCase()), full = loadouts.map((l) => game.data[game.ids(l)[0]].hp), from = film.length / FPS;
  const scene = (hp, gap, tick) => [[[names[0], 60, 30, 40], [names[1], 1000, 30, 40], [String(99 - tick), 615, 30, 44]],
    [...[0, 1].map((s) => [s ? 740 : 60, 90, 480 * Math.max(0, hp[s] / full[s]), 26, 0.9, 0.75, 0.2]), [600 - gap * 40, 380, 60, 200, 0.3, 0.6, 0.95], [640 + gap * 40, 380, 60, 200, 0.95, 0.45, 0.3]]];
  const [t0, b0] = scene(full, 3, 0);
  add(2, [...t0, ['FIGHT!', 540, 240, 70]], b0);
  let last = -1;
  const r = play(game, { loadouts, seed: 300 + n, players: [player, player], watch: (s) => { if (s.tick !== last) { last = s.tick; add(1 / FPS, ...scene(s.f.map((f) => f.hp), s.gap, s.tick)); } } });
  const [t1, b1] = scene([1, 1], 2, 60);
  add(3, [...t1, [r.winner == null ? 'DRAW' : `${names[r.winner]} WINS`, 480, 240, 70]], b1);
  truth.push({ loadouts: loadouts.map((l) => game.ids(l)), winner: r.winner ?? null });
}
const tool = path.join(temp, 'draw'), video = path.join(temp, 'film.mp4');
execFileSync('swiftc', [path.join(__dirname, 'draw.swift'), '-o', tool]);
fs.mkdirSync(path.join(temp, 'in'));
fs.mkdirSync(path.join(temp, 'out'));
const drawn = spawnSync(tool, [path.join(temp, 'in')], { input: film.map((f) => JSON.stringify(f)).join('\n') + '\n', encoding: 'utf8' });
if (drawn.status) throw new Error(drawn.stderr);
execFileSync('ffmpeg', ['-v', 'error', '-framerate', String(FPS), '-i', path.join(temp, 'in', '%05d.jpg'), '-pix_fmt', 'yuv420p', video]);
if (process.argv[3]) fs.copyFileSync(video, process.argv[3]);

const list = Video.frames(video, 1, path.join(temp, 'out'));
if (!Video.text(list)) throw new Error('nothing here can read text');
const seen = Video.matches(game, list), facts = Video.facts(game, list);
let wrong = 0;
truth.forEach((t, i) => {
  const s = seen[i], ok = s && s.sure && JSON.stringify([s.loadouts, s.winner]) === JSON.stringify([t.loadouts, t.winner]);
  if (!ok) { wrong += 1; console.log(`match ${i + 1}: happened ${JSON.stringify(t)}, seen ${JSON.stringify(s)}`); }
});
const fact = facts.some((f) => f.id === odd && f.path === 'hp' && f.video === shown);
console.log(`${Math.round(film.length / FPS)} seconds of film. ${count - wrong} of ${count} matches read right, ${seen.length} seen. The changed number was ${fact ? 'found' : 'NOT found'}.`);
fs.rmSync(temp, { recursive: true, force: true });
process.exit(wrong || !fact || seen.length !== count ? 1 : 0);
