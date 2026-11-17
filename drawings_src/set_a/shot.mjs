// usage: node shot.mjs OUT.png NAMES|* [cols=1] [cell=900] [mono=0] [json=/assets/drawings/claude/set_a.json]
//        node shot.mjs OUT.png anim:NAME [frames=8] [cell=300] [spanSeconds=1.875]   (motion strip of the rig)
// one short headless Chrome run (GPU), renders drawings with the real neon stroke renderer (js/strokes.js)
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
const [out, names, colsA, cellA, monoA, jsonA] = process.argv.slice(2);
const chrome = [process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe', process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const prof = mkdtempSync(join(tmpdir(), 'aeiou-seta-')); const port = 9500 + Math.floor(Math.random() * 100);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--force_high_performance_gpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=800,600', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.exceptionDetails ? { err: JSON.stringify(r.exceptionDetails).slice(0, 600) } : (r.result ? r.result.value : r); };
try {
  let wsUrl; for(let i = 0; i < 60 && !wsUrl; i++){ try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if(t) wsUrl = t.webSocketDebuggerUrl; } catch {} if(!wsUrl) await sleep(200); }
  ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if(d.id && pend.has(d.id)){ pend.get(d.id)(d.result || d.error); pend.delete(d.id); } };
  await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://localhost:8000/drawings_src/set_a/preview.html?v=' + Date.now() });
  for(let i = 0; i < 60; i++){ if(await ev('!!window.ready && !!(AEIOU.STROKES)')) break; await sleep(200); }
  console.log('loaded', await ev(`loadLib(${JSON.stringify(jsonA || '/assets/drawings/claude/set_a.json')})`));
  const r = names.startsWith('anim:')
    ? await ev(`(()=>{try{return renderAnim(${JSON.stringify(names.slice(5))}, ${+(colsA || 8)}, ${+(cellA || 300)}, ${+(monoA || 1.875)})}catch(e){return {err: e.stack}}})()`)
    : await ev(`(()=>{try{return render(${JSON.stringify(names)}, ${+(colsA || 1)}, ${+(cellA || 900)}, ${+(monoA || 0)})}catch(e){return {err: e.stack}}})()`);
  if(!r || r.err || !r.img) console.log('ERROR', r && (r.err || JSON.stringify(r)));
  else { writeFileSync(out, Buffer.from(r.img.split(',')[1], 'base64')); console.log('ok', r.n, out); }
} finally { try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} }, 800); }
setTimeout(() => process.exit(0), 1000);
