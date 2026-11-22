// AEIOU 3D (web) - music-synchronous camera rig + the 2D show's director (main branch), ported to the 3D worlds.
import { TAU, clamp, smooth, choice, Palette, add, scl, sub, cross, norm, dot, len as vlen } from './util.js';
import { lookAt, setLens } from './gfx.js';
import { worldAff, PAL_AFF } from './smartworlds.js';

const AE = window.AEIOU || {};
// the 2D show's opt-in experiments, same URL flags: ?try=drops (MUSICSTUDY is the only drop source), ?try=stems (the stem
// service vetoes drops without a build + a cut), ?try=classic (the reactor's classical drop detector + its build hold)
export const TRY = new Set((new URLSearchParams(location.search).get('try') || '').split(',').map((x) => x.trim()).filter(Boolean));
if (TRY.has('classic')) TRY.add('fakeout');                // as in the 2D show: ?try=classic runs the twin (fake-out fix) detector

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
class Spring {
  constructor(w) { this.w = w; this.x = 0; this.v = 0; }
  step(target, dt) {
    const n = Math.max(1, Math.ceil(this.w * dt / .05)), h = dt / n;
    for (let i = 0; i < n; i++) { const a = this.w * this.w * (target - this.x) - 2 * this.w * this.v; this.v += a * h; this.x += this.v * h; }
    return this.x;
  }
}
const easeStep = (B, div = 1) => { const x = B * div, f = Math.floor(x); return (f + smooth(x - f)) / div; };
// paths of the MUSIC CLOCK B (beats) -> [azimuth, sideways, height, distance/surge, roll]
// Smooth / hypnotic set (techno + trance): every path is continuous and slow - one loop per 16-32 bars.
export const PATHS = {
  drift: (B) => { const th = TAU * B / 128; return [th, .5 * Math.sin(th * 2), Math.sin(th), 1 + .06 * Math.sin(th * 3), .05 * Math.sin(th)]; },
  lissajous: (B) => { const th = TAU * B / 64; return [th + .25 * Math.sin(3 * th), Math.sin(3 * th) * .7, Math.sin(2 * th + Math.PI / 4) * .8, 1 + .08 * Math.sin(4 * th), .08 * Math.sin(th)]; },
  rose: (B) => { const th = TAU * B / 128, r = Math.cos(3 * th); return [th, r * Math.cos(th * 2) * .8, r * Math.sin(th * 2) * .8, 1 + .07 * r, .1 * r * Math.sin(th)]; },
  float: (B) => { const th = TAU * B / 96; return [.6 * Math.sin(th), .6 * Math.sin(th), .5 * Math.sin(2 * th), 1 + .05 * Math.cos(th), .04 * Math.sin(th * 2)]; },
};

// DIVES: at irregular moments the camera flies INTO the model and out again (beats per trip by style):
//   through - straight in, lingers at the centre, out the far side     graze - skims through the outer shell
//   spiral  - corkscrews in and out the far side                       float - drifts in, looks all around, drifts out
const DIVE_BEATS = { through: [8, 16], graze: [6, 10], spiral: [12, 24], float: [24, 40] };
const wchoice = (pairs) => { let r = Math.random() * pairs.reduce((a, x) => a + x[1], 0); for (const [v, w] of pairs) { r -= w; if (r <= 0) return v; } return pairs[0][0]; };
const rotZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; };
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const DEG55 = 55 * Math.PI / 180;

// The camera: beat-clock paths + physical reactions + MUSIC MOTION + DIVES, flown by an FPV DRONE (same as the Blender rig):
//   energy + bass + rhythm density -> rotation speed (a drop reverses it)   every beat -> an eased turn step (x2 on the "1")
//   spectral centroid -> height (bright = high, bass-heavy = low)           bass -> closer   beat -> small dip
//   fly worlds: corkscrew around the flight axis, barrel roll a quarter turn on strong downbeats
//   FPV drone: momentum, nose leads into the flight (<= 55 deg off the subject), banks into turns, pitches with throttle,
//              wide 12-18 mm lens, prop buzz (hats) + turbulence
export class CameraRig {
  constructor(cam) {
    this.cam = cam; this.mode = 'drift'; this.blend = null; this.blendBeats = 16;
    this.kick = new Spring(28); this.snare = new Spring(22); this.buildk = new Spring(3);
    this.dropB = -99; this.side = 1; this.lastSnare = 0; this.lastPhrase = null; this.az0 = Math.random() * TAU;
    this.ampK = 1; this.ampT = 1; this.snareK = .35; this.snareT = .35; this.motion = 1;   // layer reactions (bass in = wider swing, snare in = sway)
    this.spin = 0; this.spinDir = 1; this.spinDirT = 1; this.spinRate = 0; this.prevB = null; this.lastBeat = null;
    this.turnT = 0; this.turnS = new Spring(7); this.rollT = 0; this.rollS = new Spring(5); this.turn = 0; this.rollacc = 0; this.bounce = 0;
    this.Es = new Spring(1); this.bassS = new Spring(2.5); this.brS = new Spring(1.2); this.densS = new Spring(.8); this.E = .5; this.bs = 0; this.br = 0;
    this.dives = true; this.dive = null; this.nextDive = 12; this.diveWorld = null; this.prevState = null; this.onDive = null;
    this.fpv = true; this.drones = new Map(); this.lastDrone = null; this.frame = 0; this.tacc = 0; this.dt = 1 / 60;
  }
  setMode(B, mode = null, offset = 0, instant = false, beats = 16) {
    mode = mode || choice(Object.keys(PATHS).filter((m) => m !== this.mode));
    this.blend = instant ? null : [this.mode, offset, B]; this.blendBeats = beats; this.mode = mode;
  }
  onDrop(B) {                                                        // a gentle dolly push, the rotation turns round, a dive bursts out
    this.dropB = B; this.spinDirT = -this.spinDirT;
    if (this.dive && this.dive.burst === undefined) this.dive.burst = B;
  }
  onResync(B, off) {
    this.blend = [this.mode, off, B];
    if (this.dive) { this.dive.B0 -= off; if (this.dive.burst !== undefined) this.dive.burst -= off; }   // a dive keeps its progress
    this.nextDive -= off; this.prevB = null;
  }
  sample(B) {
    let p = PATHS[this.mode](B);
    if (this.blend) {
      const [m, off, B0] = this.blend, k = smooth((B - B0) / this.blendBeats);
      if (k >= 1) this.blend = null; else { const q = PATHS[m](B + off); p = q.map((x, i) => x + (p[i] - x) * k); }
    }
    return p;
  }
  // ---- dives
  scheduleDive(B, after = 0) {                                        // irregular gaps, sometimes off the downbeat
    this.nextDive = B + after + wchoice([[3, 1], [6, 3], [10, 3], [14, 3], [22, 2], [30, 2], [44, 1]]) + choice([0, 0, 0, .5, 1.5, 2.5]);
  }
  planDive(B, F, kind = null) {
    if (!kind) {
      const W = { through: 3, graze: 2, spiral: 1.5, float: 1 };
      if (F.state === 'breakdown') Object.assign(W, { float: 6, through: 1, graze: .5 });
      else if (F.state === 'build') Object.assign(W, { spiral: 5, float: .3 });
      else if (F.state === 'drop') Object.assign(W, { through: 4, graze: 3, float: .2 });
      kind = wchoice(Object.entries(W));
    }
    const [lo, hi] = DIVE_BEATS[kind];
    let beats = lo + 2 * Math.floor(Math.random() * ((hi - lo) / 2 + 1)); if (F.energy < .5) beats *= 1.25;
    this.dive = { kind, B0: B, beats, world: this.diveWorld, dir: null, phi: Math.random() * TAU, turns: choice([1, 1, 2]) * choice([-1, 1]), sign: choice([-1, 1]) };
    if (this.onDive) this.onDive(kind, beats);
  }
  diveWeight(B) {
    const d = this.dive; let w = Math.min(smooth(clamp((B - d.B0) / 2)), smooth(clamp((d.B0 + d.beats - B) / 3)));
    if (d.burst !== undefined) w = Math.min(w, 1 - smooth(clamp((B - d.burst) / 1.5)));
    return w;
  }
  diveOrbit(B, t, pos, R) {                                          // -> [position, look point, weight, depth inside]
    const d = this.dive, s = clamp((B - d.B0) / d.beats);
    if (!d.dir) {
      const v = sub(pos, t), D0 = vlen(v) + 1e-9; d.dir = scl(v, 1 / D0); d.D0 = D0;
      let e1 = cross(d.dir, [0, 0, 1]); if (vlen(e1) < 1e-3) e1 = cross(d.dir, [1, 0, 0]);
      d.e1 = norm(e1); d.e2 = cross(d.dir, d.e1);
    }
    const { dir, D0, e1, e2, kind } = d, tau = s - .85 * Math.sin(4 * Math.PI * s) / (4 * Math.PI);   // lingers inside
    let lat = [0, 0, 0], lookRot = 0, dd;
    if (kind === 'float') {
      const fi = .28, fo = .72, Din = .1 * R;
      dd = s < fi ? D0 + (Din - D0) * smooth(s / fi) : s < fo ? Din - 2 * Din * (s - fi) / (fo - fi) : -Din + (-.8 * D0 + Din) * smooth((s - fo) / (1 - fo));
      lookRot = TAU * d.turns * smooth(clamp((s - fi) / (fo - fi)));
      const wob = Math.sin(Math.PI * s) * .18 * R;
      lat = add(scl(e1, Math.sin(TAU * B / 23 + d.phi) * wob), scl(e2, Math.cos(TAU * B / 31) * wob));
    } else {
      dd = D0 * (1 - 1.8 * tau);
      if (kind === 'graze') lat = scl(add(scl(e1, Math.cos(d.phi)), scl(e2, Math.sin(d.phi))), .55 * R * Math.sqrt(Math.sin(Math.PI * s)));
      else if (kind === 'spiral') { const ang = d.phi + TAU * 2 * d.turns * tau; lat = scl(add(scl(e1, Math.cos(ang)), scl(e2, Math.sin(ang))), .4 * R * Math.sin(Math.PI * s)); }
    }
    if (dd < 0 && !d.flipped) { d.flipped = true; this.az0 += Math.PI; }   // came out the far side: the orbit continues from there
    const p = add(add(t, scl(dir, dd)), lat);
    let fwd = scl(dir, -1); if (lookRot) fwd = rotZ(fwd, lookRot);
    const back = kind === 'float' ? smooth(clamp((s - .72) / .25)) : smooth(clamp((s - .5) / .4));   // turn round to watch it
    if (back > 0) {
      fwd = rotZ(fwd, Math.PI * back); const toT = sub(t, p), nt = vlen(toT);
      if (nt > 1e-3) fwd = norm(add(scl(fwd, 1 - back * back), scl(toT, back * back / nt)));
    }
    const depth = vlen(lat) < R ? clamp(1 - Math.abs(dd) / Math.max(R, 1e-3)) : 0;
    return [p, add(p, scl(fwd, 6)), this.diveWeight(B), depth];
  }
  diveFly(B, r, uu, rf) {                                            // out through the tunnel wall / into the sky / under the ground
    const d = this.dive, s = clamp((B - d.B0) / d.beats), tau = s - .85 * Math.sin(4 * Math.PI * s) / (4 * Math.PI);
    const m = Math.sin(Math.PI * tau) ** 2, ang = rf >= .8 ? d.phi : d.sign * Math.PI / 2;
    return [scl(add(scl(r, Math.cos(ang)), scl(uu, Math.sin(ang))), 5.5 * m), this.diveWeight(B)];
  }
  // ---- once per frame: the music-driven layers (shared by every world that is on screen)
  update(F, B, dt, world = null, trans = false) {
    const ph = Math.floor(B / 32);
    if (this.lastPhrase !== null && ph !== this.lastPhrase && Math.random() < .25) this.spinDirT = -this.spinDirT;
    this.lastPhrase = ph;
    this.p = this.sample(B); this.F = F; this.B = B; this.dt = dt; this.frame++; this.tacc += dt;
    const g = 1 - Math.exp(-dt / 2); this.ampK += (this.ampT - this.ampK) * g; this.snareK += (this.snareT - this.snareK) * g;
    this.amp = (.55 + .3 * clamp(F.energy * 1.3)) * this.ampK * this.motion;
    this.k_ = this.kick.step(F.kick_env * (.15 + .25 * F.energy) * this.motion, dt);       // a soft breath on the kick
    if (F.snare_env > .8 && B - this.lastSnare > 1) { this.side = -this.side; this.lastSnare = B; }
    this.s_ = this.snare.step(F.snare_env * this.side * this.snareK * this.motion, dt);
    this.b_ = this.buildk.step(F.state === 'build' ? F.build : 0, dt);
    const e = B - this.dropB; this.vert = e >= 0 && e < 8 ? .35 * Math.sin(Math.PI * e / 8) : 0;   // slow push over 2 bars
    // music motion
    const M = this.motion, dB = this.prevB === null ? 0 : clamp(B - this.prevB, 0, 1); this.prevB = B;
    const E = this.E = this.Es.step(F.energy, dt), bs = this.bs = this.bassS.step(clamp(F.bass), dt);
    let ss = 0, sw = 0; const sp = F.spectrum || [];
    for (let i = 0; i < sp.length; i++) { ss += sp[i]; sw += i * sp[i]; }
    const cen = ss > 1e-4 ? sw / ss / (sp.length - 1) : clamp(.5 * F.high + .3 * F.mid + .1);
    this.br = this.brS.step(clamp((cen - .3) * 2.5, -1, 1), dt);
    const dens = this.densS.step(clamp(F.hat_env * .6 + F.snare_env * .4 + F.kick_env * .3), dt);
    this.spinDir += (this.spinDirT - this.spinDir) * (1 - Math.exp(-dt / .8));
    this.spinRate = TAU / 32 * (.15 + .9 * E + .6 * bs + .4 * dens) * M;
    this.spin += this.spinDir * this.spinRate * dB;
    const bi = Math.floor(B);
    if (this.lastBeat !== null && bi !== this.lastBeat && F.state !== 'breakdown') {
      const down = F.bar_beat === 0;
      this.turnT += this.spinDirT * TAU / 40 * (.3 + .9 * E) * (down ? 2 : 1) * M;
      if (down && E > .6) this.rollT += this.spinDirT * TAU / 4 * M * (Math.floor(bi / 4) % 2 === 0 ? 1 : .5);
    }
    this.lastBeat = bi;
    this.turn = this.turnS.step(this.turnT, dt); this.rollacc = this.rollS.step(this.rollT, dt);
    this.bounce = .07 * E * Math.exp(-6 * (((B % 1) + 1) % 1)) * M;
    // dives: irregular timing, the music picks the style; a scene change bursts the camera back out
    if (trans) { if (this.dive && this.dive.burst === undefined) this.dive.burst = B; }
    else if (world !== this.diveWorld) { this.diveWorld = world; this.dive = null; this.scheduleDive(B, 4); }
    else if (!this.dive && M > 0 && this.dives) {
      if (F.state === 'breakdown' && this.prevState && this.prevState !== 'breakdown' && Math.random() < .7) this.planDive(B, F, 'float');
      else if (B >= this.nextDive) this.planDive(B, F);
    }
    this.prevState = F.state;
    if (this.dive && (B - this.dive.B0 >= this.dive.beats || (this.dive.burst !== undefined && B - this.dive.burst >= 1.5))) { this.dive = null; this.scheduleDive(B, 2); }
  }
  // frame one world's stage with a camera (any PerspectiveCamera)
  pose(stage, cam, world = null) {
    if (!stage || !this.p) return;
    const [a, u, v, w, roll] = this.p, F = this.F, B = this.B, amp = this.amp, kick = this.k_, snare = this.s_, build = this.b_, vertigo = this.vert;
    const M = this.motion, E = this.E, spiral = TAU * 1.5 * build * build, diving = this.dive && this.dive.world === world;
    let lens = stage.lens * (1 - .025 * F.bass), pos, look, rl, up = [0, 0, 1], anchor;
    if (stage.kind === 'orbit') {
      const [el0, ela] = stage.el;
      const el = clamp(el0 + v * ela * amp + build * .5 + .45 * this.br * M - this.bounce, -1.35, 1.45);
      const dist = stage.dist * (1 + (w - 1) * amp) * (1 - .06 * kick) * (1 - .4 * build) * (1 - .5 * vertigo) * (1 - .16 * this.bs * M) * (this.fpv ? .62 : 1);
      const az = this.az0 + a + spiral + this.spin + this.turn, t = stage.target;
      pos = [t[0] + dist * Math.cos(el) * Math.cos(az), t[1] + dist * Math.cos(el) * Math.sin(az), t[2] + dist * Math.sin(el)];
      look = t; anchor = t;
      rl = roll * (stage.roll ?? .5) * amp + .05 * snare + .3 * build * Math.sin(TAU * B / 8) + .12 * M * Math.sin(this.spin * .5);
      if (diving) {
        const [dp, dl, dw, depth] = this.diveOrbit(B, t, pos, stage.R ?? stage.dist * .42);
        pos = lerp3(pos, dp, dw); look = lerp3(t, dl, dw); lens *= 1 - .4 * depth * dw;
        rl = rl * (1 - dw) + dw * .5 * depth * Math.sin(TAU * B / 16);   // wide + a slow trance roll inside
      }
      lens *= 1 - .5 * vertigo;
    } else {
      const P = stage.pos, L = stage.look; up = stage.up || [0, 0, 1]; anchor = L;
      const f = norm(sub(L, P)); let r = cross(f, up); if (Math.hypot(...r) < 1e-6) r = cross(f, [0, 1, 0]); r = norm(r); const uu = cross(r, f);
      const [sx, sy, sz] = stage.sway;
      const ca = .85 * M * (.4 + .6 * E), cu = Math.cos(2 * this.spin + this.turn), cv = Math.sin(2 * this.spin + this.turn);   // corkscrew
      pos = add(add(add(P, scl(r, (u * amp + cu * ca) * sx)), scl(uu, (v * amp + cv * ca - this.bounce * 3) * sy)), scl(f, (w - 1 + kick * .5 + 3 * vertigo + 2 * build) * Math.max(sz, 1)));
      look = add(add(L, scl(r, u * sx * amp * .35 - cu * ca * sx * .3)), scl(uu, v * sy * amp * .35 - cv * ca * sy * .3));
      const rf = stage.roll ?? .5;
      const spinroll = rf >= .8 ? this.rollacc + .5 * this.turn : .35 * M * Math.sin(this.rollacc * .5 + this.spin);   // tunnels roll, horizons tilt
      rl = (roll + .3 * u * amp) * rf + .06 * snare + build * .6 * Math.sin(TAU * B / 4) + spinroll;
      if (diving) { const [off, dw] = this.diveFly(B, r, uu, rf); pos = add(pos, scl(off, dw)); look = add(look, scl(off, .25 * dw)); }
      lens *= 1 - .45 * vertigo;
    }
    if (this.fpv) [pos, look, rl, lens] = this.drone(world, pos, look, rl, lens, anchor, up);
    lookAt(cam, pos, look, rl, up);
    setLens(cam, Math.max(9, lens));
  }
  // FPV drone: one body per world (handed over to the next world in a transition) chases the camera plan with momentum
  drone(world, goal, look, rl, lens, anchor, up) {
    let st = this.drones.get(world);
    if (!st || st.f < this.frame - 1) {
      const src = this.lastDrone && this.lastDrone !== st && this.lastDrone.f >= this.frame - 1 ? this.lastDrone : null;
      st = src ? { p: [...src.p], v: [...src.v], fwd: src.fwd && [...src.fwd], bank: new Spring(4), f: this.frame } : { p: [...goal], v: [0, 0, 0], fwd: null, bank: new Spring(4), f: this.frame };
      if (src) { st.bank.x = src.bank.x; st.bank.v = src.bank.v; }
      this.drones.set(world, st);
    }
    st.f = this.frame; this.lastDrone = st;
    const dt = this.dt, wn = 4.5, n = Math.max(1, Math.ceil(wn * dt / .04)), h = dt / n, acc = [0, 0, 0], F = this.F, E = this.E;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const a = wn * wn * (goal[k] - st.p[k]) - 2 * wn * st.v[k]; st.v[k] += a * h; st.p[k] += st.v[k] * h; acc[k] += a / n;
    }
    const speed = vlen(st.v); let toL = sub(look, st.p); const nl = vlen(toL); toL = nl > 1e-6 ? scl(toL, 1 / nl) : [0, 1, 0];
    let lead = .75 * clamp((speed - 1.5) / 9);                       // fast = the nose points where it flies...
    if (speed > 1e-3) lead *= smooth(clamp(dot(scl(st.v, 1 / speed), toL) + .2));   // ...unless that is away from the subject
    let fwd = speed < 1e-3 ? toL : norm(add(scl(toL, 1 - lead), scl(st.v, lead / speed)));
    const toA = sub(anchor, st.p), na = vlen(toA);
    if (na > 1.5) {                                                   // keep the model in frame: nose <= 55 deg off its centre
      const ta = scl(toA, 1 / na), c = dot(fwd, ta), cm = Math.cos(DEG55);
      if (c < cm) { let pp = sub(fwd, scl(ta, c)); const np = vlen(pp); pp = np > 1e-6 ? scl(pp, 1 / np) : norm(cross(ta, up)); fwd = add(scl(ta, cm), scl(pp, Math.sin(DEG55))); }
    }
    if (!st.fwd) st.fwd = fwd;
    st.fwd = norm(add(st.fwd, scl(sub(fwd, st.fwd), 1 - Math.exp(-dt * 7))));
    let right = cross(st.fwd, up); const nr = vlen(right); right = nr > 1e-4 ? scl(right, 1 / nr) : [1, 0, 0];
    const bank = st.bank.step(clamp(-.06 * dot(acc, right), -.9, .9), dt);   // bank into the curve
    const nose = add(st.fwd, scl(up, -clamp(.01 * dot(acc, st.fwd), -.18, .22)));   // nose dips accelerating, lifts braking
    const t = this.tacc, buzz = .004 + .012 * E + .02 * F.hat_env, turb = .05 * (.4 + E);   // prop buzz (hats) + turbulence
    const jit = [(Math.sin(t * 9.1) + .5 * Math.sin(t * 23.7)) * buzz + Math.sin(t * .9) * turb,
      (Math.sin(t * 7.3 + 1) + .5 * Math.sin(t * 19.1)) * buzz + Math.sin(t * 1.3 + .5) * turb,
      (Math.sin(t * 8.3 + 2) + .4 * Math.sin(t * 17.9)) * buzz + .6 * Math.sin(t * 1.1 + 1.2) * turb];
    const p = add(st.p, jit);
    return [p, add(add(p, scl(nose, 8)), scl(jit, 2)), .35 * rl + bank + 1.5 * buzz * Math.sin(t * 15.3), clamp(lens * .6, 12, 18) * (1 - .15 * clamp(speed / 20))];
  }
}

// ================================================================================================ DIRECTOR
// The 2D show's director (main branch, js/main.js) ported to the 3D worlds. It listens to the same engine (audio.F) and
// changes on the same musical moments, always starting on the bar's "1":
//   - TIMELY CHANGE: a scene runs ~10 s (2D pace) or ~30-60 s (smooth pace); a good moment (a build waiting for its drop,
//     a hot drop scene) holds on longer; the change lands on a bar boundary counted from the scene's start
//   - EVOLUTION: inside a scene, up to 2 stages (every 2 bars, more likely when the music moves): the camera glides to a new path
//   - MUSICAL CHANGES (audio 'change' events): kick_out -> calm scene, kick_return -> drop, track_change -> new scene (maybe
//     new flavor), big timbre / bass change -> new scene, small ones -> a variation; cooldowns stop churn
//   - DROPS: a fast morph (2 beats) into a hard scene, white-ish flash, hype that fades over ~25 s; drops >= 8 bars apart
//   - BREAKDOWN -> calm scene with a long liquid blend; silence fades to black; the music RETURNING punches back in
//   - LAYERS: every bar, bass / low-mids / mids / highs / kick / snare / hats are compared with their usual level in the song;
//     a layer coming in / dropping out changes the scene (bass in = wider camera swing, mids in = colours move, ...);
//     2+ layers changing for 2 bars = a new SECTION = a fresh scene; the kick back after 4+ bars away = the drop
//   - FLAVOR psy / techno / peak from BPM, rolling off-beat bass and acid (or the reactor's hint); chosen only at scene changes
const MOOD_E = { calm: .25, mid: .6, hard: .95 };
export const PACE = {
  '2d':   { label: '2D speed (~10 s scenes)', min: 9.5, max: 30, every: 2, minBeats: 16, blendK: 1, fresh: 32, med: 32, small: 16, section: 16 },
  smooth: { label: 'Smooth (trance, 30-60 s)', min: 30, max: 60, every: 4, minBeats: 32, blendK: 2.5, fresh: 64, med: 64, small: 32, section: 32 },
};
const wpick = (items, wf) => { let s = 0; const w = items.map((x) => { const v = Math.max(0, wf(x)); s += v; return v; }); if (s <= 0) return items[0]; let r = Math.random() * s; for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; };
const nowS = () => performance.now() / 1000;

export class Director {
  constructor(worlds, cams, music, S, note) {
    this.worlds = worlds; this.all = worlds; this.music = music; this.audio = music.audio; this.S = S; this.toast = note || (() => {});
    this.pal = new Palette(); this.cam = cams.main; this.camA = cams.a; this.camB = cams.b; this.rig = new CameraRig(this.cam);
    this.trans = null; this.q = null; this.master = 1; this.mGate = 1; this.flash = 0; this.punch = 0; this.hype = 0; this.sparkle = 0; this.blackout = false;
    this.B = null; this.tprev = null; this.hold = -1e9; this.eSlow = .5; this.dt = 0;
    this.hist = []; this.played = {}; this.lastNewBeat = 0; this.lastNewT = 0; this.evo = null; this.mood = 'mid';
    this.FL = { score: .5, cur: 'techno' };
    this.rig.onDive = (k, b) => this.note('camera dive: ' + k + ' (' + Math.round(b) + ' beats)');
    this.CH = { lastAny: 0, lastMedium: -99, lastSmall: -99, lastVaryFallback: 0, log: [], lastDropB: -999, lastDropT: -1e9, preDropT: 0, hypeT: -1e9, hypeMag: 1, layerB: -99, kickAwayB: undefined };
    this.LY = { keys: ['bass', 'lowmid', 'mid', 'high', 'kick', 'snare', 'hat'], acc: {}, n: 0, ref: {}, on: {}, away: {}, held: {}, lastBar: -1, warm: 0,
      sig: '', sec: null, cand: null, cn: 0, secBars: 0, nSec: 0, maxD: 0, hist: [] };
    if (S.flavor && S.flavor !== 'auto') this.FL.cur = S.flavor;
    this.flavor = this.FL.cur;
    const sc = this.make('mid', this.flavor); this.cur = sc.w;
    for (const w of worlds) w.show(w === this.cur);
    this.setPal(this.flavor, nowS()); this.played[this.cur.name] = 1; this.hist.push(this.cur.name);
  }
  get auto() { return this.S.auto && !this.follower; }   // a VR headset following the PC makes no scene decisions of its own
  set auto(v) { this.S.auto = v; }
  get P() { return PACE[this.S.pace] || PACE.smooth; }
  get b() { return this.audio.lastBeatInt; }
  toDown(b) { return this.music.toDown(b); }
  note(txt) { this.CH.log.push(txt); if (this.CH.log.length > 5) this.CH.log.shift(); this.toast(txt); }

  // ---------------------------------------------------------------------------------------------- flavor
  flavorUpdate(dt) {
    const F = this.audio.F; let target;
    if (F.flavorHint === 'psy') target = 1; else if (F.flavorHint === 'techno') target = 0;
    else { const sig = (x) => 1 / (1 + Math.exp(-x)); target = .5 * sig((F.bpm - 138) / 3) + .35 * clamp(((F.offbass || 0) - .35) / .4) + .15 * (F.acid || 0); }
    this.FL.score += (target - this.FL.score) * (1 - Math.exp(-dt / 15));
  }
  chooseFlavor(isDrop) {                                // only at scene changes / drops: flavors never flip mid-scene
    const FL = this.FL;
    if (this.S.flavor && this.S.flavor !== 'auto') return (FL.cur = this.S.flavor);
    if (isDrop && Math.random() < .5) return 'peak';
    if (FL.score > .56) FL.cur = 'psy'; else if (FL.score < .44) FL.cur = 'techno';
    else if (FL.cur === 'peak') FL.cur = FL.score >= .5 ? 'psy' : 'techno';
    return FL.cur;
  }

  // ---------------------------------------------------------------------------------------------- choosing a scene
  // a world that fits the mood (its energy = 1 - calm) and the flavor; recent and often-played worlds step back.
  // SMART (on by default, as in the 2D show): the world's 8-axis profile is matched against the live music descriptor and
  // the choice is sampled by softmax from all candidates (every world can still be chosen; the fit only weights it).
  make(mood = 'mid', flavor = null, pool = null) {        // pool: choose from these worlds (default: the theme's)
    flavor = flavor || this.FL.cur;
    const E = MOOD_E[mood] ?? .6, busy = new Set([this.cur, this.trans && this.trans.w, this.q && this.q.sc.w].filter(Boolean));
    const cands = (pool || this.worlds).filter((w) => !busy.has(w));
    const recent = (w) => { const i = this.hist.lastIndexOf(w.name); return i < 0 ? 1 : this.hist.length - i <= 3 ? .1 : .5; };
    const fit = (w) => (w.flavors[flavor] ?? 1) * (Math.exp(-((((1 - w.calm) - E) / .35) ** 2)) + .05) * recent(w) * Math.pow(1 + (this.played[w.name] || 0), -1);
    const SM = AE.SMART;
    let w;
    if (this.S.smart !== false && SM) {
      const sc = (w) => SM.score(worldAff(w)) + Math.log(fit(w) + 1e-4) + (this.forDrop ? 2.5 * (1 - w.calm) : 0);
      w = SM.pick(cands, sc, .45, cands.length).i;
    } else w = wpick(cands, fit);
    return { w, mood, flavor };
  }
  // colours: SMART picks the palette of the flavor that fits the music (never the one on screen); else a random one
  setPal(flavor, t) {
    if (this.follower) return;                                  // a VR headset following the PC takes the PC's colours
    const SM = AE.SMART, L = PAL_AFF[flavor];
    if (this.S.smart === false || !SM || !L) { this.pal.set(flavor, t); return; }
    const cur = this.pal.flavor === flavor ? this.pal.idx : -1;
    this.pal.set(flavor, t, SM.pick(L.map((_, i) => i), (i) => SM.score(L[i]) + (i === cur ? -1.5 : 0), .3, L.length).i);
  }
  moodNow() {
    const F = this.audio.F, LY = this.LY;
    const dens = LY.sig ? [...LY.sig].filter((x) => x !== '.').length : 5, mx = Math.max(LY.maxD || 0, dens);
    return F.breakdown ? 'calm' : dens >= mx && F.energy > .5 ? 'hard' : dens <= mx - 3 ? 'calm' : 'mid';
  }

  // ---------------------------------------------------------------------------------------------- scene changes
  // a fade starts on the bar's "1" and never interrupts a running one; every scene is seen for a while first (drops and
  // manual picks pass with immediate = true)
  fade(sc, beats, mode = null, immediate = false) {
    const b = this.b;
    if (this.preDrop() && !this.dropping) return false;                          // ?try=classic: a drop is coming - hold the scene for it
    if (!immediate && (b - this.lastNewBeat < this.P.minBeats || this.trans) && this.lastNewT) return false;
    this.q = { sc, beats: Math.max(1, beats), mode, beat: immediate ? b : b + this.toDown(b) };
    if (immediate) { if (this.trans) this.finishTrans(); const q = this.q; this.q = null; this._start(q); }
    return true;
  }
  _start(q) {
    const sc = q.sc, t = nowS();
    if (sc.flavor !== this.flavor || Math.random() < .6) this.setPal(sc.flavor, t);   // fresh colours for most scenes
    this.flavor = sc.flavor; this.mood = sc.mood;
    if (sc.w === this.cur) this.vary();
    else {
      this.hist.push(sc.w.name); if (this.hist.length > 12) this.hist.shift();
      this.played[sc.w.name] = (this.played[sc.w.name] || 0) + 1;
      sc.w.vary(); sc.w.show(true);
      // the style is chosen from the PAIR once both worlds have framed themselves (first blend frame); the camera path stays
      // steady through the handoff and only glides to a new one after it (see finishTrans)
      this.trans = { w: sc.w, B0: this.B ?? 0, beats: q.beats, mode: q.mode || null, k: 0, e: 0, fresh: true };
      if (this.onScene) this.onScene({ w: sc.w.name, v: sc.w.variant, beats: q.beats });   // PC -> VR headset: the same morph
    }
    this.lastNewBeat = this.b; this.lastNewT = t;
    this.evo = { next: this.b + 8 * (this.P.blendK > 1 ? 2 : 1), n: 0 };
  }
  finishTrans() {
    const T = this.trans; if (!T) return;
    this.cur.show(false); this.cur = T.w; this.trans = null; if (this.onTransEnd) this.onTransEnd();
    this.rig.setMode(this.B ?? 0, null, 0, false, 16 * this.P.blendK);           // now the new world's camera path eases in
  }
  cut(w) {
    if (this.preDrop() && !this.dropping) return;
    if (this.trans) this.finishTrans(); this.q = null;
    if (w !== this.cur) { this.cur.show(false); this.cur = w; w.vary(); w.show(true); this.hist.push(w.name); if (this.hist.length > 12) this.hist.shift(); this.played[w.name] = (this.played[w.name] || 0) + 1;
      if (this.onScene) this.onScene({ w: w.name, v: w.variant, cut: true }); }
    this.lastNewBeat = this.b; this.lastNewT = nowS();
  }
  // VR MIRROR: a headset following the PC shows exactly the PC's scene: the same world and camera variant, the same morph
  // at the same moment (the beat clocks are synced) and the same colours. scene = { w, v, beats, cut, pf, pi }
  mirror(sc) {
    const w = this.all.find((x) => x.name === sc.w); if (!w) return;
    if (w === this.cur && !this.trans) { if (sc.v !== undefined && w.variant !== sc.v) w.variant = sc.v; return; }
    if (this.trans && this.trans.w === w) return;
    if (sc.cut) { this.cut(w); this.flavor = sc.pf || this.flavor; }
    else this.fade({ w, mood: this.mood, flavor: this.flavor }, sc.beats || 4, this.xr ? 'morph' : null, true);
    if (sc.v !== undefined) w.variant = sc.v;
  }
  mirrorPal(pf, pi) { if (pf && (this.pal.flavor !== pf || this.pal.idx !== pi)) { this.pal.set(pf, nowS(), pi); this.flavor = pf; } }
  morphTo(w, _t, beats = 8, mode = null) { this.fade({ w, mood: this.mood, flavor: this.flavor }, beats, mode, true); }
  // operator pick: blends over 1 bar right away; the director holds for 2 phrases
  goto(w) { this.fade({ w, mood: this.mood, flavor: this.flavor }, 4, null, true); this.hold = this.b + 2 * (this.S.phrase || 32); }
  // small musical variation: same world, a new camera path / colours / form
  vary() {
    if (this.preDrop()) return;
    const r = Math.random();
    if (r < .4) { this.rig.setMode(this.B ?? 0, null, 0, false, 8 * this.P.blendK); this.note('vary: camera ' + this.rig.mode); }
    else if (r < .75) { this.setPal(this.flavor, nowS()); this.note('vary: palette'); }
    else { this.cur.vary(); this.note('vary: new form'); }
  }

  // ---------------------------------------------------------------------------------------------- drops
  // ?try=classic: once the reactor's classical detector heard a build in a vacuum, the scene holds for the drop (max 30 s)
  preDrop() { return TRY.has('classic') && this.CH.preDropT > 0 && nowS() - this.CH.preDropT < 30; }
  // the drop gates are the 2D show's (main js/main.js triggerDrop):
  //   ?try=drops  only the MUSIC STUDY detector fires drops        ?try=stems  the stems veto a drop without a build + a cut
  //   ?try=classic a classical drop right after the director's own drop only confirms + sizes it (no second cut)
  //   VR headset following the PC: every drop is the PC's ('pc:' source), so both show the drop on the same kick
  triggerDrop(auto, src, mag) {
    const b = this.b, CH = this.CH, A = AE, s = src || '', t = nowS();
    const fromPc = /^pc:/.test(s);
    if (auto && this.follower && !fromPc) return;
    if (!fromPc) {
      if (TRY.has('drops') && auto && !/^study:/.test(s)) return;
      if (TRY.has('stems') && auto && !/^stems:/.test(s) && A.STEMDROP && A.STEMDROP.connected) {
        const lo = CH.lowHist || [], med = lo.length ? lo.map((x) => x[1]).sort((p, q) => p - q)[lo.length >> 1] : 0;
        const rawCut = lo.length > 60 && Math.min(...lo.filter((x) => t - x[0] < 2.5).map((x) => x[1])) < .25 * med;
        const why = !A.STEMDROP.armed() ? 'no build heard' : !(A.STEMDROP.cutRecent() || rawCut) ? 'build but the drums never cut' : '';
        if (why) { this.note('stems vetoed a drop (' + (s || 'auto') + '): ' + why); return; }
      }
    }
    const classic = /^(pc:)?classic:/.test(s);
    if (auto && !classic && !fromPc && b - CH.lastDropB < 32) return;             // a real drop never follows another within 8 bars
    if (classic && t - CH.lastDropT < 2) {                                         // the director already dropped on this slam: confirm + size it
      CH.hypeMag = Math.max(CH.hypeMag, mag === undefined ? 1 : clamp(.35 + .65 * mag, .35, 1)); CH.hypeT = t;
      this.flash = Math.max(this.flash, 1); this.punch = 1; this.note('classical drop confirms the drop');
      if (this.onDrop) this.onDrop(mag, s); return;
    }
    CH.lastDropB = b; CH.lastDropT = t; CH.hypeMag = mag === undefined ? 1 : clamp(.35 + .65 * mag, .35, 1); CH.hypeT = t;
    if (TRY.has('stems') && auto && !/^stems:/.test(s)) { CH.fastDropT = t; CH.fastDropSrc = s || 'auto'; }   // waits for the stems' confirmation
    this.flash = Math.max(this.flash, (.3 + .6 * this.S.flashAmt) * CH.hypeMag); if (classic) this.flash = Math.max(this.flash, 1);
    this.punch = 1;
    if (!auto) this.audio.drop = 1;
    CH.preDropT = 0;                                                               // the drop has landed: the hold is over
    this.forDrop = TRY.has('classic') || TRY.has('drops') || TRY.has('stems');     // the drop scene: the most intense worlds win more often
    let sc = this.make('hard', this.chooseFlavor(true));
    for (let k = 0; k < 6 && this.forDrop && sc.w.calm > .6; k++) sc = this.make('hard', sc.flavor);
    this.forDrop = false;
    if (this.auto || !auto) {
      this.dropping = true;
      if (this.P.blendK > 1) this.fade(sc, 4, null, true);                     // smooth pace: a fast 1-bar morph (style by pair)
      else { this.cut(sc.w); this.flavor = sc.flavor; this.mood = sc.mood; this.setPal(sc.flavor, nowS()); this.evo = { next: this.b + 8, n: 0 }; }   // 2D: a hard cut on the drop
      this.dropping = false;
    }
    this.rig.onDrop(this.B ?? 0);
    if (this.onDrop) this.onDrop(mag, s);                                          // PC -> VR headset
    this.note('DROP! (' + (s || (auto ? 'auto' : 'manual')) + ')' + (this.follower ? '' : ' ' + sc.w.name));   // a following headset gets the world from the PC
  }
  // the 2D show's optional drop detectors (same wiring as main js/main.js), started once per page
  startDetectors() {
    const A = AE, CH = this.CH;
    if (TRY.has('drops') && A.MUSICSTUDY) {
      A.MUSICSTUDY.init();
      A.MUSICSTUDY.onEvent = (e) => {
        if (e.k === 'release' && e.kind === 'DROP') this.triggerDrop(true, 'study: drop ' + Math.round(e.mag * 100) + '% (release ' + e.score + ', biggest: ' + (e.what || []).join(' ') + ')', e.mag);
      };
    }
    if (TRY.has('stems') && A.STEMDROP) {
      A.STEMDROP.connect();
      A.STEMDROP.onEvent = (e) => {
        if (e.k === 'drop') {
          const ago = nowS() - (CH.fastDropT ?? -1e9);
          if (ago < 4) { this.note('stems: confirmed the drop (' + ago.toFixed(1) + ' s ago)'); CH.fastDropT = -1e9; }
          else this.triggerDrop(true, 'stems: missed by the director - ' + e.why);
        } else if (e.k === 'build' || e.k === 'cut') this.note('stems: ' + e.k + ' (' + e.why + ')');
      };
    }
  }

  // ---------------------------------------------------------------------------------------------- musical changes
  onChange(c) {
    if (!c) return;
    const b = this.b, F = this.audio.F, CH = this.CH, P = this.P;
    CH.lastAny = b;
    const label = c.kind + ' ' + (+c.mag).toFixed(1) + (c.src === 'reactor' ? ' (reactor)' : '');
    if (!this.auto || b < this.hold) { this.note('change: ' + label + ' (manual hold)'); return; }
    const fresh = b - this.lastNewBeat < P.fresh || !!this.q, medOk = !fresh && b - CH.lastMedium >= P.med, smallOk = b - CH.lastSmall >= P.small;
    const mk = (mood, fl) => this.make(mood, fl || this.flavor);
    switch (c.kind) {
      case 'kick_return': case 'kick_in':
        if (nowS() - this.audio.lastDrop > 4 && CH.kickAwayB !== undefined && b - CH.kickAwayB >= 8 && b - this.lastNewBeat >= 16) this.triggerDrop(true, 'kick return');
        CH.kickAwayB = undefined; CH.lastMedium = b; break;
      case 'kick_out':
        if (CH.kickAwayB === undefined) CH.kickAwayB = b;
        if (!fresh && (!F.breakdown || b - CH.lastMedium > 8)) { const fl = this.flavor; this.fade(mk('calm', fl), (fl === 'psy' ? 16 : 8) * P.blendK, 'liquid'); CH.lastMedium = b; }
        break;
      case 'track_change': {
        if (b - this.lastNewBeat < 8 || this.q) { CH.lastMedium = b; break; }      // one new track = one change
        const fl = this.chooseFlavor(false);
        this.fade(mk(F.energy > .55 ? 'hard' : 'mid', fl), (fl === 'psy' ? 8 : 4) * P.blendK);
        CH.lastMedium = b; break;
      }
      case 'bass_change': case 'timbre_change': case 'change':
        if (c.mag >= 2.2 && medOk && this.LY.warm < 8) {
          const mood = F.breakdown ? 'calm' : F.energy > .55 ? 'hard' : 'mid';
          this.fade(mk(mood), (this.flavor === 'psy' ? 8 : 4) * P.blendK); CH.lastMedium = b;
        } else if (smallOk) { this.vary(); CH.lastSmall = b; }
        break;
      default:                                                                       // layer_in / layer_out / hats_*: small
        if (smallOk) { this.vary(); CH.lastSmall = b; }
    }
    this.note('change: ' + label);
  }

  // the engine's events, every frame (same handling as the 2D show)
  handleEvents() {
    const F = this.audio.F, CH = this.CH, P = this.P;
    for (const ev of F.events) {
      if (ev === 'beat') {
        const b = this.b, td = this.toDown(b), t = nowS();
        if (!this.lastNewT) { this.lastNewT = t; this.lastNewBeat = b; }
        // TIMELY CHANGE on a bar boundary counted from the scene's start
        if (this.auto && b >= this.hold && td === 0 && !this.trans && !this.q && !this.rig.dive) {   // a dive finishes first
          const bars = Math.round((b - this.lastNewBeat) / 4), held = t - this.lastNewT;
          if (bars % P.every === 0 || held > P.max) {
            const good = F.build > .35 || this.hype > .6;                           // a build waits for its drop; a hot scene plays on
            if (!(held < P.min || (good && held < P.max))) {
              const mood = this.moodNow();
              if (this.fade(this.make(mood, this.flavor), 8 * P.blendK)) this.note('timely change after ' + bars + ' bars (' + mood + ')');
            }
          }
        }
        // EVOLUTION: up to 2 stages per scene, on the bar's "1"; more likely when the music moves
        const ev2 = this.evo;
        if (this.auto && ev2 && !this.trans && !this.q && td === 0 && b >= ev2.next && ev2.n < 2) {
          const vibe = .15 + .4 * clamp((F.energy - .4) / .5) + .35 * this.hype + (b - CH.layerB <= 8 ? .3 : 0);
          ev2.n++; ev2.next = b + 8 * (P.blendK > 1 ? 2 : 1);
          if (Math.random() < vibe) { this.rig.setMode(this.B ?? 0, null, 0, false, 8 * P.blendK); this.note('evolves: stage ' + ev2.n + ' (camera ' + this.rig.mode + ')'); }
        }
        // FALLBACK only: no musical change for 4+ phrases -> a gentle variation
        const ph = this.S.phrase || 32;
        if (this.auto && b >= this.hold && b % ph === 0 && b - CH.lastAny >= ph * 4 && b - CH.lastVaryFallback >= ph) {
          CH.lastVaryFallback = b; this.vary(); this.note('evolve (no change for ' + Math.round((b - CH.lastAny) / 4) + ' bars)');
        }
      } else if (ev === 'kick') {
        this.flash = Math.max(this.flash, this.S.flashAmt * .05 * F.kick * this.hype);   // kick flash only around drops / peaks
      } else if (ev === 'drop') {
        this.triggerDrop(true, F.source === 'reactor' ? 'reactor drop' : 'drop');
      } else if (typeof ev === 'string' && ev.startsWith('xscene|')) {             // VR headset: the PC's director changed the scene
        if (this.follower) { const [, w, v, beats, cut] = ev.split('|'); this.mirror({ w, v: +v, beats: +beats, cut: cut === '1' }); }
      } else if (typeof ev === 'string' && ev.startsWith('xdrop|')) {              // VR headset: the PC's director dropped
        const [, m, src] = ev.split('|'); this.triggerDrop(true, 'pc:' + (src || 'drop'), m === '' || m === undefined || m === 'undefined' ? undefined : +m);
      } else if (/^classicb?_/.test(ev)) {                                          // ?try=classic: the reactor's classical raw-mix detector
        if (!TRY.has('classic')) continue;
        const fake = TRY.has('fakeout'), isB = /^classicb_/.test(ev);
        if (isB !== fake) continue;                                                 // A/B: ?try=classic,fakeout drives from the twin detector
        const k = ev.slice(isB ? 9 : 8), L = (this.audio.reactor && this.audio.reactor.latest) || {}, c = (fake ? L.classicb : L.classic) || {};
        if (k === 'dip') { CH.dipOn = true; CH.dipT = nowS(); }
        else if (k === 'back') {                                                    // the beat picks up again: a re-punch sized by the dip
          const depth = +(c.depth || 0), kk = clamp(depth / 24, .2, 1);
          CH.dipOn = false; CH.preDropT = 0; CH.backT = nowS(); CH.backK = kk;
          this.flash = Math.max(this.flash, (.15 + .35 * kk) * this.S.flashAmt); this.punch = Math.max(this.punch, kk);
          if (this.auto && this.b - this.lastNewBeat >= 4) {
            if (+(c.down || 0) >= 1 || depth >= 8) { this.fade(this.make(this.hype > .4 ? 'hard' : 'mid', this.flavor), 3, null, true); this.note('pick-up: the new world merges in on the kick'); }
            else this.vary();
          }
          this.note('pick-up after a ' + depth.toFixed(0) + ' dB dip');
        } else if (k === 'drop') {
          CH.dipOn = false;
          this.triggerDrop(true, 'classic: low end slams back after ' + (c.down || '?') + ' s down (' + (c.depth || '?') + ' dB), build: ' + (c.why || '?'), c.depth !== undefined ? clamp((c.depth - 8) / 24) : undefined);
        } else if (k === 'build') { CH.preDropT = nowS(); this.note('classic: build in the vacuum - holding the scene for the drop'); }
      } else if (ev === 'breakdown') {
        if (this.auto && this.b >= this.hold) { const fl = this.flavor === 'peak' ? this.chooseFlavor(false) : this.flavor; this.fade(this.make('calm', fl), (fl === 'psy' ? 16 : 8) * P.blendK, 'liquid'); }
        this.note('BREAKDOWN');
      } else if (ev === 'return') {
        if (!this.blackout) this.mGate = 1;                                            // punch back in
        const qd = F.lastQuietDur || 0;
        if (qd > 2.5) this.onChange({ kind: 'track_change', mag: 3, src: 'local' });
        else if (this.auto) this.triggerDrop(true, 'music back after ' + qd.toFixed(1) + ' s stop');
      } else if (ev === 'change') this.onChange(this.audio.lastChange);
      else if (ev === 'reactor-on') this.note('External reactor: LIVE');
      else if (ev === 'reactor-off') { if (this.S.reactor) this.note('Reactor silent - using in-browser analysis'); }
    }
  }

  // ---------------------------------------------------------------------------------------------- layers (the bars)
  layersTick(dt) {
    const F = this.audio.F, LY = this.LY;
    if (F.silent || (F.quiet || 0) > 2) { LY.warm = 0; LY.n = 0; for (const k of LY.keys) LY.acc[k] = 0; return; }
    for (const k of LY.keys) LY.acc[k] = (LY.acc[k] || 0) + (F[k] || 0) * dt;
    LY.n += dt;
    const b = this.b;
    if (this.toDown(b) !== 0 || b === LY.lastBar || LY.n < .3) return;
    LY.lastBar = b;
    const ins = [], outs = [], barLen = LY.n;
    for (const k of LY.keys) {
      const v = LY.acc[k] / LY.n; LY.acc[k] = 0;
      const r = LY.ref[k] = Math.max(v, (LY.ref[k] || v) * Math.exp(-barLen / 90));     // this layer's usual strength in the song
      const was = !!LY.on[k];
      if (!was && r > .04 && v > .45 * r) { LY.on[k] = true; if ((LY.away[k] || 0) >= 2) ins.push([k, LY.away[k]]); LY.away[k] = 0; LY.held[k] = 0; }
      else if (was && v < .18 * r) { LY.on[k] = false; if ((LY.held[k] || 0) >= 2) outs.push(k); }
      if (!LY.on[k]) LY.away[k] = (LY.away[k] || 0) + 1; else LY.held[k] = (LY.held[k] || 0) + 1;
    }
    LY.n = 0; LY.warm++;
    if (LY.warm > 4 && (ins.length || outs.length)) this.layersChanged(ins, outs);
    const sig = LY.keys.map((k, i) => (LY.on[k] ? 'BLMHKSh'[i] : '.')).join('');
    LY.sig = sig; LY.hist.push(sig); if (LY.hist.length > 64) LY.hist.shift();
    const dist = (a, x) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== x[i]) d++; return d; };
    if (LY.warm <= 4) return;
    if (LY.sec === null) { LY.sec = sig; LY.secBars = 0; LY.nSec = 1; return; }
    LY.secBars++;
    if (dist(sig, LY.sec) >= 2) {
      if (LY.cand && dist(sig, LY.cand) <= 1) LY.cn++; else { LY.cand = sig; LY.cn = 1; }
      if (LY.cn >= 2) { const prev = LY.sec; LY.sec = LY.cand; LY.cand = null; LY.cn = 0; LY.secBars = 0; LY.nSec++; this.onArrangement(prev, LY.sec); }
    } else { LY.cand = null; LY.cn = 0; }
  }
  onArrangement(prev, sig) {
    const LY = this.LY, dens = [...sig].filter((x) => x !== '.').length;
    LY.maxD = Math.max(LY.maxD, dens);
    this.note('section (bars): ' + prev + ' -> ' + sig);
    if (!this.auto || this.b < this.hold) return;
    if (this.b - this.lastNewBeat < this.P.section) return;                          // a section change needs the scene to have run a while
    const mood = dens >= LY.maxD ? 'hard' : dens <= Math.max(1, LY.maxD - 3) ? 'calm' : 'mid';
    if (this.fade(this.make(mood, this.flavor), 4 * this.P.blendK)) this.note('new section: ' + sig + ' (' + mood + ')');
  }
  layersChanged(ins, outs) {
    if (!this.auto || this.b < this.hold) return;
    const kIn = ins.find((x) => x[0] === 'kick');
    if (kIn && kIn[1] >= 4 && nowS() - this.audio.lastDrop > 16) {                  // the beat was really gone (4+ bars)
      this.audio.lastDrop = nowS(); this.triggerDrop(true, 'kick back after ' + kIn[1] + ' bars'); return;
    }
    const did = [], rig = this.rig;
    for (const [k, away] of ins) {
      if (k === 'bass') { rig.ampT = 1.3; did.push('bass in: wider camera swing'); }
      else if (k === 'hat') { this.sparkle = .25; did.push('hats in: sparkle'); }
      else if (k === 'high') { this.sparkle = Math.max(this.sparkle, .15); did.push('highs in: sparkle'); }
      else if (k === 'snare') { rig.snareT = .7; did.push('snare in: sway'); }
      else if (k === 'mid') { this.setPal(this.flavor, nowS()); did.push('mids in: colours move'); }
      else if (k === 'lowmid') { rig.setMode(this.B ?? 0, null, 0, false, 8 * this.P.blendK); did.push('pads in: camera drifts to ' + rig.mode); }
      else if (k === 'kick' && away >= 2) { this.punch = Math.max(this.punch, .5); did.push('kick back: punch'); }
    }
    for (const k of outs) {
      if (k === 'bass') { rig.ampT = 1; did.push('bass out: calmer swing'); }
      else if (k === 'hat' || k === 'high') { this.sparkle = 0; }
      else if (k === 'snare') { rig.snareT = .35; did.push('snare out'); }
    }
    if (ins.length) this.CH.layerB = this.b;
    if (did.length) this.note('layers: ' + did.join(', '));
  }

  // ---------------------------------------------------------------------------------------------- music clock (beats, smoothed)
  clock(F, t) {
    const target = F.beat_count + F.beat_phase;
    const dt = this.tprev === null ? 0 : clamp(t - this.tprev, 0, .1); this.tprev = t;
    if (this.B === null) { this.B = target; return dt; }
    this.B += dt * F.bpm / 60;
    const err = target - this.B;
    if (Math.abs(err) > 1) {
      const old = this.B; this.B = target + 32 * Math.ceil((this.B - target) / 32); this.rig.onResync(this.B, old - this.B);
      if (this.trans) this.trans.B0 += this.B - old;
    } else this.B += err * Math.min(1, dt * 10);                                 // catches the engine's beat corrections in ~0.1 s (main's clock: dt x 12)
    return dt;
  }

  // ---------------------------------------------------------------------------------------------- air pressure
  // The music's pressure (music.js) drives every wire world: the last ~0.7 s of pressure radiates out through the
  // geometry from the world's centre, and a vacuum pulls the pattern in and swirls it (see WireMesh.pushPressure).
  feedPressure(w, F) {
    const z = w.pz, st = w.stage, k = this.S.pressure ?? 1;
    if (!z) return;
    z.on = k > 0 && !!st;
    if (!z.on) return;
    const c = st.kind === 'fly' ? st.look : st.target; z.c[0] = c[0]; z.c[1] = c[1]; z.c[2] = c[2];
    z.R = z.Rm > .5 ? z.Rm : 6;
    z.hist = F.pzHist; z.idx = F.pzIdx;
    const sc = w.isEnclosure ? .35 : 1;
    z.gain = .24 * k * (st.kind === 'fly' ? .5 : 1) * sc;
    z.suck = .5 * k * F.vacuum * sc; z.twist = 1.6 * k * F.vacuum * sc; z.glow = .7 * Math.min(k, 1.5);
  }
  // the patterns change with the pressure: when the sound rushes back into a vacuum, or surges, the form changes
  pressureEvents(F) {
    const CH = this.CH, b = this.b, k = this.S.pressure ?? 1;
    if (!F.pzEvents || !F.pzEvents.length || k <= 0 || this.follower) return;
    if (CH.lastPz === undefined) CH.lastPz = -99;
    for (const ev of F.pzEvents) {
      if (ev.type === 'vacuum') this.note('vacuum');
      else if (ev.type === 'refill' && ev.depth > .6 && ev.dur > .12 && !this.trans && b - CH.lastPz >= 4) {
        CH.lastPz = b; this.cur.vary(); this.punch = 1;
        this.flash = Math.max(this.flash, .15 + .35 * this.S.flashAmt * clamp(ev.dur));
        this.note('refill after ' + ev.dur.toFixed(2) + ' s vacuum: new form');
      } else if (ev.type === 'surge' && !this.trans && b - CH.lastPz >= 16 && b - CH.lastAny >= 8) {
        CH.lastPz = b; this.cur.vary(); this.note('pressure surge: new form');
      }
    }
  }

  // the enclosure: the big shell around every world (js/enclosure.js); the cameras always stay inside it
  enclosureStep(F, t, master) {
    const E = this.encl; if (!E) return;
    E.show(this.S.encl !== false); if (!E.on) return;
    this.feedPressure(E, F); E.setMaster(master); E.update(F, this, t);
    E.contain(this.cam); E.contain(this.camA); E.contain(this.camB);
  }

  // ---------------------------------------------------------------------------------------------- per frame
  step(F, t) {
    const dt = this.clock(F, t), A = this.audio.F, CH = this.CH;
    this.dt = dt;
    this.flavorUpdate(dt);
    if (AE.SMART) { const R = this.audio.reactor, rx = R && R.fresh && R.fresh(t) ? R.latest : null; AE.SMART.update(A, dt, rx); }
    if (!this.follower) {
      if (TRY.has('drops') && AE.MUSICSTUDY) try { AE.MUSICSTUDY.frame(A, dt, this.audio); } catch (e) {}
      if (TRY.has('stems')) {
        const H = CH.lowHist || (CH.lowHist = []);                                // the live low end, last 30 s (stems veto)
        if (!H.length || t - H[H.length - 1][0] > .05) H.push([t, A.bass || 0]); while (H.length && t - H[0][0] > 30) H.shift();
        if (CH.fastDropT > 0 && t - CH.fastDropT > 4) { this.note('stems: did NOT confirm the drop at ' + CH.fastDropSrc); CH.fastDropT = -1e9; }
      }
    }
    this.handleEvents();
    if (!this.trans && this.q && this.b >= this.q.beat) { const q = this.q; this.q = null; this._start(q); }
    this.layersTick(dt);
    F.flavor = this.flavor;
    // hype: the drop sets it, it fades over ~25 s; a build lifts it
    let hT = Math.max(Math.exp(-(t - CH.hypeT) / 25) * CH.hypeMag, .7 * (A.build || 0));
    if (CH.dipOn && t - (CH.dipT || 0) < 20) hT *= .45;                                                  // ?try=classic downhill: ease off
    if (CH.backT) hT = Math.max(hT, (.55 + .4 * (CH.backK || .5)) * Math.exp(-(t - CH.backT) / 10));    // pick-up: back up
    this.hype += (hT - this.hype) * (1 - Math.exp(-dt / (hT > this.hype ? .05 : 1.5)));
    this.eSlow += (clamp(F.energy) - this.eSlow) * (1 - Math.exp(-dt / 4));
    this.punch *= Math.exp(-dt * 4); this.flash *= Math.exp(-dt * 8); this.sparkle *= Math.exp(-dt / 20);
    // master follows the music: a stop inside a song goes dark, long silence keeps a faint glow, the return punches in
    const q = A.quiet || 0, mT = this.blackout ? 0 : q > 5 ? .15 : q > .8 ? 0 : 1;
    this.mGate += (mT - this.mGate) * (1 - Math.exp(-dt / (this.blackout ? .25 : mT < this.mGate ? .3 : .06)));
    const I = this.S.intensity;
    const fk = this.cur.constructor.ownDrop || (this.trans && this.trans.w.constructor.ownDrop) ? .2 : 1;   // worlds that stage their own drop: no white-out
    let master = this.mGate * this.S.bright * (1 + 1.2 * this.flash * fk) * (.7 + .3 * clamp(F.level * 1.6 + .25));
    master *= 1 + ((.04 + .12 * this.hype) * F.kick_env + this.sparkle * F.hat_env) * I;   // the kick thumps a little (more near drops)
    this.rig.motion = this.S.motion;
    this.rig.fpv = this.S.fpv !== false; this.rig.dives = this.S.dives !== false;
    this.rig.update(F, this.B, dt, this.cur, !!this.trans);
    this.pressureEvents(F);
    const T = this.trans;
    this.feedPressure(this.cur, F); if (T) this.feedPressure(T.w, F);
    if (!T) {
      this.master = master; this.cur.setMaster(master); this.cur.update(F, this, t);
      this.rig.pose(this.cur.stage, this.cam, this.cur);
      this.enclosureStep(F, t, master);
      return;
    }
    // ---- both worlds live during the blend
    T.k = this.forceK ?? clamp((this.B - T.B0) / T.beats);                // forceK: test hook (?to=N&tk=0.5)
    const e = smooth(T.k), Aw = this.cur, Bw = T.w;
    const fadeX = T.mode === 'morph' || this.xr;                    // VR has no screen-space blends: always cross-fade
    const mA = fadeX ? master * (1 - smooth(clamp(T.k / .65))) : master;          // overlapping fades:
    const mB = fadeX ? master * smooth(clamp((T.k - .35) / .65)) : master;       // never a dark gap
    this.master = mA; Aw.setMaster(mA); Aw.update(F, this, t);
    this.master = mB; Bw.setMaster(mB); Bw.update(F, this, t);
    this.master = master;
    if (!T.mode) { T.mode = pairMode(Aw, Bw, this.eSlow, { xr: this.xr, hype: this.hype, state: F.state }); this.note('morph: ' + T.mode); }
    this.rig.pose(Aw.stage, this.camA, Aw); this.rig.pose(Bw.stage, this.camB, Bw);
    blendCam(this.cam, this.camA, this.camB, e);
    this.enclosureStep(F, t, master);
    T.e = e;
    if (T.k >= 1) this.finishTrans();
  }
}

// the transition fits the PAIR of scenes (the 2D show's MORPH = 'register' is the backbone):
//   fly-through -> fly-through : a shared forward flight into the next vanishing point (zoom), or the registration morph
//   centred object -> object    : the registration morph, sometimes the 3D particle morph (both are framed alike, so the
//                                 camera blend between the two framings stays sensible)
//   fly-through <-> orbit       : screen space only (registration morph / liquid) - no camera travel between the framings
// THE MUSIC PICKS THE MORPH (random, weighted by the moment): calm / breakdown -> slow liquid and registration morphs;
// a normal groove -> mostly the registration morph (shapes transform into each other) and the 3D particle morph;
// hot (energy, hype after a drop, a drop) -> mostly the 3D PARTICLE MORPH (the world dissolves into streaks that fly and
// re-form as the next one). VR has no screen-space passes: there it is always the 3D particle morph.
export function pairMode(A, B, energy = .5, m = {}) {
  if (m.xr) return 'morph';
  const ka = A.stage && A.stage.kind, kb = B.stage && B.stage.kind, hot = clamp(Math.max((energy - .35) / .5, m.hype || 0, m.state === 'drop' ? 1 : 0));
  const calm = m.state === 'breakdown' ? 1 : clamp((.45 - energy) / .3);
  const W = ka === 'fly' && kb === 'fly' ? [['zoom', .35 + .4 * hot], ['register', .45], ['morph', .2 + .3 * hot]]
    : ka === 'orbit' && kb === 'orbit' ? [['register', .5 - .25 * hot], ['morph', .3 + .6 * hot], ['liquid', .05 + .4 * calm], ['luma', .05 + .1 * calm]]
    : [['register', .55], ['morph', .15 + .35 * hot], ['liquid', .15 + .3 * calm]];
  let r = Math.random() * W.reduce((a, x) => a + x[1], 0); for (const [m, w] of W) { r -= w; if (r <= 0) return m; } return 'register';
}
function blendCam(out, a, b, e) {
  out.position.lerpVectors(a.position, b.position, e);
  out.quaternion.slerpQuaternions(a.quaternion, b.quaternion, e);
  out.up.copy(a.up).lerp(b.up, e);
  out.fov = a.fov + (b.fov - a.fov) * e; out.updateProjectionMatrix();
}
