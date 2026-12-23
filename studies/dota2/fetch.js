// Read public data: node studies/dota2/fetch.js days|notes <folder for raw data> [first patch] [last patch]
//   days: picks, bans and wins per hero and day in professional matches (OpenDota)
//   notes: buff and nerf lines per hero from the official patch notes (dota2.com)
const fs = require('fs'), path = require('path');
const { hero } = require('./notes');
const [, , what, dir, first, last] = process.argv, site = 'https://www.dota2.com/datafeed/', wait = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (url) => { for (let i = 0; i < 4; i += 1) { const r = await fetch(url); if (r.ok) return r.json(); await wait(30000 * (i + 1)); } throw new Error('no answer: ' + url.slice(0, 80)); };

(async () => {
  const list = (await get(site + 'patchnoteslist?language=english')).patches.map((p) => ({ name: p.patch_name, time: p.patch_timestamp }));
  if (what === 'days') {
    const heroes = (await get(site + 'herolist?language=english')).result.data.heroes;
    fs.writeFileSync(path.join(dir, 'heroes.csv'), 'id,name\n' + heroes.map((h) => `${h.id},${h.name.replace('npc_dota_hero_', '')}`).join('\n') + '\n');
    fs.writeFileSync(path.join(dir, 'patches.csv'), 'patch,time\n' + list.map((p) => `${p.name},${p.time}`).join('\n') + '\n');
    const out = ['day,hero,picks,bans,wins'], step = 240 * 86400;
    for (let t = 1512000000; t < Date.now() / 1000; t += step) {
      const sql = `select m.start_time/86400 d, pb.hero_id h, sum(case when pb.is_pick then 1 else 0 end) p, sum(case when pb.is_pick then 0 else 1 end) b, sum(case when pb.is_pick and (pb.team=0)=m.radiant_win then 1 else 0 end) w from picks_bans pb join matches m using(match_id) where m.start_time >= ${t} and m.start_time < ${t + step} group by 1,2 order by 1,2`;
      const { rows } = await get('https://api.opendota.com/api/explorer?sql=' + encodeURIComponent(sql));
      rows.forEach((r) => out.push([r.d, r.h, r.p, r.b, r.w].join(',')));
      console.log(new Date(t * 1000).toISOString().slice(0, 10), rows.length, 'rows'); await wait(12000); // the site allows about 6 of these a minute
    }
    fs.writeFileSync(path.join(dir, 'days.csv'), out.join('\n') + '\n');
    return;
  }
  const i = list.findIndex((p) => p.name === first), j = list.findIndex((p) => p.name === last), out = ['patch,hero,buffs,nerfs,unclear,change'];
  for (const p of list.slice(i, j + 1)) {
    const n = await get(`${site}patchnotes?version=${p.name}&language=english`);
    for (const h of n.heroes || []) { const r = hero(h); out.push([p.name, h.hero_id, r.buffs, r.nerfs, r.unclear, r.change].join(',')); }
    if (process.argv.includes('keep')) fs.writeFileSync(path.join(dir, `notes-${p.name}.json`), JSON.stringify(n.heroes || []));
    await wait(400);
  }
  fs.writeFileSync(path.join(dir, `changes-${first}-${last}.csv`), out.join('\n') + '\n'); console.log(out.length - 1, 'hero changes');
})();
