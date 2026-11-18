// aeiou visualizer - simulated room geometry + projectors + auto-generated mapping.
// Shared by the browser simulator (index.html?sim / sim.html) and tools/make-sim-mapping.js (Node).
// Units: metres. Wall A = plane z=0 (projector A), wall B = plane x=0 (projector B).
(function(root){
const R = {};

const WALL = [.78, .77, .75], TRIM = [.93, .93, .92], WOOD = [.7, .6, .5], GLASS = [.5, .52, .55], DARK = [.1, .1, .11];
R.boxes = [
  { n: 'floor', min: [0, -.05, 0], max: [6, 0, 5], alb: DARK },
  { n: 'wallA', min: [0, 0, -.1], max: [6, 3, 0], alb: WALL },
  { n: 'wallB', min: [-.1, 0, 0], max: [0, 3, 5], alb: WALL },
  // door on wall A
  { n: 'doorJambL', min: [.91, 0, 0], max: [1.0, 2.19, .03], alb: TRIM },
  { n: 'doorJambR', min: [1.9, 0, 0], max: [1.99, 2.19, .03], alb: TRIM },
  { n: 'doorHead', min: [.91, 2.1, 0], max: [1.99, 2.19, .03], alb: TRIM },
  { n: 'door', min: [1.0, 0, 0], max: [1.9, 2.1, .008], alb: WOOD },
  // window on wall A
  { n: 'winAL', min: [3.32, .92, 0], max: [3.4, 2.18, .03], alb: TRIM },
  { n: 'winAR', min: [5.0, .92, 0], max: [5.08, 2.18, .03], alb: TRIM },
  { n: 'winAT', min: [3.32, 2.1, 0], max: [5.08, 2.18, .03], alb: TRIM },
  { n: 'winAB', min: [3.32, .92, 0], max: [5.08, 1.0, .03], alb: TRIM },
  { n: 'sillA', min: [3.27, .87, 0], max: [5.13, .92, .06], alb: TRIM },
  { n: 'paneA1', min: [3.4, 1.0, 0], max: [4.18, 2.1, .006], alb: GLASS },
  { n: 'paneA2', min: [4.22, 1.0, 0], max: [5.0, 2.1, .006], alb: GLASS },
  { n: 'mullA', min: [4.18, 1.0, 0], max: [4.22, 2.1, .02], alb: TRIM },
  // window on wall B
  { n: 'winBn', min: [0, 1.02, 2.52], max: [.03, 2.08, 2.6], alb: TRIM },
  { n: 'winBf', min: [0, 1.02, 3.8], max: [.03, 2.08, 3.88], alb: TRIM },
  { n: 'winBt', min: [0, 2.0, 2.52], max: [.03, 2.08, 3.88], alb: TRIM },
  { n: 'winBb', min: [0, 1.02, 2.52], max: [.03, 1.1, 3.88], alb: TRIM },
  { n: 'paneB', min: [0, 1.1, 2.6], max: [.006, 2.0, 3.8], alb: GLASS },
  // table in front of wall B
  { n: 'tableTop', min: [.5, .70, .9], max: [1.3, .75, 2.1], alb: [.62, .6, .58] },
  { n: 'leg1', min: [.55, 0, .95], max: [.6, .7, 1.0], alb: DARK },
  { n: 'leg2', min: [1.2, 0, .95], max: [1.25, .7, 1.0], alb: DARK },
  { n: 'leg3', min: [.55, 0, 2.0], max: [.6, .7, 2.05], alb: DARK },
  { n: 'leg4', min: [1.2, 0, 2.0], max: [1.25, .7, 2.05], alb: DARK },
  // shelf on wall B (above the table)
  { n: 'shelf', min: [0, 1.48, .75], max: [.22, 1.53, 2.25], alb: WOOD },
  // pillar on wall A (right end)
  { n: 'pillar', min: [5.42, 0, 0], max: [5.62, 3, .14], alb: WALL.map(v => v * 1.05) },
  // tall narrow window C on wall B: frame + transom + 2 stacked panes
  { n: 'winCn', min: [0, .95, 4.1], max: [.03, 2.3, 4.17], alb: TRIM },
  { n: 'winCf', min: [0, .95, 4.73], max: [.03, 2.3, 4.8], alb: TRIM },
  { n: 'winCt', min: [0, 2.23, 4.1], max: [.03, 2.3, 4.8], alb: TRIM },
  { n: 'winCb', min: [0, .95, 4.1], max: [.03, 1.02, 4.8], alb: TRIM },
  { n: 'winCm', min: [0, 1.6, 4.17], max: [.02, 1.64, 4.73], alb: TRIM },
  { n: 'paneC1', min: [0, 1.02, 4.17], max: [.006, 1.6, 4.73], alb: GLASS },
  { n: 'paneC2', min: [0, 1.64, 4.17], max: [.006, 2.23, 4.73], alb: GLASS }
];
R.REV = 2;
// extruded wall objects (polygon in wall-plane coords): a round wall clock / mirror disc and a triangular art panel
const circ = (cx, cy, r, n) => [...Array(n).keys()].map(i => [cx + r * Math.cos(-i / n * Math.PI * 2 + Math.PI / 2), cy + r * Math.sin(-i / n * Math.PI * 2 + Math.PI / 2)]);
R.prisms = [
  { n: 'disc', wall: 'A', poly: circ(2.65, 1.72, .3, 20), d: .04, alb: [.85, .85, .86] },
  { n: 'triangle', wall: 'A', poly: [[4.2, 2.86], [3.92, 2.36], [4.48, 2.36]], d: .02, alb: [.82, .82, .8] }
];

R.projectors = [
  { name: 'A', pos: [3.0, 2.4, 5.2], target: [3.0, 1.45, 0], vfov: 34, aspect: 16 / 9 },
  { name: 'B', pos: [5.4, 2.4, 2.5], target: [0, 1.3, 2.5], vfov: 36, aspect: 16 / 9 }
];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
R.lookAt = (eye, t, up) => {
  up = up || [0, 1, 0];
  const f = norm(sub(t, eye)), s = norm(cross(f, up)), u = cross(s, f);
  return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1];
};
R.perspective = (fovyDeg, a, n, f) => {
  const t = 1 / Math.tan(fovyDeg * Math.PI / 360);
  return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0];
};
R.mul = (a, b) => { const o = new Array(16).fill(0); for(let c = 0; c < 4; c++) for(let r = 0; r < 4; r++){ let s = 0; for(let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
R.pv = i => { const P = R.projectors[i]; return R.mul(R.perspective(P.vfov, P.aspect, .1, 30), R.lookAt(P.pos, P.target)); };
// world point -> projector image coords (0..1, y DOWN)
R.project = (i, p) => {
  const m = R.pv(i);
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [x / w * .5 + .5, 1 - (y / w * .5 + .5)];
};

// rectangles on known planes, corners returned TL, TR, BR, BL as the projector sees them
const onA = (x0, x1, y0, y1, z) => [[x0, y1, z], [x1, y1, z], [x1, y0, z], [x0, y0, z]];       // wall A, seen from +z
const onB = (z0, z1, y0, y1, x) => [[x, y1, z1], [x, y1, z0], [x, y0, z0], [x, y0, z1]];       // wall B, seen from +x (right = -z)
const flat = (x0, x1, z0, z1, y) => [[x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1]];     // horizontal, seen from +x above
const r4 = v => Math.round(v * 10000) / 10000;

// world point where projector i's image point (u, v-down) hits the plane n.x = d
R.unproject = (i, u, v, n, d) => {
  const P = R.projectors[i], f = P.vfov * Math.PI / 360, a = P.aspect;
  const fw = norm(sub(P.target, P.pos)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
  const x = (u * 2 - 1) * Math.tan(f) * a, y = (1 - v * 2) * Math.tan(f);
  const rd = norm([fw[0] + rt[0] * x + up[0] * y, fw[1] + rt[1] * x + up[1] * y, fw[2] + rt[2] * x + up[2] * y]);
  const t = (d - dot(n, P.pos)) / dot(n, rd);
  return [P.pos[0] + rd[0] * t, P.pos[1] + rd[1] * t, P.pos[2] + rd[2] * t].map(r4);
};
R.room = () => {
  const cs = (i, n) => [[0, 0], [1, 0], [1, 1], [0, 1]].map(c => R.unproject(i, c[0], c[1], n, 0));
  return { fixed: true, params: { wA: 6, wB: 5, h: 3, angle: 90, viewer: [3, 1.6, 2.5] },
           outputs: [{ wall: 0, corners: cs(0, [0, 0, 1]) }, { wall: 1, corners: cs(1, [1, 0, 0]) }] };
};
R.buildMapping = function(){
  const P = (i, corners) => corners.map(c => R.project(i, c).map(r4));
  const quad = (i, name, tag, group, corners, extra) => Object.assign({ name, tag, group, type: 'quad', pts: P(i, corners), fill: 'auto', border: 'auto', role: 'auto' }, extra || {});
  const frame = (i, name, tag, group, outer, inner, extra) => Object.assign({ name, tag, group, type: 'frame', pts: P(i, outer), hole: P(i, inner), fill: 'auto', border: 'auto', role: 'auto' }, extra || {});
  const poly = (i, name, tag, group, pts3, extra) => Object.assign({ name, tag, group, type: 'poly', pts: P(i, pts3), fill: 'auto', border: 'auto', role: 'auto' }, extra || {});
  // door frame as ONE U-shaped outline (jambs + head), classified as a FRAME
  const dz = .03, doorU = [[.91, 0, dz], [.91, 2.19, dz], [1.99, 2.19, dz], [1.99, 0, dz], [1.9, 0, dz], [1.9, 2.1, dz], [1.0, 2.1, dz], [1.0, 0, dz]];
  const pr = n => R.prisms.find(p => p.n === n);
  const out0 = [
    poly(0, 'door frame', 'doorframe', 'door', doorU),
    quad(0, 'door', 'door', 'door', onA(1.0, 1.9, 0, 2.1, .008), { role: 'fill' }),
    poly(0, 'wall clock', 'round', 'objects', pr('disc').poly.map(q => [q[0], q[1], pr('disc').d])),
    frame(0, 'window A frame', 'window', 'window A', onA(3.32, 5.08, .92, 2.18, .03), onA(3.4, 5.0, 1.0, 2.1, .03)),
    quad(0, 'window A pane L', 'pane', 'window A', onA(3.4, 4.18, 1.0, 2.1, .006)),
    quad(0, 'window A pane R', 'pane', 'window A', onA(4.22, 5.0, 1.0, 2.1, .006)),
    poly(0, 'triangle art', 'other', 'objects', pr('triangle').poly.map(q => [q[0], q[1], pr('triangle').d])),
    quad(0, 'pillar', 'pillar', 'objects', onA(5.42, 5.62, 0, 3, .14))
  ];
  const out1 = [
    quad(1, 'wall section', 'wall', 'wall', onB(.2, 2.35, 1.75, 2.85, 0)),
    frame(1, 'window B frame', 'window', 'window B', onB(2.52, 3.88, 1.02, 2.08, .03), onB(2.6, 3.8, 1.1, 2.0, .03)),
    quad(1, 'window B pane', 'pane', 'window B', onB(2.6, 3.8, 1.1, 2.0, .006)),
    frame(1, 'window C frame', 'window', 'window C', onB(4.1, 4.8, .95, 2.3, .03), onB(4.17, 4.73, 1.02, 2.23, .03)),
    quad(1, 'window C pane low', 'pane', 'window C', onB(4.17, 4.73, 1.02, 1.6, .006)),
    quad(1, 'window C pane high', 'pane', 'window C', onB(4.17, 4.73, 1.64, 2.23, .006)),
    quad(1, 'shelf', 'shelf', 'objects', onB(.75, 2.25, 1.48, 1.53, .22)),
    quad(1, 'table top', 'table', 'table', flat(.5, 1.3, .9, 2.1, .75), { role: 'fill' }),
    quad(1, 'table edge', 'trim', 'table', onB(.9, 2.1, .70, .75, 1.3))
  ];
  return { version: 1, simRev: R.REV, split: 2, wall: 'auto', wallDim: 0.28, room: R.room(), outputs: [{ warp: [[0, 0], [1, 0], [1, 1], [0, 1]], shapes: out0 }, { warp: [[0, 0], [1, 0], [1, 1], [0, 1]], shapes: out1 }] };
};

// ---- CORNER ROOM (sim.html?room=corner): ONE projector thrown up into a corner - the ceiling, a steep left wall and a big right
// wall in one beam, with a pendant lamp in it. The mapping is generated from the true geometry: 3 'show' surfaces (exact real
// aspect) + a black mask over the lamp - what you would get by aligning the test card perfectly in the real room.
if(typeof location !== 'undefined' && /[?&]room=corner\b/.test(location.search)){
  const H = 2.6;
  R.CORNER = true; R.REV = 'corner1'; R.oneProj = true;
  R.boxes = [
    { n: 'floor', min: [0, -.05, 0], max: [5, 0, 5], alb: DARK },
    { n: 'wallA', min: [0, 0, -.1], max: [5, H, 0], alb: WALL },                 // right wall
    { n: 'wallB', min: [-.1, 0, 0], max: [0, H, 5], alb: WALL },                 // left wall
    { n: 'ceiling', min: [-.1, H, -.1], max: [5, H + .1, 5], alb: WALL },
    { n: 'lampShade', min: [1.12, H - .34, .82], max: [1.48, H - .2, 1.18], alb: [.86, .83, .76] },
    { n: 'lampCord', min: [1.29, H - .2, .99], max: [1.31, H, 1.01], alb: DARK }
  ];
  R.prisms = [];
  R.projectors = [
    { name: 'A', pos: [1.5, 1.0, 3.3], target: [.9, 2.0, 0], vfov: 36, aspect: 16 / 9 },
    { name: 'B', pos: [4.6, .3, 4.6], target: [4.6, 0, 4.5], vfov: 10, aspect: 16 / 9 }      // unused (switched off)
  ];
  R.room = () => {
    const cs = n => [[0, 0], [1, 0], [1, 1], [0, 1]].map(c => R.unproject(0, c[0], c[1], n, 0));
    return { fixed: true, params: { wA: 5, wB: 5, h: H, angle: 90, viewer: [2.6, 1.6, 2.6] },
             outputs: [{ wall: 0, corners: cs([0, 0, 1]) }, { wall: 1, corners: cs([1, 0, 0]) }] };
  };
  R.buildMapping = function(){
    const P = corners => corners.map(c => R.project(0, c).map(r4));
    const surf = (name, s, corners, aspect) => ({ name, tag: 'wall', group: 'surfaces', type: 'quad', pts: P(corners), fill: 'show', border: 'auto', role: 'auto', surf: s, aspect: r4(aspect) });
    // the lamp as the projector sees it: convex hull of the shade + cord corners, grown a little
    const pts = [];
    R.boxes.filter(b => /^lamp/.test(b.n)).forEach(b => { for(let k = 0; k < 8; k++) pts.push(R.project(0, [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]])); });
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    pts.forEach(p => { while(lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
    pts.slice().reverse().forEach(p => { while(up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); });
    const hull = lo.slice(0, -1).concat(up.slice(0, -1));
    const cx = hull.reduce((a, p) => a + p[0], 0) / hull.length, cy = hull.reduce((a, p) => a + p[1], 0) / hull.length;
    const lamp = { name: 'lamp', tag: 'other', group: 'surfaces', type: 'poly', mask: true, fill: 'auto', border: 'auto', role: 'auto',
                   pts: hull.map(p => [r4(cx + (p[0] - cx) * 1.12), r4(cy + (p[1] - cy) * 1.12)]) };
    const shapes = [
      surf('ceiling', 'ceiling', [[0, H, 1.9], [3.4, H, 1.9], [3.4, H, 0], [0, H, 0]], 3.4 / 1.9),
      surf('left wall', 'side', onB(0, 1.7, 0, H, 0), 1.7 / H),
      surf('right wall', 'main', onA(0, 3.4, 0, H, 0), 3.4 / H),
      lamp
    ];
    const I = [[0, 0], [1, 0], [1, 1], [0, 1]];
    return { version: 1, simRev: R.REV, split: 2, wall: 'auto', wallDim: .28, surfMode: 'auto', room: R.room(), outputs: [{ warp: I, shapes }, { warp: I.map(p => p.slice()), shapes: [] }] };
  };
}

if(typeof module !== 'undefined' && module.exports) module.exports = R;
else { root.AEIOU = root.AEIOU || {}; root.AEIOU.simRoom = R; }
})(typeof window !== 'undefined' ? window : globalThis);
