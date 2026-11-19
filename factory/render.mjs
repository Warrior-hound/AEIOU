// Persistent headless-Chrome renderer for the factory (one browser, reused).
// stdin : one JSON per line  {id, src, png, pal?, xf?}
// stdout: one JSON per line  {id, ok, error?, states, react, msQuarter}
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import readline from 'node:readline';

const URL = process.env.HARNESS_URL || 'http://localhost:8000/factory/harness.html';
const chrome = [process.env.PROGRAMFILES + '/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const prof = mkdtempSync(join(tmpdir(), 'aeiou-factory-'));
const port = 9600 + Math.floor(Math.random() * 300);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`,
  ...(process.env.RENDER_CPU ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']                      // RENDER_CPU=1: software rendering (never touches the GPU during a show)
       : ['--force_high_performance_gpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']),
  '--disable-background-timer-throttling', '--window-size=800,700', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result ? r.result.value : r; };
function out(o){ process.stdout.write(JSON.stringify(o) + '\n'); }
function cleanup(){ try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} }, 500); }
process.on('exit', cleanup);

(async () => {
  let wsUrl;
  for(let i = 0; i < 60 && !wsUrl; i++){ try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if(t) wsUrl = t.webSocketDebuggerUrl; } catch {} if(!wsUrl) await sleep(200); }
  if(!wsUrl){ out({ fatal: 'chrome did not start' }); process.exit(1); }
  ws = new WebSocket(wsUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if(d.id && pend.has(d.id)){ pend.get(d.id)(d.result || d.error); pend.delete(d.id); } };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: URL });
  for(let i = 0; i < 50; i++){ if(await ev('!!window.harnessReady')) break; await sleep(200); }
  const gpu = await ev(`(()=>{const g=document.createElement('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)})()`);
  out({ ready: true, gpu });
  const rl = readline.createInterface({ input: process.stdin });
  for await (const line of rl){
    if(!line.trim()) continue;
    let job; try { job = JSON.parse(line); } catch { continue; }
    try {
      const r = job.mode === "motion" ? await ev(`window.motionCandidate(${JSON.stringify(job.src)})`)
        : await ev(`window.renderCandidate(${JSON.stringify(job.src)}, ${JSON.stringify({ pal: job.pal || 0, xf: job.xf || 0 })})`);
      if(r && r.ok && r.image){ writeFileSync(job.png, Buffer.from(r.image.split(',')[1], 'base64')); delete r.image; }
      out({ id: job.id, ...(r || { ok: false, error: 'no result' }) });
    } catch(e){ out({ id: job.id, ok: false, error: 'harness: ' + e.message }); }
  }
  cleanup(); process.exit(0);
})();
