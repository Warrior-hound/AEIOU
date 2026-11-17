// node gen.mjs -> assets/drawings/claude/set_a.json   (hand-authored set A; edit the path text in d*.mjs)
import { writeFileSync } from 'node:fs';
import { finish } from './lib.mjs';
const mods = await Promise.all(['d1.mjs', 'd2.mjs', 'd3.mjs', 'd4.mjs', 'd5.mjs', 'd6.mjs', 'd7.mjs'].map(f => import('./' + f).catch(e => { if(e.code !== 'ERR_MODULE_NOT_FOUND') throw e; return { default: [] }; })));
const only = process.argv[2] ? process.argv[2].split(',') : null;
const drawings = [];
// later modules override earlier drawings of the same name in place (d7 = polish redraws); DROP removes retired drawings
const DROP = ['dragon'];   // retired: js/dragon.js has a full dragon showpiece
const defs = [];
for(const m of mods) for(const D of m.default){ const i = defs.findIndex(x => x.name === D.name); if(i >= 0) defs[i] = D; else defs.push(D); }
for(const D of defs.filter(d => !DROP.includes(d.name))){
  const items = D.build();
  const e = finish(D.name, D.tags, items, D.opt || {}, typeof D.rig === 'function' ? D.rig() : (D.rig || null));
  drawings.push(e);
  if(!only || only.includes(D.name)) console.log(D.name.padEnd(18), 'strokes', String(e.strokes.length).padStart(3), 'segs', e.segs, 'tiers', [0, 1, 2].map(t => e.tiers.filter(x => x === t).length).join('/'), 'parts', (e.parts || []).map(p => p.name + ':' + p.strokes.length).join(' '));
}
writeFileSync(new URL('../../assets/drawings/claude/set_a.json', import.meta.url), JSON.stringify({ version: 1, format: 'aeiou-strokes-1', count: drawings.length, drawings }));
console.log('wrote', drawings.length);
