// aeiou - STEM BARS (?try=classic, control screen only, M toggles): what the stem service hears, live, per instrument.
// Source: reactor/stems.py on ws://127.0.0.1:8771 (Demucs: drums / bass / other / vocals; drums split into kick / snare / hats).
// Each bar is scaled to that instrument's own range in this song (5th..98th percentile of the last ~2 min), so a quiet vocal
// that is loud FOR A VOCAL fills its bar. The service runs ~1-1.5 s behind the music (it needs to hear what follows).
window.AEIOU = window.AEIOU || {};
(function(){
const A = window.AEIOU;
const PARTS = [
  ['KICK', m => m.drumparts.kick, '#ff3d6e'], ['SNARE', m => m.drumparts.snare, '#ffb13d'], ['HATS', m => m.drumparts.hats, '#fff36b'],
  ['BASS', m => m.stems.bass.db, '#3dff9a'], ['VOCALS', m => m.stems.vocals.db, '#3dd8ff'], ['SYNTHS / OTHER', m => m.stems.other.db, '#c86bff'] ];
const sp = new URLSearchParams(location.search).get('stemport') || '', PORT = /^\d{4,5}$/.test(sp) ? sp : 8771;   // ?stemport= for test pages only
const SB = A.STEMBARS = { connected: false, lag: 0 };
let cv, x, Q = [], hist = PARTS.map(() => []), rng = PARTS.map(() => [-60, -10]), lvl = PARTS.map(() => 0), peak = PARTS.map(() => 0), acc = 0, last = 0, lastMsg = 0;
const pct = (a, q) => { const s = a.slice().sort((p, r) => p - r); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
function onMsg(m){
  lastMsg = performance.now(); SB.lag = m.lag || 0;
  const cols = PARTS.map(p => p[1](m)), n = Math.min(...cols.map(c => c.length));
  for(let j = 0; j < n; j++) Q.push(cols.map(c => c[j]));
  if(Q.length > 150) Q.splice(0, Q.length - 50);                            // fell behind (tab hidden): jump to now
  cols.forEach((c, i) => { for(let j = 0; j < c.length; j += 5) hist[i].push(c[j]); if(hist[i].length > 2400) hist[i].splice(0, hist[i].length - 2400);
    if(hist[i].length > 40){ const lo = pct(hist[i], .05), hi = pct(hist[i], .98); rng[i] = [lo, Math.max(hi, lo + 6)]; } });
}
function connect(){
  let ws; try { ws = new WebSocket('ws://127.0.0.1:' + PORT); } catch(e){ setTimeout(connect, 3000); return; }
  ws.onopen = () => { SB.connected = true; };
  ws.onclose = () => { SB.connected = false; setTimeout(connect, 3000); };
  ws.onerror = () => {};
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch(err){ return; } if(m.stems && m.drumparts) onMsg(m); };
}
function draw(t){
  requestAnimationFrame(draw);
  const dt = Math.min(.1, (t - last) / 1000); last = t;
  if(cv.style.display === 'none') return;
  acc += dt * 100;                                                           // 10 ms frames, played back in real time
  while(acc >= 1 && Q.length){ acc--; const f = Q.shift();
    f.forEach((d, i) => { const v = Math.max(0, Math.min(1, (d - rng[i][0]) / (rng[i][1] - rng[i][0]))); lvl[i] = Math.max(v, lvl[i] * .9); }); }
  if(!Q.length) acc = Math.min(acc, 1);
  const W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
  if(cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(0, 0, W, H);
  const live = SB.connected && performance.now() - lastMsg < 2000, cw = W / PARTS.length;
  x.font = '600 12px system-ui,sans-serif'; x.textBaseline = 'top';
  PARTS.forEach((p, i) => {
    if(!live) lvl[i] *= .9;
    peak[i] = Math.max(lvl[i], peak[i] - dt * .4);
    const x0 = i * cw + 8, w = cw - 16, by = 22, bh = H - 30;
    x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(x0, by, w, bh);
    x.fillStyle = p[2]; x.globalAlpha = .9; x.fillRect(x0, by, w * lvl[i], bh); x.globalAlpha = 1;
    x.fillRect(x0 + w * peak[i] - 1, by, 2, bh);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(p[0], x0, 5);
    if(cw > 190){ x.fillStyle = 'rgba(255,255,255,.45)'; x.textAlign = 'right'; x.fillText(Math.round(rng[i][0]) + '..' + Math.round(rng[i][1]) + ' dB', x0 + w, 5); }
  });
  if(!live){ x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(SB.connected ? 'stems: waiting for music' : 'stems offline - start reactor\\.venv-demucs\\Scripts\\python reactor\\stems.py', W / 2, H / 2); }
  else { x.fillStyle = 'rgba(255,255,255,.4)'; x.textAlign = 'right'; x.textBaseline = 'bottom'; x.fillText('~' + SB.lag.toFixed(1) + ' s behind', W - 8, H - 1); }
}
SB.start = function(){
  cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;left:0;right:0;bottom:0;width:100%;height:64px;z-index:50;pointer-events:none;';
  document.body.appendChild(cv); x = cv.getContext('2d');
  addEventListener('keydown', e => { if(e.code === 'KeyM' && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) cv.style.display = cv.style.display === 'none' ? '' : 'none'; });
  connect(); requestAnimationFrame(draw);
};
})();
