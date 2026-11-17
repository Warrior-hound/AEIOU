// aeiou visualizer - SHAPE CLASSIFIER for projection mapping
// From each mapped polygon (outer + optional hole), its tag/name and the room model, compute geometry
// metrics in METRES on the unrolled walls and classify it, so effects can be chosen per shape.
//   classes: STRIP FRAME PANEL_TALL PANEL_WIDE SQUARE ROUND IRREGULAR LARGE ACCENT
//   kinds (semantic object): door window pane table shelf pillar round wall edge ''
// User tags override the inference; an explicit s.cls (editor dropdown) overrides everything.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const CLASSES = ['STRIP', 'FRAME', 'PANEL_TALL', 'PANEL_WIDE', 'SQUARE', 'ROUND', 'IRREGULAR', 'LARGE', 'ACCENT'];
const CLASS_LABEL = { STRIP: 'strip / trim', FRAME: 'frame (outline)', PANEL_TALL: 'tall panel', PANEL_WIDE: 'wide panel', SQUARE: 'square panel',
  ROUND: 'round', IRREGULAR: 'triangle / irregular', LARGE: 'large surface', ACCENT: 'small accent' };
const KINDS = ['', 'door', 'window', 'pane', 'table', 'shelf', 'pillar', 'round', 'wall', 'edge'];
// tag -> forced class / kind
const TAG_RULES = {
  trim: { kind: 'edge', cls: 'STRIP' }, doorframe: { kind: 'door', cls: 'FRAME' }, door: { kind: 'door' }, window: { kind: 'window' },
  pane: { kind: 'pane' }, table: { kind: 'table', horiz: true }, floor: { kind: 'wall', cls: 'LARGE', horiz: true }, wall: { kind: 'wall', cls: 'LARGE' },
  shelf: { kind: 'shelf', cls: 'STRIP' }, pillar: { kind: 'pillar' }, round: { kind: 'round', cls: 'ROUND' }, clock: { kind: 'round', cls: 'ROUND' },
  mirror: { kind: 'round' }
};

const area = p => { let a = 0; for(let i = 0; i < p.length; i++){ const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
const perim = p => { let L = 0; for(let i = 0; i < p.length; i++){ const q = p[i], r = p[(i + 1) % p.length]; L += Math.hypot(r[0] - q[0], r[1] - q[1]); } return L; };
function hull(pts){
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if(p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for(const q of p){ while(lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for(let i = p.length - 1; i >= 0; i--){ const q = p[i]; while(up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// number of real corners (turning angle > 25 deg), ignoring near-collinear points
function corners(p){
  let n = 0;
  for(let i = 0; i < p.length; i++){
    const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    const lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
    if(lu < 1e-6 || lv < 1e-6) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv))));
    if(ang > 25 * Math.PI / 180) n++;
  }
  return n;
}

// shapes: [{ s, oi }], toWall(oi, [cx, cy]) -> [s_m, y_m] (unrolled wall metres) or null
function analyze(list, toWall, outAspect){
  const res = {};
  const asp = outAspect || 16 / 9;
  for(const { s, oi } of list){
    const W = p => toWall(oi, p) || [p[0] * asp * 3 + oi * 6, (1 - p[1]) * 3];   // fallback: 3 m tall outputs
    const P = s.pts.map(W), H = s.hole && s.hole.length >= 3 ? s.hole.map(W) : null;
    const aO = Math.abs(area(P)), aH = H ? Math.abs(area(H)) : 0, A0 = Math.max(1e-6, aO - aH);
    const per = perim(P) + (H ? perim(H) : 0);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    P.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    const w = Math.max(1e-4, x1 - x0), h = Math.max(1e-4, y1 - y0);
    const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cy = P.reduce((a, q) => a + q[1], 0) / P.length;
    const rad = P.map(q => Math.hypot(q[0] - cx, q[1] - cy)), rm = rad.reduce((a, b) => a + b, 0) / rad.length;
    const rcv = Math.sqrt(rad.reduce((a, r) => a + (r - rm) * (r - rm), 0) / rad.length) / Math.max(rm, 1e-6);
    const hA = Math.abs(area(hull(P)));
    const m = {
      area: A0, outerArea: aO, perim: per, w, h, aspect: w / h, orient: w >= h ? 'horizontal' : 'vertical',
      thinness: 4 * Math.PI * aO / Math.max(1e-9, perim(P) * perim(P)),            // 1 = circle, .785 = square, -> 0 = strip
      thick: H ? 2 * A0 / Math.max(1e-6, per) * 2 : 2 * A0 / Math.max(1e-6, per),    // ~bar width (strips / frame bars)
      convexity: aO / Math.max(1e-9, hA), corners: corners(P), nv: P.length, roundCV: rcv,
      frame: !!H, holeFrac: H ? aH / Math.max(1e-6, aO) : 0,
      cx, cy, bottom: y0, top: y1, s0: x0, s1: x1, out: oi
    };
    const tagR = TAG_RULES[s.tag] || {};
    // ---- inference
    let cls;
    const longSide = Math.max(w, h), shortSide = Math.min(w, h);
    const isStrip = !m.frame && (m.thick < .14 && longSide / Math.max(shortSide, 1e-4) > 3.5 || longSide / Math.max(shortSide, 1e-4) > 9);
    const isRound = m.nv >= 7 && m.roundCV < .13 && m.convexity > .9;
    if(m.frame || (m.thinness < .25 && m.convexity < .6 && m.thick < .16)) cls = 'FRAME';      // outline with a hole, or a U-shaped trim
    else if(isStrip) cls = 'STRIP';
    else if(isRound) cls = 'ROUND';
    else if(m.area > 2.2) cls = 'LARGE';
    else if(m.area < .06) cls = 'ACCENT';
    else if(m.corners === 3 || m.convexity < .86 || (m.corners >= 5 && !isRound) || m.corners < 3) cls = 'IRREGULAR';
    else if(m.aspect > .8 && m.aspect < 1.25) cls = 'SQUARE';
    else cls = m.aspect <= .8 ? 'PANEL_TALL' : 'PANEL_WIDE';
    if(tagR.cls) cls = tagR.cls;
    if(s.tag === 'window' && !m.frame && !tagR.cls) cls = m.aspect <= .8 ? 'PANEL_TALL' : m.aspect >= 1.25 ? 'PANEL_WIDE' : 'SQUARE';
    if(s.tag === 'pillar' && cls !== 'STRIP') cls = m.aspect < .5 ? 'STRIP' : 'PANEL_TALL';
    const auto = cls;
    if(s.cls && CLASSES.indexOf(s.cls) >= 0) cls = s.cls;
    // ---- semantic kind
    let kind = tagR.kind || '';
    if(!kind){
      if(cls === 'PANEL_TALL' && m.bottom < .15 && h > 1.6) kind = 'door';
      else if(cls === 'ROUND') kind = 'round';
      else if(cls === 'STRIP' && m.orient === 'vertical' && h > 1.8) kind = 'pillar';
      else if(cls === 'STRIP' && m.orient === 'horizontal' && m.bottom > .5) kind = 'shelf';
      else if(cls === 'STRIP') kind = 'edge';
      else if(cls === 'LARGE') kind = 'wall';
    }
    if(s.tag === 'window' && m.frame) kind = 'window';
    res[s.id] = { id: s.id, cls, auto, kind, horiz: !!tagR.horiz, m, edge: cls === 'STRIP' || cls === 'FRAME', tri: m.corners === 3,
                  name: s.name, group: s.group || 'default', out: oi, nb: [], parent: null, children: [] };
  }
  // ---- neighbours (gap < 0.3 m on the unrolled walls) + containment (pane inside window frame)
  const ids = Object.keys(res);
  for(let i = 0; i < ids.length; i++) for(let j = i + 1; j < ids.length; j++){
    const a = res[ids[i]], b = res[ids[j]], ma = a.m, mb = b.m;
    const gx = Math.max(0, Math.max(ma.s0, mb.s0) - Math.min(ma.s1, mb.s1)), gy = Math.max(0, Math.max(ma.bottom, mb.bottom) - Math.min(ma.top, mb.top));
    if(Math.hypot(gx, gy) < .3){ a.nb.push(b.id); b.nb.push(a.id); }
    const inside = (p, q) => p.s0 >= q.s0 - .02 && p.s1 <= q.s1 + .02 && p.bottom >= q.bottom - .02 && p.top <= q.top + .02 && p.area < (q.outerArea || q.area) * .9;
    if(inside(ma, mb) && b.edge){ a.parent = b.id; b.children.push(a.id); }
    else if(inside(mb, ma) && a.edge){ b.parent = a.id; a.children.push(b.id); }
  }
  // panes inside a window frame inherit the window kind; a panel inside a door frame is the door
  for(const id of ids){
    const r = res[id];
    if(r.parent && !r.kind){ const p = res[r.parent]; if(p.kind === 'window') r.kind = 'pane'; else if(p.kind === 'door') r.kind = 'door'; }
  }
  return res;
}

A.SHAPECLASS = { CLASSES, CLASS_LABEL, KINDS, TAG_RULES, analyze };
})();
