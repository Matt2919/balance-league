// Commands for matches people really played.
const fs = require('fs');
const os = require('os');
const path = require('path');
const Video = require('../core/video');
const Real = require('../core/real');
const { analyse } = require('../core/analyse');
const { pct, round } = require('../core/stats');

const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

module.exports = ({ open, json, stop, alike }) => ({
  watch(...videos) {
    const { game, file, save } = open(), own = fs.existsSync(file('video.json')) ? json(file('video.json')) : {}, every = own.every || 1;
    if (!videos.length) stop('Name one or more video files.');
    for (const v of videos) if (!fs.existsSync(v)) stop(`No video ${v}. It must be a file on this computer.`);
    for (const v of videos) {
      const name = path.basename(v, path.extname(v)).replace(/[^\w.-]+/g, '-'), out = file('work', 'video', name), seconds = Video.length(v), old = file('observations', name + '.json');
      // what a person or an agent has written down is never replaced
      if (fs.existsSync(old) && json(old).by !== 'text on screen') stop(`observations/${name}.json was written by ${json(old).by || 'somebody'}. Move it away first.`);
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'league-video-'));
      try {
        const list = Video.frames(v, every, temp);
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(file('work', 'video', '.gitignore'), '*\n'); // pictures of a game don't belong in git
        const sheets = Video.sheets(list, out), can = Video.text(list, own.reader);
        save(`work/video/${name}/sheets.json`, { video: path.basename(v), seconds: round(seconds, 1), sheets });
        const found = can ? Video.matches(game, list, own) : [], facts = can ? Video.facts(game, list, own) : [];
        if (can) save(`work/video/${name}/text.json`, list.map((f) => ({ t: f.t, lines: f.lines.map((l) => ({ text: l.text, x: round(l.x, 3), y: round(l.y, 3) })) })));
        save(`observations/${name}.json`, { source: path.basename(v), by: 'text on screen', seconds: round(seconds, 1), matches: found, facts });
        console.log(`${path.basename(v)}: ${clock(seconds)} long, ${list.length} pictures${can ? '' : '. Nothing on this computer can read their text, so an agent must look at them'}`);
        for (const m of found) console.log(`  ${clock(m.from)} to ${clock(m.to)}  ${m.loadouts.map((l) => l.join(' ') || '?').join('  against  ')}  ${m.winner === undefined ? 'no result seen' : m.winner === null ? 'draw or unclear' : (m.winner ? 'right' : 'left') + ' won'}${m.sure ? '' : `  NOT COUNTED: ${m.why}`}`);
        for (const f of facts.filter((x) => x.video !== x.data)) console.log(`  ${f.id} ${f.path} is ${f.video} in the video at ${clock(f.at)}, but ${f.data} in the data`);
        const missing = !found.length || found.some((m) => !m.sure);
        if (missing) console.log(`  For what the text did not tell, an agent can look at ${sheets.length} overview pictures in ${out} (about ${(sheets.length * 2.5).toFixed(0)},000 tokens). See WATCHING.md.`);
      } finally { fs.rmSync(temp, { recursive: true, force: true }); } // only the pictures made above
    }
  },

  real() {
    const { game, file, save } = open(), { matches, unsure, sources } = Real.load(game, file);
    if (!matches.length) stop(`No usable match in observations/${unsure ? ` (${unsure} are marked as not sure)` : ''}. Use watch on a video, or put a match log there: see WATCHING.md.`);
    const has = (n) => fs.existsSync(file('results', n + '.json')), sim = has('baseline') ? json(file('results/baseline.json')).pieces : [];
    const { gap, rows } = Real.compare(game, matches, sim), d = analyse(matches), level = has('skill') ? Real.level(matches, json(file('results/skill.json'))) : undefined;
    const both = rows.filter((r) => r.simulated !== undefined && r.games >= 10), agree = both.length > 2 ? round(alike(both, both.map((r) => ({ id: r.id, winRate: r.simulated }))), 2) : null;
    save('results/real.json', { summary: { game: game.name, matches: matches.length, unsure, sources, agree, gap, level }, pieces: rows, conditions: d.conditions, pieceConditions: d.pieces, pairs: d.pairs, matchups: d.matchups });
    console.log(`${matches.length} real matches from ${sources.length} files${unsure ? `, ${unsure} more left out as not sure` : ''}.`);
    for (const r of rows.slice(0, 12)) console.log(`${r.name}: picked in ${pct(r.pickRate)}, wins ${pct(r.winRate)} (${pct(r.ci95[0])} to ${pct(r.ci95[1])})${r.simulated === undefined ? '' : `, simulated ${pct(r.simulated)}, together ${pct(r.together)}${r.differs ? '  DIFFERS' : ''}`}`);
    if (agree !== null) console.log(`Real and simulated win rates agree ${agree} (1 is perfect).`);
    if (level) console.log(level.like.length === level.levels.length ? 'Too few matches to say which skill level these players are like.' : `These matches look most like skill ${level.like.join(' or ')}.`);
    if (matches.length < 200) console.log('With so few matches the intervals are wide. Treat this as a hint.');
  },
});
