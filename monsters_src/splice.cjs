const fs=require('fs');
let m=fs.readFileSync('masks_more.js','utf8');
if(fs.existsSync('forest_block.js')){ const a=m.indexOf('MASKS.FOREST = () => {'), b=m.indexOf('// ------------------------------------------------------------------ JESTER'); m=m.slice(0,a)+fs.readFileSync('forest_block.js','utf8')+m.slice(b); fs.writeFileSync('masks_more.js',m); fs.unlinkSync('forest_block.js'); }
let s=fs.readFileSync('../js/monster_art.js','utf8');
const a=s.indexOf('// ------------------------------------------------------------------ XENO'), b=s.indexOf('AEIOU.MONSTER_ART =');
s=s.slice(0,a)+m.trim()+'\n\n'+s.slice(b); fs.writeFileSync('../js/monster_art.js',s);
global.window=global; require('../js/monster_art.js'); const A=AEIOU.MONSTER_ART;
for(const n of Object.keys(A.MASKS)){const k=A.build(n);let c=0;k.parts.forEach(p=>p.strokes.forEach(st=>c+=(st.length-1)*(p.mirror?2:1)));console.log(n,k.parts.length,c)}
