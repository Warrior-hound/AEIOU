// Headless test copy of the visualizer pointed at the replay servers; samples the director 4x per second.
// node replay/runpage.mjs NAME SECONDS
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const [name = 'session1', secs = '480'] = process.argv.slice(2);
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe'].find(p => existsSync(p));
const prof = mkdtempSync(join(tmpdir(), 'aeiou-probe-'));
const port = 9400 + Math.floor(Math.random() * 400);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--force_high_performance_gpu',
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--window-size=960,270', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result ? r.result.value : null; };
const SAMPLE = `(() => { const C = AEIOU.ctl, D = C.D, G = AEIOU.GENS, F = C.audio.F, st = C.state || {};
  const nm = c => c ? c.L.map(L => L && (G[L.g].name + (L.neon ? '~n' : '') + (L.twinOf !== undefined ? '~twin' : ''))).filter(Boolean).join('+') : '';
  return { t: +(performance.now() / 1000).toFixed(2), beat: C.audio.lastBeatInt, ph: +(F.beat || 0).toFixed(2), down: C.toDownbeat(C.audio.lastBeatInt),
    bar: C.barOf(C.audio.lastBeatInt) % 8, A: nm(D.A), B: nm(D.B), mix: +(D.mix || 0).toFixed(2), trans: D.B ? C.TRANS_NAMES[D.trans] : '',
    master: +(st.master || 0).toFixed(2), flash: +(st.flash || 0).toFixed(2), energy: +(F.energy || 0).toFixed(2), drop: +(F.drop || 0).toFixed(2), build: +(F.build || 0).toFixed(2),
    quiet: +(F.quiet || 0).toFixed(1), src: F.source, sec: C.planInfo ? C.planInfo() : '', pal: (C.PALETTES[(D.B || D.A || {}).pal] || {}).name || '',
    toasts: (AEIOU.toastLog || []).splice(0).map(x => x[3]) }; })()`;
try {
  for(let i = 0; i < 50; i++){ try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if(t){ ws = new WebSocket(t.webSocketDebuggerUrl); break; } } catch {} await sleep(200); }
  await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if(d.id && pend.has(d.id)){ pend.get(d.id)(d.result || d.error); pend.delete(d.id); } };
  await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://localhost:8000/index.html?reactor=ws://localhost:8866&cvj=ws://localhost:8879' });
  await sleep(4000);
  // make sure: external reactor ON, Claude VJ ON, smart+auto on, then PARTY
  await ev(`(() => { for(const id of ['reactor', 'cvj', 'auto', 'smart']){ const e = document.getElementById(id); if(e && !e.checked) e.click(); } return true; })()`);
  await sleep(1500);
  for(const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code: 'KeyG', key: 'g', windowsVirtualKeyCode: 71 });
  const out = []; const t0 = Date.now();
  while(Date.now() - t0 < +secs * 1000){ await sleep(250); const s = await ev(SAMPLE); if(s) out.push(s); }
  writeFileSync(join(HERE, name + '.timeline.json'), JSON.stringify(out));
  console.log('samples', out.length);
} catch(e){ console.log('RUN FAILED', e.message); }
finally { try { proc.kill(); } catch {} process.exit(0); }
