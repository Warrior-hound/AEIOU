// usage: node shot.mjs rows NAME rest,kick,... [W=1920] [H=540] [pal=0] [seed=.37] [tag]
//        node shot.mjs crop NAME row [W=3840] [H=1080] [cw=1100] [ch=760] [pal] [seed]
//        node shot.mjs perf NAME [W=3840] [H=1080] [N=180]
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join, dirname } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const [mode, name, a1, a2, a3, a4, a5, a6, a7] = process.argv.slice(2);
const chrome = [process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe', process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const prof = mkdtempSync(join(tmpdir(), 'aeiou-dr-')); const port = 9500 + Math.floor(Math.random() * 200);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--force_high_performance_gpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--window-size=800,600', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result ? (r.exceptionDetails ? { err: JSON.stringify(r.exceptionDetails).slice(0, 1500) } : r.result.value) : r; };
const save = (f, img) => { writeFileSync(f, Buffer.from(img.split(',')[1], 'base64')); console.log('saved', f); };
try {
  let wsUrl; for(let i = 0; i < 60 && !wsUrl; i++){ try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if(t) wsUrl = t.webSocketDebuggerUrl; } catch {} if(!wsUrl) await sleep(200); }
  ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if(d.method === 'Runtime.consoleAPICalled') console.log('[page]', d.params.args.map(a => a.value || a.description).join(' ')); if(d.method === 'Runtime.exceptionThrown') console.log('[exc]', JSON.stringify(d.params.exceptionDetails).slice(0, 800)); if(d.id && pend.has(d.id)){ pend.get(d.id)(d.result || d.error); pend.delete(d.id); } };
  await send('Runtime.enable');
  await send('Page.navigate', { url: pathToFileURL(join(here, 'test.html')).href });
  for(let i = 0; i < 60; i++){ if(await ev('!!window.ready && !!(window.AEIOU && AEIOU.DRAGON)')) break; await sleep(200); }
  mkdirSync(join(here, 'shots'), { recursive: true });
  const wrap = e => `(()=>{try{return ${e}}catch(e){return {err: e.stack}}})()`;
  if(mode === 'rows'){
    const W = +(a2 || 1920), H = +(a3 || 540);
    const r = await ev(wrap(`renderTest(${JSON.stringify(name)}, ${JSON.stringify(a1.split(','))}, ${W}, ${H}, ${+(a4 || 0)}, ${+(a5 || .37)})`));
    if(!r || r.err || !r.img) console.log('ERROR', r && (r.err || r));
    else { save(join(here, 'shots', `${name}_${a6 || a1.replace(/,/g, '-')}.png`), r.img); console.log('segs', r.segs, 'ms(cpu+submit)', r.ms.toFixed(2), JSON.stringify(r.counts)); }
  } else if(mode === 'crop'){
    const r = await ev(wrap(`headCrop(${JSON.stringify(name)}, ${+(a2 || 3840)}, ${+(a3 || 1080)}, ${JSON.stringify(a1 || 'rest')}, ${+(a4 || 1100)}, ${+(a5 || 760)}, ${+(a6 || 0)}, ${+(a7 || .37)})`));
    if(!r || r.err || !r.img) console.log('ERROR', r && (r.err || r)); else save(join(here, 'shots', `${name}_crop_${a1 || 'rest'}.png`), r.img);
  } else if(mode === 'perf'){
    const r = await ev(wrap(`perf(${JSON.stringify(name)}, ${+(a1 || 3840)}, ${+(a2 || 1080)}, ${+(a3 || 180)})`));
    console.log(JSON.stringify(r));
  }
} finally { try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} }, 800); }
setTimeout(() => process.exit(0), 1000);
