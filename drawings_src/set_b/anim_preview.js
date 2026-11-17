// Local rig preview (approximates the runtime spec so rigs can be checked before strokes.js implements it).
// Assumptions: 120 bpm; rate beat=1 beat, half=2 beats, bar=4 beats, 2bar=8 beats, number=seconds.
(function(){
const BEAT = 0.5, fr = x => x - Math.floor(x);
const RATE = r => typeof r === 'number' ? r : ({ beat: 1, half: 2, bar: 4, '2bar': 8 }[r] || 4) * BEAT;
const hsh = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function env(drive, t){
  const b = t / BEAT, k = Math.exp(-6 * fr(b));
  switch(drive){
    case 'kick': return k; case 'snare': return Math.floor(b) % 2 === 1 ? Math.exp(-5 * fr(b)) : 0.05;
    case 'hat': return Math.exp(-9 * fr(b + 0.5)); case 'bass': return 0.5 + 0.5 * k;
    case 'mid': return 0.7; case 'build': case 'drop': case 'calm': return 0.6; default: return 1;
  }
}
function xf(pts, f){ for(const p of pts){ const q = f(p[0], p[1]); p[0] = q[0]; p[1] = q[1]; } }
function applyAnims(strokes, pivot, anims, t, state){
  for(const a of anims){
    const ph = t / RATE(a.rate) + (a.phase || 0), e = env(a.drive || 'time', t), amp = a.amp || 0, [px, py] = pivot;
    const rotate = ang => { const c = Math.cos(ang), s = Math.sin(ang); strokes.forEach(st => xf(st, (x, y) => [px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c])); };
    switch(a.type){
      case 'sway': rotate(amp * e * Math.sin(2 * Math.PI * ph)); break;
      case 'flap': rotate(amp * e * (0.5 - 0.5 * Math.cos(2 * Math.PI * ph))); break;
      case 'spin': rotate(amp * ph); break;
      case 'bob': { const ax = a.axis || [0, 1], d = amp * e * Math.sin(2 * Math.PI * ph); strokes.forEach(st => xf(st, (x, y) => [x + ax[0] * d, y + ax[1] * d])); break; }
      case 'orbit': { const dx = amp * e * Math.cos(2 * Math.PI * ph), dy = amp * e * Math.sin(2 * Math.PI * ph); strokes.forEach(st => xf(st, (x, y) => [x + dx, y + dy])); break; }
      case 'pulse': { const k = 1 + amp * e * (a.drive && a.drive !== 'time' ? 1 : 0.5 + 0.5 * Math.sin(2 * Math.PI * ph)); strokes.forEach(st => xf(st, (x, y) => [px + (x - px) * k, py + (y - py) * k])); break; }
      case 'blink': { const f = fr(ph), k = f < 0.14 ? Math.abs(Math.cos(Math.PI * f / 0.14)) * (1 - amp) + (1 - (1 - amp)) * 0 : 1;
        const kk = f < 0.14 ? 1 - amp * (1 - Math.abs(Math.cos(Math.PI * f / 0.14))) : 1; strokes.forEach(st => xf(st, (x, y) => [x, py + (y - py) * kk])); break; }
      case 'wave': strokes.forEach(st => {
        const n = st.length; if(n < 2) return;
        const d0 = Math.hypot(st[0][0] - px, st[0][1] - py), d1 = Math.hypot(st[n - 1][0] - px, st[n - 1][1] - py);
        const cum = [0]; for(let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]));
        const L = cum[n - 1] || 1, orig = st.map(p => p.slice());
        for(let i = 0; i < n; i++){
          const u = d0 <= d1 ? cum[i] / L : 1 - cum[i] / L;
          const A = orig[Math.max(0, i - 1)], Bq = orig[Math.min(n - 1, i + 1)]; let tx = Bq[0] - A[0], ty = Bq[1] - A[1]; const l = Math.hypot(tx, ty) || 1;
          const off = amp * e * u * Math.sin(2 * Math.PI * (u * 1.2 - ph));
          st[i][0] = orig[i][0] - ty / l * off; st[i][1] = orig[i][1] + tx / l * off;
        } }); break;
      case 'flicker': state.alpha *= 1 - amp * (hsh(Math.floor(t * 14) + (a.phase || 0) * 97) > 0.55 ? 1 : 0) * e; break;
      case 'draw': state.reveal = fr(ph); break;
      case 'emit': state.emit = { p: pivot, ph, amp, n: 6 }; break;
    }
  }
}
// returns a list of { strokes: [[x,y,s...]], alpha } for time t
window.posePieces = (d, t) => {
  const split = st => { const o = []; for(let k = 0; k < st.length; k += 3) o.push([st[k], st[k + 1]]); return o; };
  const used = new Set(), pieces = [];
  (d.parts || []).forEach(P => {
    const strokes = P.strokes.map(i => { used.add(i); return split(d.strokes[i]); });
    const state = { alpha: 1 };
    applyAnims(strokes, P.pivot, P.anim || [], t, state);
    if(d.idle) applyAnims(strokes, [0, 0], d.idle, t, {});
    let out = strokes;
    if(state.reveal !== undefined){ out = strokes.map(st => st.slice(0, Math.max(2, Math.round(st.length * (0.15 + 0.85 * state.reveal))))); }
    pieces.push({ strokes: out, alpha: state.alpha });
    if(state.emit){ const E = state.emit, dots = [];
      for(let i = 0; i < E.n; i++){ const f = fr(E.ph * 2 + i / E.n), q = hsh(i + Math.floor(E.ph * 2 + i / E.n) * 13) * Math.PI * 2, r = 0.05 + f * 0.5;
        const cx = E.p[0] + Math.cos(q) * r, cy = E.p[1] + Math.sin(q) * r * 0.8 - (E.p[1] > 0 ? 0 : f * 0.2); dots.push(Array.from({ length: 9 }, (_, k) => [cx + Math.cos(k / 8 * 6.283) * 0.012, cy + Math.sin(k / 8 * 6.283) * 0.012])); }
      pieces.push({ strokes: dots, alpha: 0.8 }); }
  });
  const rest = d.strokes.map((st, i) => used.has(i) ? null : split(st)).filter(Boolean);
  if(d.idle) applyAnims(rest, [0, 0], d.idle, t, {});
  pieces.push({ strokes: rest, alpha: 1 });
  return pieces.map(p => ({ alpha: p.alpha, strokes: p.strokes.filter(s => s.length > 1).map(st => { const a = []; st.forEach((q, k) => a.push(q[0], q[1], k / st.length)); return a; }) })).filter(p => p.strokes.length);
};
})();
