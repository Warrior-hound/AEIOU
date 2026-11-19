// aeiou visualizer - MONSTER MASKS: giant rigged neon line-art masks (showpieces), rendered with the STROKES neon tube renderer.
// Art: js/monster_art.js (AEIOU.MONSTER_ART). Needs js/strokes.js loaded BEFORE this file (it hooks STROKES.drawGen).
// Story per appearance:  build -> the mask is (re)drawn line by line in neon (arc-length draw-on, part by part);
//   alive -> jaw chomps on the kick, eyes flare on the snare + blink every 8 beats, pupils wander, horns sway with the bass,
//            hair/flames/tentacles wave with the acid (u_mid), ornaments shimmer on the hats, contour echoes ripple on the beat;
//   drop  -> ROAR (jaw wide, eyes white-hot, shockwave contour) then SHATTER (segments fly apart) and rebuild as u_drop decays;
//   calm  -> dims to fine line art, eyes slowly breathing.
// Entries carry `monster: true` (special moments: the director should keep them rare) and `strokes: true` (routed to STROKES.drawGen).
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = x => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// tier styles: core / glow in px at 1080p
const TIER = [{ core: 4.6, glow: 7.5, a: 1 }, { core: 2.9, glow: 5.2, a: .95 }, { core: 1.75, glow: 3.4, a: .85 }];

const MM = {
  cache: {},
  mask(name, seed){
    const key = name === 'MIX' || name === 'MIX2' ? name + ':' + Math.floor((seed || 0) * 997) : name;
    let m = this.cache[key];
    if(!m){
      const ART = A.MONSTER_ART; if(!ART) return null;
      m = name === 'MIX' || name === 'MIX2' ? (ART.mix ? ART.mix(seed || 0, name === 'MIX2') : null) : ART.build(name);
      if(!m) return null;
      this._bake(m); this.cache[key] = m;
      const keys = Object.keys(this.cache); if(keys.length > 40) this._free(keys[0]);
    }
    return m;
  },
  _bake(m){
    m.nSegs = 0;
    m.parts.forEach(p => {
      const seg = [], cx = p.pivot[0], cy = p.pivot[1];
      let L = 0; p.strokes.forEach(st => { for(let i = 1; i < st.length; i++) L += Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]); });
      let acc = 0;
      p.strokes.forEach((st, si) => { for(let i = 1; i < st.length; i++){
        const a = st[i - 1], b = st[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        seg.push(a[0] - cx, a[1] - cy, b[0] - cx, b[1] - cy, acc / L, (acc + l) / L, si, 1); acc += l; } });
      let sx = 0, sy = 0, sn = 0; p.strokes.forEach(st => st.forEach(q => { sx += q[0]; sy += q[1]; sn++; }));
      p.cen = [sx / Math.max(sn, 1), sy / Math.max(sn, 1)];
      p.segs = new Float32Array(seg); p.n = seg.length / 8; m.nSegs += p.n * (p.mirror ? 2 : 1);
    });
  },
  _free(key){
    const m = this.cache[key]; delete this.cache[key];
    if(m && m._gl) m.parts.forEach(p => { if(p.vao){ m._gl.deleteVertexArray(p.vao); m._gl.deleteBuffer(p.vb); } });
  },
  _vao(gl, ST, m, p){
    if(p.vao && m._gl === gl) return p.vao;
    m._gl = gl;
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, ST.cornerBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, p.segs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    p.vao = vao; p.vb = vb; return vao;
  },
  // m2 = [a, b, c, d] column-major 2x2 (x' = a*x + c*y + tx, y' = b*x + d*y + ty)
  _draw(gl, ST, m, p, m2, tx, ty, o, k){
    const U = ST.U;
    gl.uniformMatrix3fv(U.u_m, false, new Float32Array([m2[0], m2[1], 0, m2[2], m2[3], 0, tx, ty, 1]));
    const core = o.core * k, glow = o.glow * k;
    gl.uniform1f(U.u_core, core); gl.uniform1f(U.u_glow, glow); gl.uniform1f(U.u_rad, core * .5 + glow * 3.2);
    gl.uniform3fv(U.u_col, o.col); gl.uniform1f(U.u_alpha, o.alpha);
    const r = o.rev || [0, 1, .002]; gl.uniform3f(U.u_rev, r[0], r[1], r[2]);
    gl.uniform1f(U.u_head, o.head || 0); gl.uniform1f(U.u_fail, -1); gl.uniform1f(U.u_failAmt, 1);
    gl.uniform1f(U.u_shatter, o.shatter || 0); gl.uniform1f(U.u_seed, o.seed || 0);
    gl.bindVertexArray(this._vao(gl, ST, m, p));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.n);
  },

  render(R, gdef, L, st, view, aspect, target, opt){
    const ST = A.STROKES, gl = ST.gl;
    const m = this.mask(gdef.mask, L.gene !== undefined ? L.gene : L.seed);   // the FIXED per-appearance seed: L.seed drifts, and a MIX mask rebuilt as a new face mid-scene (a snap)
    ST.begin(target.f, target.w, target.h, view, aspect, !(opt && opt.noClear));
    if(opt && opt.vp) gl.viewport(opt.vp[0], opt.vp[1], opt.vp[2], opt.vp[3]);
    if(!m){ ST.end(R); return; }
    const pl = L.pal || st.pal, P = t => [0, 1, 2].map(c => Math.max(0, pl[0][c] + pl[1][c] * Math.cos(6.2831853 * (pl[2][c] * t + pl[3][c]))));
    const t = st.t || 0, beat = st.beat || 0, bc = st.beatCount || 0;
    const kick = st.kick || 0, bass = L.bass !== undefined ? L.bass : (st.bass || 0), mid = L.mid !== undefined ? L.mid : (st.mid || 0);
    const snare = st.snare || 0, hat = st.hat || 0, drop = st.drop || 0, build = st.build || 0, calm = st.calm || 0;
    // ON THE BEAT, always: every beat of the grid pulses the face (the real kick makes it bigger; a breakdown softens it)
    const bp = Math.exp(-beat * 3), kp = Math.exp(-beat * 2.2) * (.5 + .5 * clamp(kick * 1.3, 0, 1)) * (1 - .5 * (st.calm || 0));
    const roar = sm(.62, .95, drop), shat = sm(.95, .55, drop) * sm(.04, .35, drop);
    const jaw = .12 * clamp(bass, 0, 1.2) + .02 * kp + .36 * roar;                 // the MOUTH follows the bass line (the kick pulses the whole face)
    const blink = (((bc % 8) + 8) % 8 >= 7 ? Math.sin(Math.PI * clamp(beat * 1.7, 0, 1)) : 0) * (1 - roar);
    const look = [(Math.sin(t * .31) + .5 * Math.sin(t * .77 + 1.3)) * .022, Math.sin(t * .23 + 1) * .011];
    const ghost = sm(.2, .34, build) * (1 - roar), prog = clamp((build - .32) / .58, 0, 1);
    const k = target.h / 1080 * (opt && opt.pxk || 1);
    const S = (m.scale || .42) * (1 + .045 * kp + .05 * roar), cy = m.cy === undefined ? .02 : m.cy;
    const tilt = .02 * Math.sin(t * .21) + .012 * roar * Math.sin(t * 47);
    const gc = Math.cos(tilt) * S, gs = Math.sin(tilt) * S;
    const lift = c => { const mx = Math.max(c[0], c[1], c[2]); return mx < .72 ? c.map(v => v * .72 / Math.max(mx, .08) + (mx < .08 ? .4 : 0)) : c; };   // dark palette hues -> still visible neon
    const cols = [lift(P(0)), lift(P(.5)), lift(P(m.accent === undefined ? .78 : m.accent))];
    const white = (c, f) => c.map(v => v + (1.15 - v) * f);
    const calmA = 1 - .4 * calm, breathe = 1 - calm * (.45 + .45 * Math.sin(t * 1.1));
    const thick = 1 + .5 * kp + .25 * roar, glowK = (1 + .85 * kp + .9 * roar) * (1 - .25 * calm);

    const DS = Math.floor(hash((L.seed || 0) * 7.13 + 2.1) * 6);   // this appearance's drop style: 0 shatter, 1 split, 2 implode, 3 melt, 4 vortex, 5 glitch
    m.parts.forEach((p, pi) => {
      if(!p.n) return;
      const tr = TIER[p.tier];
      let px = p.pivot[0], py = p.pivot[1], th = 0, sx = 1, sy = 1, alpha = tr.a * calmA, col = cols[p.col], glow = glowK, core = thick;
      const ph = p.ph || 0;
      switch(p.role){
        case 'jaw': py -= jaw; break;
        case 'tongue': py -= jaw * .8; th = (.08 + .25 * mid) * Math.sin(t * 3.1 + ph); break;
        case 'brow': py += -.03 * snare * (1 - roar) + .06 * roar; break;
        case 'eye': case 'iris': case 'pupil': {
          sy = 1 - .93 * blink;
          if(p.role !== 'eye'){ px += look[0] * (p.role === 'pupil' ? 1 : .7); py += look[1] * (p.role === 'pupil' ? 1 : .7) * sy; }
          if(p.role === 'pupil'){ const d = 1 + .7 * roar - .15 * snare; sx *= d; sy *= d; }
          alpha *= (1 + .7 * snare) * breathe; glow *= 1 + 1.2 * snare;
          col = white(col, .25 * snare + .7 * roar); break;
        }
        case 'teeth': col = white(col, .5 * roar); break;
        case 'horn': th = .035 * bass + .025 * Math.sin(t * .6 + ph) + .05 * roar; sx = sy = 1 + .04 * bass * bp; break;
        case 'flame': case 'tent': {
          const a = p.role === 'tent' ? .16 : .07;
          th = a * (.35 + mid) * Math.sin(t * (p.role === 'tent' ? 1.1 : 1.6) + ph) + .1 * roar; sx = 1 + .05 * Math.sin(t * 2.1 + ph) + .12 * roar; break;
        }
        case 'orn': alpha *= .65 + .35 * hat + .3 * hat * (hash(Math.floor(t * 14) + pi * 7.3) > .45 ? 1 : 0); break;
        case 'halo': th = t * .04 * (ph || 1) + .3 * roar; sx = sy = 1 + .03 * bass + .1 * roar; alpha *= .7 + .3 * bass; break;
        case 'aura': break;
      }
      const sh = shat * .025;
      if(shat > .001){                                   // the DROP: the mask comes apart (a different way each appearance) and rebuilds
        const h1 = hash(pi * 3.7 + 1), h2 = hash(pi * 5.3 + 2), cx0 = p.cen[0] + (p.mirror ? .25 : 0), cy0 = p.cen[1] + (h2 - .5) * .6;
        if(DS === 1){                                    // SPLIT: torn down the middle, the halves slide apart and slam back
          if(p.mirror) px += shat * (1.1 + .4 * h1); else py += (cy0 >= 0 ? 1 : -1) * shat * (.5 + .3 * h1);
          th += (p.mirror ? .25 : (h2 - .5) * .8) * shat;
        } else if(DS === 2){                             // IMPLODE: sucked into the centre, spinning, then bursts back out
          px -= px * shat * .9; py -= py * shat * .9; th += (h1 - .5) * 5 * shat; sx *= 1 - .55 * shat; sy *= 1 - .55 * shat;
        } else if(DS === 3){                             // MELT: the parts drip and stretch downward, then flow back up
          py -= shat * (.35 + 1.1 * h1); sy *= 1 + .9 * shat; th += (h2 - .5) * .5 * shat;
        } else if(DS === 4){                             // VORTEX: the parts swirl round the centre like a whirlpool
          const an = shat * (1.6 + 2.2 * h1), ca = Math.cos(an), sa = Math.sin(an), rx = px * ca - py * sa, ry = px * sa + py * ca;
          const out = 1 + .35 * shat; px = rx * out; py = ry * out; th += an;
        } else if(DS === 5){                             // GLITCH: horizontal bands jump sideways in steps, then snap back into line
          const band = Math.floor((p.cen[1] + 1) * 6), j = (hash(band * 1.7 + Math.floor(shat * 6) * .31) - .5) * 2;
          px += j * shat * .6; sx *= 1 + .25 * shat * Math.abs(j);
        } else {                                         // SHATTER: each part flies outward, spinning
          const l = Math.hypot(cx0, cy0) || 1, f = shat * (.7 + 1.6 * h1);
          px += cx0 / l * f; py += cy0 / l * f * .8; th += (h2 - .5) * 2.4 * shat;
        }
      }
      const sides = p.mirror ? [1, -1] : [1];
      const drawSet = (alphaMul, extraScale, rev, head, tierOverride) => {
        const tt = tierOverride || tr;
        sides.forEach(sg => {
          const asym = sg < 0 && (p.role === 'flame' || p.role === 'tent') ? .6 : 0;   // small deliberate asymmetry in the motion
          const thh = sg * (th + (asym ? .02 * Math.sin(t * 1.3 + ph) : 0));
          const c = Math.cos(thh * sg), s = Math.sin(thh * sg), ex = sx * extraScale, ey = sy * extraScale;
          // part matrix F(sg) * R(th) * diag(sx, sy), columns (the mirrored copy turns the other way)
          const a = sg * c * ex, b = s * ex, cc = -sg * s * ey, d = c * ey;
          // fold the global tilt + scale G = [gc -gs; gs gc]
          const A0 = gc * a - gs * b, B0 = gs * a + gc * b, C0 = gc * cc - gs * d, D0 = gs * cc + gc * d;
          const wx = sg * px, wy = py;
          const tx = gc * wx - gs * wy, ty = gs * wx + gc * wy + cy;
          this._draw(gl, ST, m, p, [A0, B0, C0, D0], tx, ty, { core: tt.core * core, glow: tt.glow * glow, col, alpha: alpha * alphaMul, rev, head, shatter: sh, seed: pi * 1.37 + (sg < 0 ? 5.1 : 0) }, k);
        });
      };
      if(p.role === 'aura'){
        for(let e = 0; e < 3; e++){ const f = (e + beat) / 3; drawSet(.32 * (1 - f) * (.35 + .65 * bass) * (1 - ghost), 1.05 + f * .22, null, 0, TIER[2]); }
        if(drop > .02) drawSet(drop * drop * 1.3, 1.03 + (1 - drop) * 3.2, null, 0, TIER[0]);
        return;
      }
      if(ghost > .001){
        const o0 = p.order || 0, r = clamp((prog - o0 * .78) / .22, 0, 1);
        drawSet(.13 * ghost + (1 - ghost), 1, null, 0);
        if(r > 0) drawSet(1, 1, [0, r, .01], r < 1 ? 1 : 0);
      } else drawSet(1, 1, null, 0);
    });
    ST.end(R);
  }
};
A.MONSTERS = MM;

// hook into the stroke generator dispatcher
function hook(){
  const ST = A.STROKES; if(!ST || ST._mmHooked) return !!ST;
  const orig = ST.drawGen;
  ST.drawGen = function(R, gdef, L, st, view, aspect, target){
    if(gdef && gdef.monster){
      try { return MM.render(R, gdef, L, st, view, aspect, target); }
      catch(e){ if(!MM._err){ MM._err = 1; console.error('monsters', e); } try { this.end(R); } catch(_){} return; }
    }
    return orig.call(this, R, gdef, L, st, view, aspect, target);
  };
  ST._mmHooked = true; return true;
}
if(!hook()) window.addEventListener('DOMContentLoaded', hook);
// pre-build the named masks in idle slices (the JS path building takes ~10-50 ms per mask; avoid a hitch on first appearance)
(function prewarm(){ const names = ['ONI', 'XENO', 'TRIBAL', 'CYBORG', 'DRAGON', 'DEITY', 'FOREST', 'JESTER']; let i = 0;
  const step = () => { if(i >= names.length) return; try { MM.mask(names[i++]); } catch(e){} setTimeout(step, 400); };
  setTimeout(step, 3000); })();

// ------------------------------------------------------------------ generator entries
const Mk = (name, mask, o) => ({ name, strokes: true, monster: true, mode: 'monster', mask, style: o.style || 'psy', energy: o.e, cost: 1, prim: o.prim || .5, sec: 0,
  xf: [1, 0, 0, 0, 0, 0, 0], fb: o.fb === undefined ? .15 : o.fb, zoom: 1.0, orient: true, flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff });
const NEW = [
  Mk('M_ONI', 'ONI', { e: .85, flv: [1.2, .7, 1.3], aff: [.85, .6, .6, .6, .8, .4, .85, .5] }),
  Mk('M_XENO', 'XENO', { e: .8, flv: [1.3, .8, 1.2], aff: [.8, .5, .5, .6, .7, .6, .9, .6] }),
  Mk('M_TRIBAL', 'TRIBAL', { e: .7, flv: [1.3, .5, 1.1], aff: [.7, .6, .4, .7, .7, .3, .5, .8] }),
  Mk('M_CYBORG', 'CYBORG', { style: 'graphic', e: .8, flv: [.8, 1.3, 1.2], aff: [.8, .6, .6, .6, .9, .3, .7, .1] }),
  Mk('M_DRAGON', 'DRAGON', { e: .85, flv: [1.3, .7, 1.3], aff: [.85, .6, .6, .7, .7, .6, .7, .7] }),
  Mk('M_DEITY', 'DEITY', { e: .7, flv: [1.5, .4, 1.1], aff: [.7, .7, .3, .9, .5, .8, .5, .8] }),
  Mk('M_FOREST', 'FOREST', { e: .55, flv: [1.4, .4, .8], aff: [.55, .5, .4, .7, .4, .5, .5, 1.] }),
  Mk('M_JESTER', 'JESTER', { e: .75, flv: [1.1, .8, 1.2], aff: [.75, .7, .4, .6, .8, .4, .6, .4] }),
  Mk('M_MASKMIX', 'MIX', { e: .8, flv: [1.3, .8, 1.3], aff: [.8, .6, .5, .7, .7, .5, .7, .6] }),
  Mk('M_CHIMERA', 'MIX2', { e: .9, flv: [1.3, .6, 1.4], aff: [.9, .7, .5, .9, .7, .6, .7, .6] }),
  ...(false && /[?&]try=[^&]*(new|classic)/.test(location.search) ? [Mk('M_BUDDHA', 'BUDDHA', { e: .7, flv: [1.5, .6, 1.2], aff: [.7, .7, .5, .7, .6, .8, .6, .8] })] : []),   // traced from The Met's Budai (js/monster_budai.js)
];
A.GENS = A.GENS || [];
NEW.forEach(g => { if(A.SMART) A.SMART.GEN[g.name] = g.aff; A.GENS.push(g); });
})();
