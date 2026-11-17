// usage: node shot.mjs NAME[,NAME] [rows=rest,kick,roar,shatter,build,calm] [W=1920] [H=540] [pal=0] [seed=.37]
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const [names, rowsA, WA, HA, palA, seedA] = process.argv.slice(2);
const rows = (rowsA || 'rest,kick,roar,shatter,build,calm').split(','), W = +(WA || 1920), H = +(HA || 540);
const chrome = [process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe', process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const prof = mkdtempSync(join(tmpdir(), 'aeiou-mm-')); const port = 9300 + Math.floor(Math.random() * 200);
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
  const logs = []; 
  await send('Page.navigate', { url: pathToFileURL(join(here, 'test.html')).href });
  for(let i = 0; i < 60; i++){ if(await ev('!!window.ready && !!(window.AEIOU && AEIOU.MONSTERS)')) break; await sleep(200); }
  mkdirSync(join(here, 'shots'), { recursive: true });
  if(names === 'SHEET'){ const all = ['M_ONI','M_XENO','M_TRIBAL','M_CYBORG','M_DRAGON','M_DEITY','M_FOREST','M_JESTER','M_MASKMIX','M_CHIMERA'];
    const r = await ev(`(()=>{try{return renderSheet(${JSON.stringify(all)}, ['rest','kick','roar'], 960, 270, 0)}catch(e){return {err: e.stack}}})()`);
    if(r.err) console.log(r.err); else { writeFileSync(join(here, 'contact_sheet.png'), Buffer.from(r.img.split(',')[1], 'base64')); console.log('sheet ok'); }
    for(const n of ['M_ONI','M_DEITY','M_CHIMERA']) console.log(n, 'ms/frame 1920x540', (await ev(`timeIt('${n}',1920,540,60)`)).toFixed(2), '3840x1080', (await ev(`timeIt('${n}',3840,1080,60)`)).toFixed(2));
  } else
  for(const n of names.split(',')){
    const r = await ev(`(()=>{try{return renderTest(${JSON.stringify(n)}, ${JSON.stringify(rows)}, ${W}, ${H}, ${+(palA || 0)}, ${+(seedA || .37)})}catch(e){return {err: e.stack}}})()`);
    if(!r || r.err || !r.img){ console.log(n, 'ERROR', r && (r.err || r)); continue; }
    const f = join(here, 'shots', `${n}${palA ? '_p' + palA : ''}${seedA ? '_s' + seedA : ''}${W > 1920 ? '_big' : ''}.png`);
    writeFileSync(f, Buffer.from(r.img.split(',')[1], 'base64'));
    console.log(n, 'ok', 'segs', r.segs, 'ms', r.ms.toFixed(1), f);
  }
} finally { try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} }, 800); }
setTimeout(() => process.exit(0), 1000);
