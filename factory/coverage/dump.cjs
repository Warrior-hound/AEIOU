// load the shader generator files like the browser does and dump {name, src} for the checker
const fs = require('fs'), vm = require('vm'), path = require('path');
const JS = path.resolve(__dirname, '../../js');
const files = ['scenes.js','smart.js','scenes2.js','scenes3.js','scenes4.js','gen_factory.js','gen_opus.js','scenes7_design.js','scenes6_techno.js','scenes5_psy.js','scenes8_gpsy.js','scenes9_gtech.js','scenes10_gflow.js'];
const ctx = { console, Math, JSON, performance: { now: () => 0 }, document: { createElement: () => ({ getContext: () => null }) }, location: { search: '' }, URLSearchParams };
ctx.window = ctx; vm.createContext(ctx);
for (const f of files) { try { vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f }); } catch (e) { console.error('ERR', f, e.message); } }
const G = ctx.AEIOU.GENS.filter(g => typeof g.src === 'string' && !g.strokes && !g.tex);
const esc = s => s.replace(/`/g, "'").replace(/\$\{/g, '$ {');
const parts = [];
for (let i = 0; i < G.length; i += 40) {
  const out = G.slice(i, i + 40).map(g => `{ name: '${g.name.replace(/[^A-Z0-9_]/g, '_')}', src: \`${esc(g.src)}\` }`).join(',\n');
  const fn = path.join(__dirname, `all_${i / 40}.js`); fs.writeFileSync(fn, `const X = [\n${out}\n];\n`); parts.push(fn);
}
console.log(G.length, 'shader generators ->', parts.length, 'files');
