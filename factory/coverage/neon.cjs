// dense generators -> 2 test files with the neon modes forced on (#define before the generator source)
const fs = require('fs'), path = require('path');
const cov = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../js/coverage.js'), 'utf8').split('AEIOU.COVER = ')[1].replace(/;\s*$/, ''));
const src = {};
for (const f of fs.readdirSync(__dirname).filter(f => /^all_\d+\.js$/.test(f))) {
  const t = fs.readFileSync(path.join(__dirname, f), 'utf8');
  for (const m of t.matchAll(/\{ name: '([A-Z0-9_]+)', src: `([\s\S]*?)` \}/g)) src[m[1]] = m[2];
}
const dense = Object.keys(cov).filter(n => cov[n] > .25 && src[n]);
for (const mode of [1, 2]) {
  const out = dense.map(n => `{ name: '${n}', src: \`#define u_neon ${mode}.\n#define u_neonAmt 1.\n${src[n]}\` }`).join(',\n');
  fs.writeFileSync(path.join(__dirname, `neon${mode}.js`), `const X = [\n${out}\n];\n`);
}
console.log(dense.length, 'dense generators');
