// node shot.mjs name1,name2|all [sheet]   -> shots/<name>.png (1600x800: real look | tier colours) or shots/contact_sheet.png
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync, rmSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const [namesA, mode] = process.argv.slice(2);
const lib = JSON.parse(readFileSync(join(here, '../../assets/drawings/claude/set_b.json'), 'utf8')).drawings;
const sel = !namesA || namesA === 'all' ? lib : namesA.split(',').map(n => lib.find(d => d.name === n)).filter(Boolean);
const chrome = [process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe', process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const prof = mkdtempSync(join(tmpdir(), 'aeiou-sb-')); const port = 9500 + Math.floor(Math.random() * 200);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--force_high_performance_gpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--window-size=800,600', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result ? (r.exceptionDetails ? { err: JSON.stringify(r.exceptionDetails).slice(0, 800) } : r.result.value) : r; };
try {
  let wsUrl; for(let i = 0; i < 60 && !wsUrl; i++){ try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if(t) wsUrl = t.webSocketDebuggerUrl; } catch {} if(!wsUrl) await sleep(200); }
  ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if(d.id && pend.has(d.id)){ pend.get(d.id)(d.result || d.error); pend.delete(d.id); } };
  await send('Runtime.enable');
  await send('Page.navigate', { url: pathToFileURL(join(here, 'preview.html')).href });
  for(let i = 0; i < 60; i++){ if(await ev('!!window.ready && !!(window.AEIOU && AEIOU.STROKES)')) break; await sleep(200); }
  mkdirSync(join(here, 'shots'), { recursive: true });
  const save = (f, img) => writeFileSync(f, Buffer.from(img.split(',')[1], 'base64'));
  if(mode === 'anim'){
    const times = (process.argv[4] || '0,0.25,0.5,0.75,1.0,1.25,1.5,1.75').split(',').map(Number);
    for(const d of sel){ const r = await ev(`(()=>{try{return strip(${JSON.stringify(d)}, ${JSON.stringify(times)}, 300)}catch(e){return {err:e.stack}}})()`);
      if(r.err){ console.log(d.name, 'ERR', r.err); continue; } const f = join(here, 'shots', 'anim_' + d.name + '.png'); save(f, r); console.log('strip', f); }
  } else if(mode === 'sheet'){
    const cols = Math.ceil(Math.sqrt(sel.length)), r = await ev(`(()=>{try{return sheet(${JSON.stringify(sel)}, ${cols}, 400, ${process.argv[4] === undefined ? "undefined" : +process.argv[4]})}catch(e){return {err:e.stack}}})()`);
    if(r.err) console.log('ERR', r.err); else { const f = join(here, 'shots', (namesA && namesA !== 'all' ? 'sheet_part' : 'contact_sheet') + (process.argv[4] ? '_t' + process.argv[4] : '') + '.png'); save(f, r); console.log('sheet', f); }
  } else for(const d of sel){
    const r = await ev(`(()=>{try{return renderOne(${JSON.stringify(d)}, 1600, 800)}catch(e){return {err:e.stack}}})()`);
    if(!r || r.err){ console.log(d.name, 'ERR', r && r.err); continue; }
    const f = join(here, 'shots', d.name + '.png'); save(f, r); console.log(d.name, f);
  }
} finally { try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} }, 800); }
setTimeout(() => process.exit(0), 1000);
