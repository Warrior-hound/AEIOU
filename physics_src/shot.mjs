// usage: node shot.mjs NAME[,NAME|ALL] [mode=caps|times|sheet|time] [W=1920] [H=540] [pal=0] [times=comma list (mode times)] [calmFrom]
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const ALL = ['X_JELLYCUBE', 'X_CLOTH', 'X_CRADLE', 'X_CHAINS', 'X_BOUNCE', 'X_DPENDULUM', 'X_ATTRACTOR', 'X_FLOCK', 'X_FERRO', 'X_KNOT', 'X_SHATTER', 'X_SPRINGWEB'];
let [namesA, mode = 'caps', WA, HA, palA, timesA, calmA] = process.argv.slice(2);
const names = (!namesA || namesA === 'ALL') ? ALL : namesA.split(','), W = +(WA || 1920), H = +(HA || 540), pal = +(palA || 0);
const chrome = [process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe', process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const prof = mkdtempSync(join(tmpdir(), 'aeiou-p3-')); const port = 9500 + Math.floor(Math.random() * 200);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--force_high_performance_gpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--window-size=800,600', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result ? (r.exceptionDetails ? { err: JSON.stringify(r.exceptionDetails).slice(0, 1200) } : r.result.value) : r; };
const save = (f, img) => writeFileSync(f, Buffer.from(img.split(',')[1], 'base64'));
try {
  let wsUrl; for(let i = 0; i < 60 && !wsUrl; i++){ try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if(t) wsUrl = t.webSocketDebuggerUrl; } catch {} if(!wsUrl) await sleep(200); }
  ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if(d.id && pend.has(d.id)){ pend.get(d.id)(d.result || d.error); pend.delete(d.id); }
    if(d.method === 'Runtime.exceptionThrown') console.log('EXC', JSON.stringify(d.params.exceptionDetails).slice(0, 600));
    if(d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('CONSOLE', JSON.stringify(d.params.args).slice(0, 600)); };
  await send('Runtime.enable');
  await send('Page.navigate', { url: pathToFileURL(join(here, 'test.html')).href });
  for(let i = 0; i < 60; i++){ if(await ev('!!window.ready && !!(window.AEIOU && AEIOU.PHYS3D)')) break; await sleep(200); }
  mkdirSync(join(here, 'shots'), { recursive: true });
  const wrap = e => `(()=>{try{return ${e}}catch(e){return {err: e.stack}}})()`;
  if(mode === 'eval'){ console.log(JSON.stringify(await ev(wrap(timesA)))); } else if(mode === 'sheet'){
    const r = await ev(wrap(`renderSheet(${JSON.stringify(names)}, 960, 270)`));
    if(r.err) console.log(r.err); else { save(join(here, 'contact_sheet.png'), r.img); console.log('sheet ok', join(here, 'contact_sheet.png')); }
  } else if(mode === 'time'){
    for(const n of names){ const r = await ev(wrap(`timeIt(${JSON.stringify(n)}, ${W}, ${H}, 240)`)); console.log(n, JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)); }
  } else for(const n of names){
    const r = mode === 'times' ? await ev(wrap(`renderTimes(${JSON.stringify(n)}, ${W}, ${H}, ${JSON.stringify(timesA.split(',').map(Number))}, ${pal}, ${+(calmA || 0)})`))
                               : await ev(wrap(`renderTest(${JSON.stringify(n)}, ${W}, ${H}, ${pal})`));
    if(!r || r.err || !r.img){ console.log(n, 'ERROR', r && (r.err || JSON.stringify(r))); continue; }
    const f = join(here, 'shots', `${n}${mode === 'times' ? '_t' : ''}${pal ? '_p' + pal : ''}.png`); save(f, r.img);
    console.log(n, 'ok segs', r.segs, 'cpuAvg', r.cpuAvg.toFixed(2), 'cpuMax', r.cpuMax.toFixed(2), f);
  }
} finally { try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} }, 800); }
setTimeout(() => process.exit(0), 1000);
