// aeiou ROOM STUDIO: draw closed shapes on the projector outputs; each shape becomes a WINDOW into the patterns
// (or a shape effect, a neon drawing, or a black mask). The real show runs live in the iframe (index.html?sim&studio
// in Simulator mode, index.html?studio in Live mode). Layouts use the mapping JSON format of js/mapping.js.
(function(){
'use strict';
const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const MODE = Q.get('mode') === 'live' ? 'live' : 'sim';
const ASPECT = 32 / 9;                       // two 16:9 projector outputs side by side
const OUT_PX = [1920, 1080];                 // nominal output px (nudge unit, geometry ops)
const MAXV = 48;
const LS_LAYOUTS = 'aeiou-studio-layouts';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const iframe = $('show'), ov = $('ov'), ox = ov.getContext('2d'), wrap = $('stagewrap'), stage = $('stage');
let fw = null, FA = null;                    // iframe window + its AEIOU
let L = null;                                // the layout being edited (mapping JSON)
let dirty = false, pushT = 0;
const S = { tool: 'select', sel: null, vsel: -1, newContent: 'pattern', magnet: true, polyN: 6, zoom: 1, panX: 0, panY: 0, draft: null, drag: null,
            hover: null, space: false, view: 'flat', ctrl: false, project: 'live', projPrev: 'live', cursor: null, cornerOut: -1, cornerSel: -1 };
const chan = (() => { try { return new BroadcastChannel('aeiou-vj'); } catch(e){ return null; } })();
const undo = [], redo = [];
let uid = 1;

// ------------------------------------------------------------------ boot
// extra query params (e.g. ?reactor=0, ?flavor=psy) are passed through to the show
const pass = [...Q.entries()].filter(([k]) => k !== 'mode').map(([k, v]) => '&' + encodeURIComponent(k) + (v ? '=' + encodeURIComponent(v) : '')).join('');
iframe.src = (MODE === 'live' ? 'index.html?studio&noui' : 'index.html?sim&studio&noui') + pass;
iframe.addEventListener('load', () => { fw = iframe.contentWindow; waitShow(); });
function waitShow(){
  const ok = fw && fw.__aeiou && fw.__aeiou.started && fw.__aeiou.started() && fw.AEIOU && fw.AEIOU.mapping && fw.AEIOU.mapUtil;
  if(!ok){ setTimeout(waitShow, 200); return; }
  FA = fw.AEIOU;
  hideShowUi(true);
  if(FA.sim) FA.sim.flat = true;
  L = clean(FA.mapping.data);
  if(L.wall === 'auto' || !L.wall) L.wall = 'black';
  L.winSrc = L.winSrc || 'mixed';
  L.stream = L.stream || { mode: 'auto', variant: 'ring', kind: 'geo', path: null };
  push(true);
  buildTools(); buildSide(); refreshTop();
  toast(MODE === 'sim' ? 'Simulator: draw on the two projector outputs' : 'LIVE: edits go straight to the projectors');
}
function hideShowUi(on){
  const d = fw.document;
  let st = d.getElementById('studio-hide');
  if(on && !st){ st = d.createElement('style'); st.id = 'studio-hide'; st.textContent = 'body > *:not(canvas){display:none !important} #mapov{display:none !important} canvas{cursor:none}'; d.head.appendChild(st); }
  if(!on && st) st.remove();
}
const clean = m => JSON.parse(JSON.stringify(m, (k, v) => k[0] === '_' ? undefined : v));
function push(now){
  dirty = true;
  if(now){ flush(); return; }
  if(!pushT) pushT = requestAnimationFrame(() => { pushT = 0; flush(); });
}
function flush(){
  if(!dirty || !FA) return; dirty = false;
  const m = clean(L);
  FA.mapping.data = m;
  // pick up ids / centres the mapping normalisation assigned
  const back = FA.mapping.data;
  L.outputs.forEach((o, oi) => o.shapes.forEach((s, si) => { const b = back.outputs[oi] && back.outputs[oi].shapes[si]; if(b){ s.id = b.id; s.center = b.center.slice(); s.type = b.type; } }));
}
function snapshot(){ undo.push(JSON.stringify(L)); if(undo.length > 120) undo.shift(); redo.length = 0; }
function doUndo(){ if(!undo.length) return; redo.push(JSON.stringify(L)); L = JSON.parse(undo.pop()); fixSel(); push(); buildSide(); }
function doRedo(){ if(!redo.length) return; undo.push(JSON.stringify(L)); L = JSON.parse(redo.pop()); fixSel(); push(); buildSide(); }
function fixSel(){ if(S.sel && !findShape(S.sel)) S.sel = null; S.vsel = -1; }

// ------------------------------------------------------------------ geometry: screen <-> stage <-> output px <-> content
function stageSize(){
  const W = wrap.clientWidth, H = wrap.clientHeight;
  const sw = Math.min(W, H * ASPECT), sh = sw / ASPECT;
  return { W, H, sw, sh, x0: (W - sw) / 2, y0: (H - sh) / 2 };
}
function layoutStage(){
  const g = stageSize();
  stage.style.width = g.sw + 'px'; stage.style.height = g.sh + 'px';
  stage.style.transform = `translate(${g.x0 + S.panX}px, ${g.y0 + S.panY}px) scale(${S.zoom})`;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if(ov.width !== Math.round(g.W * dpr) || ov.height !== Math.round(g.H * dpr)){ ov.width = Math.round(g.W * dpr); ov.height = Math.round(g.H * dpr); }
  return g;
}
// screen px (overlay) -> stage-normalised (u, v)
function scrToUV(x, y){ const g = stageSize(); return [(x - g.x0 - S.panX) / (g.sw * S.zoom), (y - g.y0 - S.panY) / (g.sh * S.zoom)]; }
function uvToScr(u, v){ const g = stageSize(); return [g.x0 + S.panX + u * g.sw * S.zoom, g.y0 + S.panY + v * g.sh * S.zoom]; }
const warpOf = out => (L && L.outputs[out] && L.outputs[out].warp) || [[0, 0], [1, 0], [1, 1], [0, 1]];
function uvToContent(u, v, forceOut){
  const out = forceOut !== undefined ? forceOut : (u < .5 ? 0 : 1);
  const lx = (u - out * .5) / .5, ly = v;
  const U = FA.mapUtil, c = U.apply(U.inv3(U.sq2quad(warpOf(out))), lx, ly);
  return { out, x: c[0], y: c[1] };
}
function contentToScr(out, x, y){ const U = FA.mapUtil, l = U.apply(U.sq2quad(warpOf(out)), x, y); return uvToScr(out * .5 + l[0] * .5, l[1]); }
// output px space (aspect-correct) for geometric ops
const toPx = p => [p[0] * OUT_PX[0], p[1] * OUT_PX[1]], fromPx = p => [p[0] / OUT_PX[0], p[1] / OUT_PX[1]];
function centroid(p){ let x = 0, y = 0; p.forEach(q => { x += q[0]; y += q[1]; }); return [x / p.length, y / p.length]; }
function bbox(p){ let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; p.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }); return [x0, y0, x1, y1]; }
function pip(poly, x, y){ let c = false; for(let i = 0, j = poly.length - 1; i < poly.length; j = i++){ const a = poly[i], b = poly[j]; if((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function segDist(p, a, b){ const bx = b[0] - a[0], by = b[1] - a[1], h = clamp(((p[0] - a[0]) * bx + (p[1] - a[1]) * by) / Math.max(bx * bx + by * by, 1e-9), 0, 1); return [Math.hypot(p[0] - a[0] - bx * h, p[1] - a[1] - by * h), [a[0] + bx * h, a[1] + by * h]]; }

// ------------------------------------------------------------------ shapes
function allShapes(){ const r = []; if(L) L.outputs.forEach((o, oi) => o.shapes.forEach(s => r.push({ s, out: oi }))); return r; }
function findShape(id){ return allShapes().find(x => x.s.id === id) || null; }
function newShape(out, pts, kind){
  const n = allShapes().length + 1;
  const s = { id: 'st' + Date.now().toString(36) + (uid++), name: kind + ' ' + n, tag: 'other', group: 'studio', type: pts.length === 4 && kind === 'rect' ? 'quad' : 'poly',
    pts: pts.slice(0, MAXV).map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]), fill: 'auto', border: 'auto', role: 'auto', content: S.newContent, opaque: true };
  s.center = centroid(s.pts);
  return s;
}
// show-surface roles from where the shapes sit on the projector picture: the topmost = ceiling, the biggest other = main wall, the rest = side
function autoRoles(out){
  const sh = L.outputs[out].shapes.filter(x => x.content === 'surface' && x.pts.length === 4 && !x.surfManual);
  if(!sh.length) return;
  const cy = x => x.pts.reduce((a, p) => a + p[1], 0) / 4;
  const area = x => Math.abs(x.pts.reduce((a, p, i) => { const q = x.pts[(i + 1) % 4]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const top = sh.length >= 3 ? sh.slice().sort((a, b) => cy(a) - cy(b))[0] : null;
  const walls = sh.filter(x => x !== top).sort((a, b) => area(b) - area(a));
  if(top) top.surf = 'ceiling';
  walls.forEach((x, i) => { x.surf = i === 0 ? 'main' : 'side'; });
}
function wallsToShow(){                                    // one click: every 4-corner shape of every output plays the show
  snapshot(); let n = 0;
  L.outputs.forEach((o, i) => { o.shapes.forEach(x => { if(x.pts.length === 4 && x.content !== 'black'){ x.content = 'surface'; x.fill = 'show'; n++; } }); autoRoles(i); });
  push(); buildSide(); toast(n + ' shapes now play the show (roles: ceiling / main / side - change any in the side panel)');
}
function addShape(out, pts, kind){
  if(pts.length < 3) return;
  snapshot();
  const s = newShape(out, pts, kind);
  if(s.pts.length === 4 && S.newContent === 'pattern' && !S.contentPicked){ s.content = 'surface'; s.fill = 'show'; }   // DEFAULT: a 4-corner shape is a wall / ceiling playing the show
  L.outputs[out].shapes.push(s);
  if(s.content === 'surface') autoRoles(out);
  S.sel = s.id; S.vsel = -1;
  push(); buildSide();
  toast(kind + ' -> ' + CONTENT[s.content].name);
}
// snapping (output-px space within one output): vertices of other shapes, then their edges, then output borders
function snap(out, c, exclude){
  if(!S.magnet || S.altKey) return c;
  const p = toPx([c.x, c.y]), tol = 14 / (S.zoom * stageSize().sw / 2) * OUT_PX[0];
  let best = null, bd = tol;
  for(const { s, out: o } of allShapes()){
    if(o !== out) continue;
    s.pts.forEach((q, i) => { if(exclude && exclude.s === s && exclude.i === i) return; const d = Math.hypot(toPx(q)[0] - p[0], toPx(q)[1] - p[1]); if(d < bd){ bd = d; best = q.slice(); } });
  }
  if(best) return { out, x: best[0], y: best[1] };
  let be = null, bde = tol * .7;
  for(const { s, out: o } of allShapes()){
    if(o !== out || (exclude && exclude.s === s)) continue;
    for(let i = 0; i < s.pts.length; i++){ const [d, q] = segDist(p, toPx(s.pts[i]), toPx(s.pts[(i + 1) % s.pts.length])); if(d < bde){ bde = d; be = fromPx(q); } }
  }
  if(be) return { out, x: be[0], y: be[1] };
  const x = Math.abs(c.x) * OUT_PX[0] < tol ? 0 : Math.abs(1 - c.x) * OUT_PX[0] < tol ? 1 : c.x, y = Math.abs(c.y) * OUT_PX[1] < tol ? 0 : Math.abs(1 - c.y) * OUT_PX[1] < tol ? 1 : c.y;
  return { out, x, y };
}
// freehand: Chaikin smoothing + Ramer-Douglas-Peucker down to <= MAXV points (smooth, no faceting at projector scale)
function chaikin(p, it){ for(let k = 0; k < it; k++){ const r = []; for(let i = 0; i < p.length; i++){ const a = p[i], b = p[(i + 1) % p.length]; r.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } p = r; } return p; }
function rdp(p, eps){
  if(p.length < 3) return p;
  let dmax = 0, idx = 0;
  for(let i = 1; i < p.length - 1; i++){ const d = segDist(p[i], p[0], p[p.length - 1])[0]; if(d > dmax){ dmax = d; idx = i; } }
  if(dmax > eps){ const a = rdp(p.slice(0, idx + 1), eps), b = rdp(p.slice(idx), eps); return a.slice(0, -1).concat(b); }
  return [p[0], p[p.length - 1]];
}
function simplifyClosed(px){
  let p = chaikin(px, 2);
  // split the ring at the farthest pair so RDP works on two open halves
  let eps = 1.5, out = p;
  for(let k = 0; k < 30; k++){
    const h = Math.floor(p.length / 2);
    out = rdp(p.slice(0, h + 1), eps).slice(0, -1).concat(rdp(p.slice(h).concat([p[0]]), eps).slice(0, -1));
    if(out.length <= MAXV) break;
    eps *= 1.3;
  }
  return out;
}
function ellipsePts(cx, cy, rx, ry, n, rot){ const r = []; for(let i = 0; i < n; i++){ const a = i / n * Math.PI * 2 + (rot || 0); r.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return r; }

// ------------------------------------------------------------------ pointer
const evPos = e => { const r = ov.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function hitShape(sx, sy){
  const [u, v] = scrToUV(sx, sy); if(u < 0 || u > 1 || v < 0 || v > 1) return null;
  const c = uvToContent(u, v);
  const L2 = allShapes().filter(x => x.out === c.out).reverse();
  return L2.find(x => pip(x.s.pts, c.x, c.y)) || null;
}
function handles(x){
  // screen-space handles of the selected shape: vertices, 8 scale handles, rotate handle
  const s = x.s, scr = s.pts.map(p => contentToScr(x.out, p[0], p[1]));
  const b = bbox(scr), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  const sc = [[b[0], b[1]], [cx, b[1]], [b[2], b[1]], [b[2], cy], [b[2], b[3]], [cx, b[3]], [b[0], b[3]], [b[0], cy]];
  return { scr, b, sc, rot: [cx, b[1] - 34], c: [cx, cy] };
}
ov.addEventListener('pointerdown', e => {
  if(!FA) return;
  ov.setPointerCapture(e.pointerId);
  const [sx, sy] = evPos(e); S.altKey = e.altKey;
  if(e.button === 1 || S.space || S.tool === 'pan'){ S.drag = { kind: 'pan', sx, sy, px: S.panX, py: S.panY }; return; }
  const [u, v] = scrToUV(sx, sy);
  const t = S.tool;
  if(t === 'corners'){
    let best = null, bd = 30;
    for(let o = 0; o < 2; o++) warpOf(o).forEach((p, i) => { const q = uvToScr(o * .5 + p[0] * .5, p[1]); const dd = Math.hypot(q[0] - sx, q[1] - sy); if(dd < bd){ bd = dd; best = [o, i]; } });
    if(best){ snapshot(); S.cornerOut = best[0]; S.cornerSel = best[1]; S.drag = { kind: 'corner', out: best[0], i: best[1] }; }
    return;
  }
  if(t === 'select'){
    const sel = S.sel && findShape(S.sel);
    if(sel){
      const h = handles(sel);
      const near = (p, r) => Math.hypot(p[0] - sx, p[1] - sy) < (r || 13);
      if(near(h.rot, 16)){ snapshot(); S.drag = { kind: 'rotate', x: sel, a0: Math.atan2(sy - h.c[1], sx - h.c[0]), orig: sel.s.pts.map(p => p.slice()), cPx: toPx(centroid(sel.s.pts)) }; return; }
      const vi = h.scr.findIndex(p => near(p, 11));
      if(vi >= 0){
        if(e.detail === 2 && sel.s.pts.length > 3){ snapshot(); sel.s.pts.splice(vi, 1); if(sel.s.type === 'quad') sel.s.type = 'poly'; push(); return; }
        snapshot(); S.vsel = vi; S.drag = { kind: 'vertex', x: sel, i: vi }; return;
      }
      const hi = h.sc.findIndex(p => near(p, 13));
      if(hi >= 0){ snapshot(); S.drag = { kind: 'scale', x: sel, hi, b: h.b, orig: sel.s.pts.map(p => p.slice()) }; return; }
      // double click on an edge inserts a vertex
      if(e.detail === 2){
        for(let i = 0; i < h.scr.length; i++){ const [d] = segDist([sx, sy], h.scr[i], h.scr[(i + 1) % h.scr.length]); if(d < 9 && sel.s.pts.length < MAXV){ snapshot(); const c = uvToContent(u, v, sel.out); sel.s.pts.splice(i + 1, 0, [c.x, c.y]); if(sel.s.type === 'quad') sel.s.type = 'poly'; push(); return; } }
      }
    }
    const hit = hitShape(sx, sy);
    if(hit){ S.sel = hit.s.id; S.vsel = -1; snapshot(); const c = uvToContent(u, v, hit.out); S.drag = { kind: 'move', x: hit, last: [c.x, c.y], moved: false }; buildSide(); return; }
    S.sel = null; S.vsel = -1; buildSide(); return;
  }
  if(u < 0 || u > 1 || v < 0 || v > 1) return;
  const c = uvToContent(u, v);
  if(t === 'pen' || t === 'path'){
    if(!S.draft || S.draft.tool !== t){ S.draft = { tool: t, out: c.out, pts: [] }; }
    const d = S.draft, p = t === 'pen' ? snap(d.out, uvToContent(u, v, d.out)) : uvToContent(u, v);
    if(t === 'pen' && d.pts.length >= 3){ const f = contentToScr(d.out, d.pts[0][0], d.pts[0][1]); if(Math.hypot(f[0] - sx, f[1] - sy) < 14){ finishDraft(); return; } }
    if(e.detail === 2 && d.pts.length >= (t === 'pen' ? 3 : 2)){ finishDraft(); return; }
    d.pts.push(t === 'path' ? [p.out, p.x, p.y] : [p.x, p.y]);
    if(t === 'pen' && d.pts.length >= MAXV) finishDraft();
    return;
  }
  if(t === 'free'){ S.draft = { tool: t, out: c.out, scr: [[sx, sy]] }; return; }
  if(t === 'rect' || t === 'ellipse' || t === 'polyn'){ const p = snap(c.out, c); S.drag = { kind: 'shape', out: c.out, a: [p.x, p.y], b: [p.x, p.y] }; return; }
});
ov.addEventListener('pointermove', e => {
  if(!FA) return;
  const [sx, sy] = evPos(e); S.mouse = [sx, sy]; S.altKey = e.altKey; S.shift = e.shiftKey;
  { const [u0, v0] = scrToUV(sx, sy); S.cursor = u0 >= 0 && u0 <= 1 && v0 >= 0 && v0 <= 1 ? (c0 => ({ out: c0.out, x: c0.x, y: c0.y }))(uvToContent(u0, v0, S.draft && S.draft.out !== undefined && S.draft.tool === 'pen' ? S.draft.out : undefined)) : null; }
  const d = S.drag;
  if(S.draft && S.draft.tool === 'free' && e.buttons){ S.draft.scr.push([sx, sy]); return; }
  if(!d){ S.hover = hitShape(sx, sy); return; }
  const [u, v] = scrToUV(sx, sy);
  if(d.kind === 'pan'){ S.panX = d.px + sx - d.sx; S.panY = d.py + sy - d.sy; layoutStage(); return; }
  if(d.kind === 'shape'){ const c = snap(d.out, uvToContent(u, v, d.out)); d.b = [c.x, c.y]; return; }
  if(d.kind === 'corner'){ const w = L.outputs[d.out].warp = warpOf(d.out).map(p => p.slice()); w[d.i] = [clamp((u - d.out * .5) / .5, -.5, 1.5), clamp(v, -.5, 1.5)]; push(); return; }
  const s = d.x && d.x.s; if(!s) return;
  if(d.kind === 'move'){
    const c = uvToContent(u, v, d.x.out), dx = c.x - d.last[0], dy = c.y - d.last[1]; d.last = [c.x, c.y];
    s.pts.forEach(p => { p[0] += dx; p[1] += dy; }); d.moved = true;
  } else if(d.kind === 'vertex'){
    const c = snap(d.x.out, uvToContent(u, v, d.x.out), { s, i: d.i }); s.pts[d.i] = [c.x, c.y];
  } else if(d.kind === 'scale'){
    // scale in screen space against the opposite handle, then map back
    const b = d.b, hi = d.hi, ax = hi === 0 || hi === 6 || hi === 7 ? b[2] : hi === 2 || hi === 3 || hi === 4 ? b[0] : (b[0] + b[2]) / 2, ay = hi <= 2 ? b[3] : hi >= 4 && hi <= 6 ? b[1] : (b[1] + b[3]) / 2;
    let kx = (hi === 1 || hi === 5) ? 1 : (sx - ax) / ((hi === 0 || hi === 6 || hi === 7 ? b[0] : b[2]) - ax || 1);
    let ky = (hi === 3 || hi === 7) ? 1 : (sy - ay) / ((hi <= 2 ? b[1] : b[3]) - ay || 1);
    if(e.shiftKey && hi % 2 === 0){ const k = Math.max(Math.abs(kx), Math.abs(ky)); kx = Math.sign(kx || 1) * k; ky = Math.sign(ky || 1) * k; }
    s.pts = d.orig.map(p => { const q = contentToScr(d.x.out, p[0], p[1]); const n = [ax + (q[0] - ax) * kx, ay + (q[1] - ay) * ky]; const uv = scrToUV(n[0], n[1]); const c = uvToContent(uv[0], uv[1], d.x.out); return [c.x, c.y]; });
  } else if(d.kind === 'rotate'){
    const hc = handles(d.x).c, a = Math.atan2(sy - hc[1], sx - hc[0]) - d.a0;
    const ang = e.shiftKey ? Math.round(a / (Math.PI / 12)) * Math.PI / 12 : a;
    const c = d.cPx, cs = Math.cos(ang), sn = Math.sin(ang);
    s.pts = d.orig.map(p => { const q = toPx(p), x = q[0] - c[0], y = q[1] - c[1]; return fromPx([c[0] + x * cs - y * sn, c[1] + x * sn + y * cs]); });
  }
  push();
});
ov.addEventListener('pointerup', e => {
  const d = S.drag; S.drag = null;
  if(S.draft && S.draft.tool === 'free'){
    const dr = S.draft; S.draft = null;
    if(dr.scr.length > 6){
      const px = dr.scr.map(p => { const uv = scrToUV(p[0], p[1]); const c = uvToContent(uv[0], uv[1], dr.out); return toPx([clamp(c.x, -.2, 1.2), clamp(c.y, -.2, 1.2)]); });
      const simp = simplifyClosed(px).map(fromPx);
      addShape(dr.out, simp, 'freehand');
    }
    return;
  }
  if(!d) return;
  if(d.kind === 'move' && !d.moved) undo.pop();
  if(d.kind === 'shape'){
    const [x0, y0] = d.a, [x1, y1] = d.b;
    const pa = toPx(d.a), pb = toPx(d.b);
    if(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) < 12) return;
    if(S.tool === 'rect'){
      let X1 = x1, Y1 = y1;
      if(e.shiftKey){ const w = Math.abs(pb[0] - pa[0]), h = Math.abs(pb[1] - pa[1]), k = Math.max(w, h); X1 = x0 + Math.sign(x1 - x0) * k / OUT_PX[0]; Y1 = y0 + Math.sign(y1 - y0) * k / OUT_PX[1]; }
      const a = [Math.min(x0, X1), Math.min(y0, Y1)], b = [Math.max(x0, X1), Math.max(y0, Y1)];
      addShape(d.out, [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], 'rect');
    } else if(S.tool === 'ellipse'){
      const c = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]; let rx = Math.abs(pb[0] - pa[0]) / 2, ry = Math.abs(pb[1] - pa[1]) / 2;
      if(e.shiftKey) rx = ry = Math.max(rx, ry);
      addShape(d.out, ellipsePts(c[0], c[1], rx, ry, MAXV).map(fromPx), e.shiftKey ? 'circle' : 'ellipse');
    } else {
      const r = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), a = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
      addShape(d.out, ellipsePts(pa[0], pa[1], r, r, clamp(S.polyN, 3, 24), a).map(fromPx), S.polyN + '-gon');
    }
  }
  if(d.kind === 'vertex' || d.kind === 'scale' || d.kind === 'rotate'){ const x = d.x; if(x.s.type === 'quad' && d.kind !== 'vertex') {} push(); buildSide(); }
});
ov.addEventListener('dblclick', () => { if(S.draft && S.draft.pts && S.draft.pts.length >= 3) finishDraft(); });
ov.addEventListener('wheel', e => {
  e.preventDefault();
  const [sx, sy] = evPos(e), g = stageSize();
  const z0 = S.zoom, z1 = clamp(z0 * (e.deltaY < 0 ? 1.15 : 1 / 1.15), .5, 8);
  // keep the point under the cursor fixed
  const ux = (sx - g.x0 - S.panX) / z0, uy = (sy - g.y0 - S.panY) / z0;
  S.zoom = z1; S.panX = sx - g.x0 - ux * z1; S.panY = sy - g.y0 - uy * z1; layoutStage();
}, { passive: false });
function finishDraft(){
  const d = S.draft; S.draft = null; if(!d) return;
  if(d.tool === 'pen' && d.pts.length >= 3) addShape(d.out, d.pts, 'pen');
  if(d.tool === 'path' && d.pts.length >= 2){
    snapshot();
    const path = d.pts.map(p => FA.mapUtil.toWall(p[0], p[1], p[2])).filter(Boolean).map(q => [+q[0].toFixed(3), +q[1].toFixed(3)]);
    L.stream = Object.assign({}, L.stream, { path, variant: 'river', mode: 'on' });
    push(); refreshTop(); toast('stream path set: a river of shapes follows it');
  }
}

// ------------------------------------------------------------------ keyboard
window.addEventListener('keydown', e => {
  if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.key !== 'Escape') return;
  const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  if(e.code === 'Space'){ S.space = true; e.preventDefault(); return; }
  if(ctrl && k === 'z'){ e.shiftKey ? doRedo() : doUndo(); e.preventDefault(); return; }
  if(ctrl && k === 'y'){ doRedo(); e.preventDefault(); return; }
  if(ctrl && k === 'd'){ duplicate(); e.preventDefault(); return; }
  if(ctrl && k === 's'){ saveLayout(); e.preventDefault(); return; }
  if(ctrl) return;
  const sel = S.sel && findShape(S.sel);
  if(e.key.startsWith('Arrow') && S.tool === 'corners' && S.cornerOut >= 0){
    const st = e.shiftKey ? 10 : 1, w = L.outputs[S.cornerOut].warp = warpOf(S.cornerOut).map(p => p.slice()), p = w[S.cornerSel];
    snapshot(); p[0] += (e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0) / OUT_PX[0]; p[1] += (e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0) / OUT_PX[1];
    push(); e.preventDefault(); return;
  }
  if(e.key.startsWith('Arrow') && sel){
    const st = e.shiftKey ? 10 : 1, dx = (e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0) / OUT_PX[0], dy = (e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0) / OUT_PX[1];
    snapshot();
    if(S.vsel >= 0 && sel.s.pts[S.vsel]){ sel.s.pts[S.vsel][0] += dx; sel.s.pts[S.vsel][1] += dy; } else sel.s.pts.forEach(p => { p[0] += dx; p[1] += dy; });
    push(); e.preventDefault(); return;
  }
  switch(k){
    case 'v': setProject(S.project === 'live' ? 'align' : 'live'); break;
    case 's': setTool('select'); break;
    case 'k': setTool(S.tool === 'corners' ? 'select' : 'corners'); break; case 'p': setTool('pen'); break; case 'f': setTool('free'); break; case 'r': setTool('rect'); break;
    case 'e': setTool('ellipse'); break; case 'g': setTool('polyn'); break; case 't': setTool('path'); break; case 'm': S.magnet = !S.magnet; buildTools(); toast('magnet ' + (S.magnet ? 'on' : 'off')); break;
    case 'delete': case 'backspace': del(); break;
    case 'escape': S.draft = null; S.drag = null; S.vsel = -1; break;
    case 'enter': if(S.draft) finishDraft(); break;
    case '0': S.zoom = 1; S.panX = S.panY = 0; layoutStage(); break;
    case '+': case '=': S.zoom = clamp(S.zoom * 1.2, .5, 8); layoutStage(); break;
    case '-': S.zoom = clamp(S.zoom / 1.2, .5, 8); layoutStage(); break;
    case 'h': if(sel){ snapshot(); sel.s.hidden = !sel.s.hidden; push(); buildSide(); } break;
    case 'o': if(sel){ L.solo = L.solo === sel.s.id ? null : sel.s.id; push(); buildSide(); } break;
    case 'tab': { const A = allShapes(); if(A.length){ const i = A.findIndex(x => x.s.id === S.sel); S.sel = A[(i + (e.shiftKey ? A.length - 1 : 1)) % A.length].s.id; S.vsel = -1; buildSide(); } e.preventDefault(); break; }
    case '1': case '2': case '3': case '4': case '5': case '6': if(sel){ setContent(sel.s, CONTENT_KEYS[+k - 1]); } else { S.newContent = CONTENT_KEYS[+k - 1]; S.contentPicked = true; buildSide(); } break;
  }
});
window.addEventListener('keyup', e => { if(e.code === 'Space') S.space = false; });
function duplicate(){ const sel = S.sel && findShape(S.sel); if(!sel) return; snapshot(); const c = JSON.parse(JSON.stringify(sel.s)); c.id = 'st' + Date.now().toString(36) + (uid++); c.name = sel.s.name + ' copy'; c.pts.forEach(p => { p[0] += .02; p[1] += .02; }); delete c.center; L.outputs[sel.out].shapes.push(c); S.sel = c.id; push(); buildSide(); }
function del(){ const sel = S.sel && findShape(S.sel); if(!sel) return; snapshot(); if(S.vsel >= 0 && sel.s.pts.length > 3){ sel.s.pts.splice(S.vsel, 1); S.vsel = -1; } else { const a = L.outputs[sel.out].shapes; a.splice(a.indexOf(sel.s), 1); S.sel = null; } push(); buildSide(); }

// ------------------------------------------------------------------ tools rail
const ICON = {
  select: '<path d="M5 3l14 8-6 2-3 6z"/>', pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><circle cx="5" cy="19" r="1"/>', free: '<path d="M3 15c3-8 6 4 9-3s6 5 9-2"/>',
  rect: '<rect x="4" y="6" width="16" height="12"/>', ellipse: '<ellipse cx="12" cy="12" rx="9" ry="6"/>', polyn: '<path d="M12 3l8 5v8l-8 5-8-5V8z"/>',
  path: '<path d="M3 18c4 0 4-12 9-12s5 12 9 12"/><path d="M18 15l3 3-3 3"/>', magnet: '<path d="M6 4v8a6 6 0 0012 0V4h-4v8a2 2 0 01-4 0V4z"/>',
  pan: '<path d="M12 3v18M3 12h18"/>', corners: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 010 12"/>', redo: '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 000 12"/>', fit: '<rect x="4" y="4" width="16" height="16"/><path d="M9 12h6M12 9v6"/>'
};
const TOOLS = [['select', 'Select', 'S'], ['corners', 'Corners', 'K'], ['pen', 'Pen', 'P'], ['free', 'Freehand', 'F'], ['rect', 'Rect', 'R'], ['ellipse', 'Ellipse', 'E'], ['polyn', 'Polygon', 'G'], ['path', 'Stream path', 'T'], ['pan', 'Pan', 'Space']];
function setTool(t){ const was = S.tool; S.tool = t; S.draft = null; buildTools();
  if(t === 'corners' && was !== 'corners'){ S.projPrev = S.project; setProject('grid'); toast('corner-pin: drag the 4 corners of each output; the projectors show the grid'); }
  if(t !== 'corners' && was === 'corners'){ S.cornerOut = S.cornerSel = -1; setProject(S.projPrev === 'grid' ? 'live' : S.projPrev); } ov.style.cursor = t === 'select' ? 'default' : t === 'pan' ? 'grab' : 'crosshair'; }
function buildTools(){
  const el = $('tools'); el.innerHTML = '';
  const mk = (id, label, key, on, fn) => { const b = document.createElement('button'); b.innerHTML = `<svg viewBox="0 0 24 24">${ICON[id] || ''}</svg>${label}<span class="key">${key || ''}</span>`; if(on) b.classList.add('on'); b.onclick = fn; el.appendChild(b); return b; };
  TOOLS.forEach(([id, label, key]) => mk(id, label, key, S.tool === id, () => setTool(id)));
  const n = document.createElement('input'); n.type = 'number'; n.min = 3; n.max = 24; n.value = S.polyN; n.title = 'polygon sides'; n.style.width = '62px'; n.onchange = () => { S.polyN = clamp(+n.value | 0, 3, 24); }; el.appendChild(n);
  mk('magnet', 'Magnet', 'M', S.magnet, () => { S.magnet = !S.magnet; buildTools(); });
  mk('undo', 'Undo', 'Ctrl Z', false, doUndo); mk('redo', 'Redo', 'Ctrl Y', false, doRedo);
  mk('fit', 'Fit', '0', false, () => { S.zoom = 1; S.panX = S.panY = 0; layoutStage(); });
}

// ------------------------------------------------------------------ side panel: content picker, locks, shape list
const CONTENT = {
  pattern: { name: 'Pattern window', desc: 'patterns seen through the shape' },
  'pattern+edge': { name: 'Window + edge', desc: 'pattern window with a neon running edge' },
  fx: { name: 'Shape FX', desc: 'shape-aware effects, picked per shape' },
  drawing: { name: 'Drawing', desc: 'a neon drawing lives inside' },
  black: { name: 'Black', desc: 'mask: nothing projected here' },
  surface: { name: 'Show surface', desc: 'the main show itself on a wall / ceiling: perspective-corrected, all its smooth transitions' }
};
const CONTENT_KEYS = ['pattern', 'pattern+edge', 'fx', 'drawing', 'black', 'surface'];
function setContent(s, c){
  snapshot(); s.content = c; if(c === 'black') s.mask = false;
  // a SHOW SURFACE is the show's room surface (js/mapping.js: fill 'show', 4 corners on a real rectangle, role main/side/ceiling)
  if(c === 'surface'){ s.fill = 'show'; s.surf = s.surf || 'main'; if(!s.pts || s.pts.length !== 4) toast('a show surface needs exactly 4 corners (R)'); }
  else if(s.fill === 'show'){ delete s.fill; delete s.surf; }
  push(); buildSide(); toast(s.name + ' -> ' + CONTENT[c].name); }
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function buildSide(){
  if(!L) return;
  const el = $('side'), sel = S.sel && findShape(S.sel), s = sel && sel.s;
  const cur = s ? (s.content || 'fx') : S.newContent;
  let h = `<div class="row"><button id="wallsShow" title="every 4-corner shape becomes a show surface (ceiling / main / side picked automatically) - the 3 screens play the show with all its smooth transitions">Walls &rarr; show</button></div>` +
    `<h3>${s ? 'Content of "' + esc(s.name) + '"' : 'Content for new shapes'}</h3><div class="cards">` +
    CONTENT_KEYS.map((k, i) => `<button class="card${cur === k ? ' on' : ''}" data-c="${k}"><b>${i + 1}. ${CONTENT[k].name}</b><span>${CONTENT[k].desc}</span></button>`).join('') + '</div>';
  if(s){
    const gens = (FA.GENS || []).map((g, i) => ({ g, i })).filter(x => !x.g.text && !x.g.world && !x.g.tex);
    if(cur === 'surface'){
      h += `<div class="row"><span class="lbl">role</span><select id="pSurf">${[['main', 'main wall'], ['side', 'side wall'], ['ceiling', 'ceiling']].map(([v, t]) => `<option value="${v}"${(s.surf || 'main') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
      h += `<div class="row"><span class="lbl" title="the real area's width / height (e.g. 4 m x 2.5 m = 1.6). Empty = estimated">real w / h</span><input id="pAsp" type="number" step="0.05" min="0.2" max="8" value="${s.aspect || ''}" placeholder="auto" style="width:70px"></div>`;
      h += `<div class="row"><span class="lbl" title="how the show plays across all show surfaces">surfaces</span><select id="pSMode">${[['auto', 'auto (director)'], ['same', '3 screens in sync'], ['pano', 'one mural around the corner'], ['mirror', 'mirror walls + sky ceiling'], ['one', 'raw projector picture']].map(([v, t]) => `<option value="${v}"${(L.surfMode || 'auto') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
    } else if(cur === 'pattern' || cur === 'pattern+edge'){
      h += `<div class="row"><span class="lbl">source</span><select id="pSrc">${[['', 'layout default (' + L.winSrc + ')'], ['mixed', 'Mixed'], ['own', 'Own pattern'], ['shared', 'Shared world']].map(([v, t]) => `<option value="${v}"${(s.winSrc || '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
      if(s.pts && s.pts.length === 4) h += `<div class="row"><span class="lbl" title="the real wall area's width / height (e.g. 4 m x 2.5 m = 1.6). Empty = estimated. Watch a round pattern (rings, mandala): adjust until circles are round">real w / h</span><input id="pAsp" type="number" step="0.05" min="0.2" max="8" value="${s.aspect || ''}" placeholder="auto" style="width:70px"></div>`;
      h += `<div class="row"><span class="lbl">pattern</span><select id="pGen"><option value="">auto (contrasting)</option>${gens.map(x => `<option value="${x.i}"${+s.winGen === x.i && s.winGen !== undefined && s.winGen !== '' ? ' selected' : ''}>${x.g.name}</option>`).join('')}</select></div>`;
    } else if(cur === 'fx'){
      const lib = (FA.SHAPEFX ? FA.SHAPEFX.LIB : []).filter(e => !e.manual);
      h += `<div class="row"><span class="lbl">effect</span><select id="pFx"><option value="">auto (director)</option>${lib.map(e => `<option value="${e.id}"${s.fxLock === e.id ? ' selected' : ''}>${e.id} (${e.g || e.cat})</option>`).join('')}</select></div>`;
    } else if(cur === 'drawing'){
      const lib = FA.STROKES && FA.STROKES.lib ? FA.STROKES.lib : [];
      h += `<div class="row"><span class="lbl">drawing</span><select id="pDr"><option value="">auto (suits the object)</option>${lib.map((d, i) => `<option value="${i}"${+s.drawing === i && s.drawing !== undefined ? ' selected' : ''}>${esc(d.name || d.id || ('#' + i))}</option>`).join('')}</select></div>`;
    }
    h += `<div class="row"><span class="lbl">monster role</span><select id="pMon">${[['', 'auto'], ['eyeL', 'eye L'], ['eyeR', 'eye R'], ['mouth', 'mouth'], ['teeth', 'teeth / jaw'], ['brow', 'brow'], ['nostril', 'nostril'], ['mark', 'ornament'], ['none', 'none']].map(([v, l]) => `<option value="${v}"${(s.monRole || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`;
    h += `<div class="row"><button id="pDup">Duplicate</button><button id="pDel">Delete</button><button id="pHide">${s.hidden ? 'Show' : 'Hide'}</button><button id="pSolo"${L.solo === s.id ? ' class="on"' : ''}>Solo</button></div>`;
  }
  h += `<h3>Shapes (${allShapes().length})</h3><div class="list">` + allShapes().map(({ s: x, out }) =>
    `<div class="it${x.id === S.sel ? ' sel' : ''}" data-id="${x.id}"><span class="ct">${out ? 'B' : 'A'} ${(x.content || 'fx').replace('pattern+edge', 'win+e').replace('pattern', 'window')}</span>
      <input value="${esc(x.name)}" data-name="${x.id}"><input value="${esc(x.group || '')}" data-group="${x.id}" style="max-width:70px" title="group">
      <button data-up="${x.id}" title="draw earlier">&uarr;</button><button data-down="${x.id}" title="draw later">&darr;</button>
      <button data-hide="${x.id}" title="hide">${x.hidden ? '&#9711;' : '&#9673;'}</button><button data-solo="${x.id}"${L.solo === x.id ? ' class="on"' : ''} title="solo">S</button></div>`).join('') + '</div>';
  h += `<h3>Keys</h3><div class="lbl" style="text-transform:none;line-height:1.6">S select &middot; V projectors align/live &middot; K corner-pin &middot; P pen &middot; F freehand &middot; R rect &middot; E ellipse &middot; G polygon &middot; T stream path<br>
    Shift = square / circle / 15&deg; &middot; Alt = no magnet &middot; dbl-click edge adds vertex, vertex removes it<br>arrows nudge 1 px (Shift 10) &middot; Ctrl Z / Y &middot; Ctrl D &middot; Del &middot; H hide &middot; O solo &middot; 1-5 content &middot; wheel zoom &middot; Space pan &middot; 0 fit</div>`;
  el.innerHTML = h;
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const c = b.dataset.c; if(s) setContent(s, c); else { S.newContent = c; S.contentPicked = true; buildSide(); } });
  const wb = el.querySelector('#wallsShow'); if(wb) wb.onclick = wallsToShow;
  const on = (id, f) => { const e = el.querySelector(id); if(e) e.onchange = () => { snapshot(); f(e.value); push(); buildSide(); }; };
  on('#pSrc', v => { if(v) s.winSrc = v; else delete s.winSrc; });
  on('#pGen', v => { if(v === '') delete s.winGen; else s.winGen = +v; });
  on('#pAsp', v => { if(+v > 0) s.aspect = +v; else delete s.aspect; });
  on('#pSurf', v => { s.surf = v; s.surfManual = true; });
  on('#pSMode', v => { L.surfMode = v; });   // real wall proportions -> undistorted pattern (js/mapping.js surfAspect)
  on('#pFx', v => { if(v) s.fxLock = v; else delete s.fxLock; });
  on('#pDr', v => { if(v === '') delete s.drawing; else s.drawing = +v; });
  on('#pMon', v => { if(v) s.monRole = v; else delete s.monRole; });
  const cl = (id, f) => { const e = el.querySelector(id); if(e) e.onclick = f; };
  cl('#pDup', duplicate); cl('#pDel', del);
  cl('#pHide', () => { snapshot(); s.hidden = !s.hidden; push(); buildSide(); });
  cl('#pSolo', () => { L.solo = L.solo === s.id ? null : s.id; push(); buildSide(); });
  el.querySelectorAll('.it').forEach(d => d.onclick = ev => { if(ev.target.tagName === 'INPUT' || ev.target.tagName === 'BUTTON') return; S.sel = d.dataset.id; S.vsel = -1; buildSide(); });
  el.querySelectorAll('[data-name]').forEach(i => i.onchange = () => { const x = findShape(i.dataset.name); if(x){ snapshot(); x.s.name = i.value; push(); buildSide(); } });
  el.querySelectorAll('[data-group]').forEach(i => i.onchange = () => { const x = findShape(i.dataset.group); if(x){ snapshot(); x.s.group = i.value || 'studio'; push(); } });
  const mv = (id, d) => { const x = findShape(id); if(!x) return; const a = L.outputs[x.out].shapes, i = a.indexOf(x.s), j = i + d; if(j < 0 || j >= a.length) return; snapshot(); a.splice(i, 1); a.splice(j, 0, x.s); push(); buildSide(); };
  el.querySelectorAll('[data-up]').forEach(b => b.onclick = () => mv(b.dataset.up, -1));
  el.querySelectorAll('[data-down]').forEach(b => b.onclick = () => mv(b.dataset.down, 1));
  el.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => { const x = findShape(b.dataset.hide); if(x){ snapshot(); x.s.hidden = !x.s.hidden; push(); buildSide(); } });
  el.querySelectorAll('[data-solo]').forEach(b => b.onclick = () => { L.solo = L.solo === b.dataset.solo ? null : b.dataset.solo; push(); buildSide(); });
}

// ------------------------------------------------------------------ top bar
function refreshTop(){
  const set = (seg, attr, val) => document.querySelectorAll(`#${seg} button`).forEach(b => b.classList.toggle('on', b.dataset[attr] === val));
  set('modeSeg', 'mode', MODE); set('viewSeg', 'view', S.view); set('projSeg', 'proj', S.project);
  if(L){ set('wallSeg', 'wall', L.wall === 'dim' ? 'dim' : L.wall === 'full' ? 'full' : 'black'); set('srcSeg', 'src', L.winSrc || 'mixed'); set('streamSeg', 'stream', (L.stream && L.stream.mode) || 'auto');
    set('monSeg', 'mon', L.monster || 'auto');
    $('streamVar').value = (L.stream && L.stream.variant) || 'ring'; $('streamKind').value = (L.stream && L.stream.kind) || 'geo'; }
  $('ctrl').classList.toggle('on', S.ctrl);
  const names = Object.keys(layouts()); $('layLoad').innerHTML = '<option value="">Load...</option>' + names.map(n => `<option>${esc(n)}</option>`).join('');
}
document.querySelectorAll('#modeSeg button').forEach(b => b.onclick = () => { if(b.dataset.mode !== MODE) location.search = b.dataset.mode === 'live' ? '?mode=live' : ''; });
document.querySelectorAll('#viewSeg button').forEach(b => b.onclick = () => { S.view = b.dataset.view; if(FA && FA.sim) FA.sim.flat = S.view === 'flat'; ov.style.pointerEvents = S.view === '3d' || S.ctrl ? 'none' : 'auto'; refreshTop(); });
document.querySelectorAll('#wallSeg button').forEach(b => b.onclick = () => { if(!L) return; snapshot(); L.wall = b.dataset.wall; L.wallDim = .22; push(); refreshTop(); });
document.querySelectorAll('#srcSeg button').forEach(b => b.onclick = () => { if(!L) return; snapshot(); L.winSrc = b.dataset.src; push(); refreshTop(); buildSide(); });
document.querySelectorAll('#streamSeg button').forEach(b => b.onclick = () => { if(!L) return; L.stream = Object.assign({}, L.stream, { mode: b.dataset.stream }); push(); refreshTop(); });
$('streamVar').onchange = () => { L.stream = Object.assign({}, L.stream, { variant: $('streamVar').value }); if(L.stream.variant === 'river' && !(L.stream.path && L.stream.path.length > 1)) toast('draw the river with the Stream path tool (T)'); push(); };
document.querySelectorAll('#monSeg button').forEach(b => b.onclick = () => { if(!L) return; L.monster = b.dataset.mon; push(); refreshTop(); toast(L.monster === 'on' ? 'MONSTER FACE' : 'monster: ' + L.monster); });
$('streamKind').onchange = () => { L.stream = Object.assign({}, L.stream, { kind: $('streamKind').value }); push(); };
$('ctrl').onclick = () => { S.ctrl = !S.ctrl; if(fw) hideShowUi(!S.ctrl); ov.style.pointerEvents = S.ctrl ? 'none' : 'auto'; refreshTop(); toast(S.ctrl ? 'show controls visible: drawing paused (click again to draw)' : 'drawing'); };
// layouts
function layouts(){ try { return JSON.parse(localStorage.getItem(LS_LAYOUTS) || '{}'); } catch(e){ return {}; } }
function saveLayout(){ const n = ($('layName').value || '').trim() || 'layout ' + new Date().toLocaleString(); const all = layouts(); all[n] = clean(L); try { localStorage.setItem(LS_LAYOUTS, JSON.stringify(all)); } catch(e){} $('layName').value = n; refreshTop(); toast('saved "' + n + '"'); }
$('laySave').onclick = saveLayout;
$('layLoad').onchange = () => { const n = $('layLoad').value; if(!n) return; const m = layouts()[n]; if(m){ snapshot(); L = Object.assign(L, clean(m)); S.sel = null; push(); buildSide(); refreshTop(); $('layName').value = n; toast('loaded "' + n + '"'); } };
$('layDown').onclick = () => { const b = new Blob([JSON.stringify(clean(L), null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (($('layName').value || 'studio-layout').replace(/[^\w-]+/g, '_')) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
$('layUp').onclick = () => $('layFile').click();
$('layFile').onchange = () => { const f = $('layFile').files[0]; if(!f) return; f.text().then(t => { snapshot(); const m = JSON.parse(t); L.outputs = m.outputs || L.outputs; ['wall', 'wallDim', 'winSrc', 'stream'].forEach(k => { if(m[k] !== undefined) L[k] = m[k]; }); S.sel = null; push(); buildSide(); refreshTop(); toast('layout loaded'); }).catch(e => toast('bad JSON: ' + e.message)); $('layFile').value = ''; };
// export to the main show: keep the show's own room model and corner-pins, replace the shapes + studio settings, notify running windows
$('export').onclick = () => {
  let show = null; try { show = JSON.parse(localStorage.getItem('aeiou-mapping') || 'null'); } catch(e){}
  show = show || { version: 1, split: 2, outputs: [{ warp: [[0, 0], [1, 0], [1, 1], [0, 1]], shapes: [] }, { warp: [[0, 0], [1, 0], [1, 1], [0, 1]], shapes: [] }] };
  const src = clean(L);
  const out = Object.assign({}, show, { wall: src.wall, wallDim: src.wallDim, winSrc: src.winSrc, stream: src.stream, monster: src.monster, surfMode: src.surfMode || show.surfMode, shapeFx: true, solo: null,
    outputs: src.outputs.map((o, i) => ({ warp: (MODE === 'live' ? o.warp : (show.outputs && show.outputs[i] && show.outputs[i].warp)) || o.warp, shapes: o.shapes.map(s => Object.assign({}, s, { hidden: undefined })) })) });
  if(MODE === 'sim') delete out.simRev;
  try { localStorage.setItem('aeiou-mapping', JSON.stringify(out)); } catch(e){ toast('could not save: ' + e.message); return; }
  try { const bc = new BroadcastChannel('aeiou-vj'); bc.postMessage({ type: 'mapping', rev: Date.now(), data: out, sim: false }); bc.close(); } catch(e){}
  toast('exported to the show (' + out.outputs.reduce((a, o) => a + o.shapes.length, 0) + ' shapes)');
};

// ------------------------------------------------------------------ projectors: ALIGN / GRID / LIVE views on the output windows
function setProject(m){ S.project = m; sendAlign(true); refreshTop(); toast('projectors: ' + m.toUpperCase()); }
let alignSig = '';
function sendAlign(force){
  if(!chan || !L) return;
  if(S.project === 'live'){ if(force || alignSig !== 'live'){ alignSig = 'live'; chan.postMessage({ type: 'align', mode: 'live' }); } return; }
  const d = S.draft && S.draft.tool === 'pen' ? { out: S.draft.out, pts: S.draft.pts } : null;
  const msg = { type: 'align', mode: S.project, sel: S.sel, vsel: S.vsel, draft: d, cursor: S.cursor, cornerOut: S.cornerOut, cornerSel: S.cornerSel,
    outputs: L.outputs.map(o => ({ warp: o.warp || [[0, 0], [1, 0], [1, 1], [0, 1]], shapes: o.shapes.filter(s => !s.hidden).map(s => ({ id: s.id, pts: s.pts })) })) };
  const sig = JSON.stringify(msg);
  if(!force && sig === alignSig && performance.now() - (sendAlign.t || 0) < 1000) return;    // unchanged: heartbeat once a second
  alignSig = sig; sendAlign.t = performance.now();
  chan.postMessage(msg);
}
(function alignLoop(){ requestAnimationFrame(alignLoop); sendAlign(false); })();
window.addEventListener('beforeunload', () => { try { chan && chan.postMessage({ type: 'align', mode: 'live' }); } catch(e){} });
document.querySelectorAll('#projSeg button').forEach(b => b.onclick = () => setProject(b.dataset.proj));
// open the two output windows on the projectors (Window Management API when available)
$('toScreens').onclick = async () => {
  const urls = [0, 1].map(i => 'index.html?output=1&role=' + (i ? 'right' : 'left') + '&map=' + i);
  let screens = [];
  if('getScreenDetails' in window){ try { const sd = await window.getScreenDetails(); screens = sd.screens.filter(s => s !== sd.currentScreen).sort((a, b) => a.left - b.left); } catch(e){ toast('screen access denied: windows open normally, drag them to the projectors'); } }
  urls.forEach((u, i) => { const s = screens[i]; const w = window.open(u, 'aeiou-proj-' + i, s ? `popup=yes,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}` : `popup=yes,left=${80 + i * 520},top=80,width=480,height=270`); if(!w) toast('popup blocked: allow popups for this site'); });
  alert('Projector windows opened' + (screens.length ? ' on ' + screens.length + ' screen(s)' : '') + '.\n\nBrowsers only allow fullscreen after a click: click ONCE inside each projector window (it goes fullscreen), then come back to the Studio.\n\n' + (screens.length < 2 ? 'If a window is not on its projector yet, drag it there first, then click it.' : ''));
  setProject('align');
};
// ------------------------------------------------------------------ overlay drawing
function draw(){
  requestAnimationFrame(draw);
  const g = layoutStage();
  const dpr = ov.width / g.W;
  ox.setTransform(dpr, 0, 0, dpr, 0, 0);
  ox.clearRect(0, 0, g.W, g.H);
  if(!FA || !L){ ox.fillStyle = '#9a9ab0'; ox.font = '20px system-ui'; ox.fillText('starting the show...', 24, 40); return; }
  if(S.ctrl) return;
  if(S.view === '3d'){ ox.fillStyle = 'rgba(0,0,0,.6)'; ox.fillRect(12, 12, 430, 30); ox.fillStyle = '#3dffb1'; ox.font = '600 14px system-ui'; ox.fillText('3D room preview: drag to orbit. Switch to Outputs to draw.', 22, 32); return; }
  // output frames
  for(let o = 0; o < 2; o++){
    const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(p => contentToScr(o, p[0], p[1]));
    ox.strokeStyle = 'rgba(255,255,255,.18)'; ox.setLineDash([6, 6]); ox.lineWidth = 1; ox.beginPath(); c.forEach((p, i) => i ? ox.lineTo(p[0], p[1]) : ox.moveTo(p[0], p[1])); ox.closePath(); ox.stroke(); ox.setLineDash([]);
    ox.fillStyle = 'rgba(255,255,255,.35)'; ox.font = '12px system-ui'; ox.fillText(o ? 'OUTPUT B' : 'OUTPUT A', c[0][0] + 8, c[0][1] + 16);
  }
  // stream path
  const sp = L.stream && L.stream.path;
  if(sp && sp.length > 1){
    ox.strokeStyle = '#ff3d9a'; ox.lineWidth = 2; ox.setLineDash([10, 6]);
    let prev = null;
    sp.forEach(q => { const hits = FA.mapUtil.fromWall(q[0], q[1]); const h = hits[0]; if(!h){ prev = null; return; } const p = contentToScr(h.out, h.cx, h.cy); if(prev && prev.out === h.out){ ox.beginPath(); ox.moveTo(prev.p[0], prev.p[1]); ox.lineTo(p[0], p[1]); ox.stroke(); } prev = { out: h.out, p }; });
    ox.setLineDash([]);
  }
  // shapes
  for(const x of allShapes()){
    const s = x.s, sel = s.id === S.sel, hov = S.hover && S.hover.s === s;
    const pts = s.pts.map(p => contentToScr(x.out, p[0], p[1]));
    ox.beginPath(); pts.forEach((p, i) => i ? ox.lineTo(p[0], p[1]) : ox.moveTo(p[0], p[1])); ox.closePath();
    ox.lineWidth = sel ? 2.5 : 1.2; ox.strokeStyle = sel ? '#3dffb1' : hov ? 'rgba(61,255,177,.7)' : s.hidden ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.55)';
    if(s.hidden) ox.setLineDash([3, 5]);
    ox.stroke(); ox.setLineDash([]);
    if(sel || hov){
      const b = bbox(pts);
      ox.font = '600 13px system-ui'; const lab = s.name + '  ·  ' + CONTENT[s.content || 'fx'].name; const w = ox.measureText(lab).width;
      ox.fillStyle = 'rgba(0,0,0,.75)'; ox.fillRect(b[0], b[1] - 24, w + 12, 20); ox.fillStyle = sel ? '#3dffb1' : '#fff'; ox.fillText(lab, b[0] + 6, b[1] - 9);
    }
  }
  if(S.tool === 'corners'){
    for(let o = 0; o < 2; o++){ const w = warpOf(o), pts = w.map(p => uvToScr(o * .5 + p[0] * .5, p[1]));
      ox.strokeStyle = '#ffd23d'; ox.lineWidth = 2; ox.beginPath(); pts.forEach((p, i) => i ? ox.lineTo(p[0], p[1]) : ox.moveTo(p[0], p[1])); ox.closePath(); ox.stroke();
      pts.forEach((p, i) => { const sel = S.cornerOut === o && S.cornerSel === i; ox.fillStyle = sel ? '#ffd23d' : '#3dffb1'; ox.beginPath(); ox.arc(p[0], p[1], sel ? 16 : 12, 0, 7); ox.fill(); ox.fillStyle = '#000'; ox.font = 'bold 13px system-ui'; ox.textAlign = 'center'; ox.fillText(String(i + 1), p[0], p[1] + 5); ox.textAlign = 'left'; }); }
  }
  const sel = S.sel && findShape(S.sel);
  if(sel && S.tool === 'select'){
    const h = handles(sel);
    ox.strokeStyle = 'rgba(61,255,177,.5)'; ox.setLineDash([4, 4]); ox.strokeRect(h.b[0], h.b[1], h.b[2] - h.b[0], h.b[3] - h.b[1]); ox.setLineDash([]);
    ox.beginPath(); ox.moveTo((h.b[0] + h.b[2]) / 2, h.b[1]); ox.lineTo(h.rot[0], h.rot[1]); ox.stroke();
    h.sc.forEach(p => { ox.fillStyle = '#0b0b12'; ox.strokeStyle = '#3dffb1'; ox.lineWidth = 2; ox.beginPath(); ox.arc(p[0], p[1], 7, 0, 7); ox.fill(); ox.stroke(); });
    ox.fillStyle = '#ffd23d'; ox.beginPath(); ox.arc(h.rot[0], h.rot[1], 9, 0, 7); ox.fill();
    h.scr.forEach((p, i) => { ox.fillStyle = i === S.vsel ? '#ff3d9a' : '#fff'; ox.fillRect(p[0] - 5, p[1] - 5, 10, 10); ox.strokeStyle = '#000'; ox.lineWidth = 1; ox.strokeRect(p[0] - 5, p[1] - 5, 10, 10); });
  }
  // drafts
  const d = S.draft;
  if(d){
    ox.strokeStyle = d.tool === 'path' ? '#ff3d9a' : '#ffd23d'; ox.lineWidth = 2;
    ox.beginPath();
    if(d.tool === 'free') d.scr.forEach((p, i) => i ? ox.lineTo(p[0], p[1]) : ox.moveTo(p[0], p[1]));
    else { d.pts.forEach((p, i) => { const q = d.tool === 'path' ? contentToScr(p[0], p[1], p[2]) : contentToScr(d.out, p[0], p[1]); i ? ox.lineTo(q[0], q[1]) : ox.moveTo(q[0], q[1]); }); if(S.mouse) ox.lineTo(S.mouse[0], S.mouse[1]); }
    ox.stroke();
    if(d.tool === 'pen' && d.pts.length){ const f = contentToScr(d.out, d.pts[0][0], d.pts[0][1]); ox.strokeStyle = '#3dffb1'; ox.beginPath(); ox.arc(f[0], f[1], 10, 0, 7); ox.stroke(); }
  }
  const dr = S.drag;
  if(dr && dr.kind === 'shape'){
    const a = contentToScr(dr.out, dr.a[0], dr.a[1]), b = contentToScr(dr.out, dr.b[0], dr.b[1]);
    ox.strokeStyle = '#ffd23d'; ox.setLineDash([6, 4]); ox.lineWidth = 2;
    if(S.tool === 'rect') ox.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    else if(S.tool === 'ellipse'){ ox.beginPath(); ox.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7); ox.stroke(); }
    else { ox.beginPath(); ox.arc(a[0], a[1], Math.hypot(b[0] - a[0], b[1] - a[1]), 0, 7); ox.stroke(); }
    ox.setLineDash([]);
  }
  if(S.mouse && S.tool !== 'select'){ ox.strokeStyle = 'rgba(255,210,61,.9)'; ox.lineWidth = 1; ox.beginPath(); ox.moveTo(S.mouse[0] - 16, S.mouse[1]); ox.lineTo(S.mouse[0] + 16, S.mouse[1]); ox.moveTo(S.mouse[0], S.mouse[1] - 16); ox.lineTo(S.mouse[0], S.mouse[1] + 16); ox.stroke(); }
}
requestAnimationFrame(draw);
setInterval(() => {
  if(!fw || !fw.__aeiou) return;
  const p = fw.__aeiou.perf || {}, sfx = FA && FA.SHAPEFX ? FA.SHAPEFX.SD.out : null;
  $('status').innerHTML = `<span>mode <b>${MODE === 'sim' ? 'Simulator' : 'LIVE'}</b></span><span>tool <b>${S.tool}</b></span><span>shapes <b>${allShapes().length}</b></span>` +
    `<span>fps <b>${p.fps ? p.fps.toFixed(0) : '-'}</b></span><span>zoom <b>${S.zoom.toFixed(2)}</b></span>` + (sfx ? `<span>palette <b>${sfx.pal}</b></span><span>stream <b>${sfx.stream ? sfx.stream.v + '/' + sfx.stream.k : 'off'}</b></span>` : '') +
    `<span>${MODE === 'sim' ? 'workspace saved separately; Export sends it to the show' : 'edits are live on the projectors'}</span>`;
}, 500);
let toastT = 0;
function toast(t){ const el = $('toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { el.style.display = 'none'; }, 2200); }
window.addEventListener('resize', layoutStage);
buildTools(); refreshTop();
window.__studio = { S, get L(){ return L; }, addShape, simplifyClosed, setTool, toast, push, uvToScr, contentToScr, finishDraft, setContent, findShape, allShapes };
})();
