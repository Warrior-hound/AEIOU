// AEIOU 3D (web) - music-synchronous camera rig + director (same rules as the Blender version).
import { TAU, clamp, smooth, choice, Palette, add, scl, sub, cross, norm, dot } from './util.js';
import { lookAt, setLens } from './gfx.js';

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

export class CameraRig {
  constructor(cam) {
    this.cam = cam; this.mode = 'drift'; this.blend = null; this.blendBeats = 16;
    this.kick = new Spring(28); this.snare = new Spring(22); this.buildk = new Spring(3);
    this.dropB = -99; this.side = 1; this.lastSnare = 0; this.lastPhrase = null; this.az0 = Math.random() * TAU;
  }
  setMode(B, mode = null, offset = 0, instant = false, beats = 16) {
    mode = mode || choice(Object.keys(PATHS).filter((m) => m !== this.mode));
    this.blend = instant ? null : [this.mode, offset, B]; this.blendBeats = beats; this.mode = mode;
  }
  onDrop(B) { this.dropB = B; }                                      // a gentle dolly push, no camera jump
  onResync(B, off) { this.blend = [this.mode, off, B]; }
  sample(B) {
    let p = PATHS[this.mode](B);
    if (this.blend) {
      const [m, off, B0] = this.blend, k = smooth((B - B0) / this.blendBeats);
      if (k >= 1) this.blend = null; else { const q = PATHS[m](B + off); p = q.map((x, i) => x + (p[i] - x) * k); }
    }
    return p;
  }
  // once per frame: the music-driven layers (shared by every world that is on screen)
  update(F, B, dt) {
    const ph = Math.floor(B / 32);
    this.lastPhrase = ph;
    this.p = this.sample(B); this.F = F; this.B = B;
    this.amp = .55 + .3 * clamp(F.energy * 1.3);
    this.k_ = this.kick.step(F.kick_env * (.15 + .25 * F.energy), dt);       // a soft breath on the kick
    if (F.snare_env > .8 && B - this.lastSnare > 1) { this.side = -this.side; this.lastSnare = B; }
    this.s_ = this.snare.step(F.snare_env * this.side * .35, dt);
    this.b_ = this.buildk.step(F.state === 'build' ? F.build : 0, dt);
    const e = B - this.dropB; this.vert = e >= 0 && e < 8 ? .35 * Math.sin(Math.PI * e / 8) : 0;   // slow push over 2 bars
  }
  // frame one world's stage with a camera (any PerspectiveCamera)
  pose(stage, cam) {
    if (!stage || !this.p) return;
    const [a, u, v, w, roll] = this.p, F = this.F, B = this.B, amp = this.amp, kick = this.k_, snare = this.s_, build = this.b_, vertigo = this.vert;
    const spiral = TAU * 1.5 * build * build;
    let lens = stage.lens * (1 - .025 * F.bass);
    if (stage.kind === 'orbit') {
      const [el0, ela] = stage.el;
      const el = clamp(el0 + v * ela * amp + build * .5, -1.35, 1.45);
      const dist = stage.dist * (1 + (w - 1) * amp) * (1 - .06 * kick) * (1 - .4 * build) * (1 - .5 * vertigo);
      const az = this.az0 + a + spiral, t = stage.target;
      const pos = [t[0] + dist * Math.cos(el) * Math.cos(az), t[1] + dist * Math.cos(el) * Math.sin(az), t[2] + dist * Math.sin(el)];
      lookAt(cam, pos, t, roll * (stage.roll ?? .5) * amp + .05 * snare + .3 * build * Math.sin(TAU * B / 8));
      lens *= 1 - .5 * vertigo;
    } else {
      const P = stage.pos, L = stage.look, up = stage.up || [0, 0, 1];
      const f = norm(sub(L, P)); let r = cross(f, up); if (Math.hypot(...r) < 1e-6) r = cross(f, [0, 1, 0]); r = norm(r); const uu = cross(r, f);
      const [sx, sy, sz] = stage.sway;
      const pos = add(add(add(P, scl(r, u * sx * amp)), scl(uu, v * sy * amp)), scl(f, (w - 1 + kick * .5 + 3 * vertigo + 2 * build) * Math.max(sz, 1)));
      const look = add(add(L, scl(r, u * sx * amp * .35)), scl(uu, v * sy * amp * .35));
      lookAt(cam, pos, look, (roll + .3 * u * amp) * (stage.roll ?? .5) + .06 * snare + build * .6 * Math.sin(TAU * B / 4), up);
      lens *= 1 - .45 * vertigo;
    }
    setLens(cam, Math.max(8, lens));
  }
}

export class Director {
  // Transitions are musical and seamless: a change starts on a bar line and blends over 1-4 bars while BOTH
  // worlds keep moving; the camera glides from one framing to the other. Drops stay hard cuts on the beat.
  constructor(worlds, cams) {
    this.worlds = worlds; this.pal = new Palette(); this.cur = worlds[0];
    this.cam = cams.main; this.camA = cams.a; this.camB = cams.b;
    this.trans = null; this.punch = 0; this.flash = 0; this.master = 1; this.queued = null;
    this.lastChange = -99; this.lastSwitchBar = 0; this.flavor = null; this.history = []; this.lastBar = -1; this.pending = null;
    this.B = null; this.tprev = null; this.rig = new CameraRig(this.cam); this.auto = true; this.holdBar = -1e9;
    this.eSlow = .5; this.eAtSwitch = .5; this.holdLen = newHold(); this.phraseFlag = false;
    this.cur = worlds[Math.floor(Math.random() * worlds.length)];                     // random first world
    for (const w of worlds) w.show(w === this.cur);
  }
  canAuto() { return this.auto && this.lastBar >= this.holdBar; }
  // random, weighted by the music: flavor fit x how well the world's calmness matches the energy, never a recent one
  pick(F, calm = null) {
    const c = this.worlds.filter((w) => w !== this.cur && (!this.trans || w !== this.trans.w));
    const target = calm ?? clamp(1 - this.eSlow * 1.15, 0, 1), recent = this.history.slice(-4);
    const wts = c.map((w) => { let s = w.flavors[F.flavor] ?? 1; s *= Math.exp(-(((w.calm - target) / (calm !== null ? .3 : .42)) ** 2)) + .06; if (recent.includes(w.name)) s *= .08; return s; });
    let r = Math.random() * wts.reduce((a, b) => a + b, 0);
    for (let i = 0; i < c.length; i++) { r -= wts[i]; if (r <= 0) return c[i]; }
    return c[c.length - 1];
  }
  finishTrans() {
    const t = this.trans; if (!t) return;
    this.cur.show(false); this.cur = t.w; this.trans = null; if (this.onTransEnd) this.onTransEnd();
  }
  // hard cut (drops): no blend
  cut(w) {
    this.eAtSwitch = this.eSlow; this.holdLen = newHold();
    if (this.trans) { if (this.trans.w !== w) this.trans.w.show(false); this.trans = null; if (this.onTransEnd) this.onTransEnd(); }
    this.history.push(this.cur.name);
    if (w !== this.cur) { this.cur.show(false); this.cur = w; w.vary(); w.show(true); }
  }
  // seamless change: beats = blend length on the music clock
  morphTo(w, now, beats, mode = null) {
    if (w === this.cur && !this.trans) { w.vary(); return; }
    this.eAtSwitch = this.eSlow; this.holdLen = newHold();
    this.rig.setMode(this.B ?? 0, null, 0, false, beats * 1.5);                 // camera path glides with the blend
    if (this.trans) { this.queued = [w, beats, mode]; return; }          // latest wins, right after the running one
    this.history.push(this.cur.name);
    w.vary(); w.show(true);
    this.trans = { w, B0: this.B ?? 0, beats, mode: mode || pickMode(this.eSlow), k: 0, e: 0, fresh: true };
    this.lastChange = now;
  }
  transBeats(F) { return F.flavor === 'psy' ? 32 : 16; }                  // techno / peak: 4 bars, psy / trance: 8 bars
  goto(w, now, holdBars = 16) {
    if (this.trans) this.finishTrans();
    this.morphTo(w, now, 8);
    this.pending = null; this.lastSwitchBar = this.lastBar; this.holdBar = this.lastBar + holdBars;
  }
  onEvents(F, events, now) {
    for (const [ty, at, m] of events) {
      const kind = m && m.kind;
      if (ty === 'drop' || kind === 'kick_return') {
        // drop: no hard cut - a quick but smooth 1-bar blend (only if this world already ran 8 bars), soft flash, slow dolly push
        if (this.canAuto() && !this.trans && F.bar_count - this.lastSwitchBar >= 8) { this.morphTo(this.pick(F, .2), now, 4, choice(['morph', 'luma'])); this.lastSwitchBar = F.bar_count; }
        this.pending = null; this.pal.set(F.flavor, now - .6);
        this.punch = .6; this.flash = .45; this.rig.onDrop(this.B);
      } else if (kind === 'kick_out' || ty === 'breakdown') this.pending = 'calm';
      else if (ty === 'track_change' || kind === 'track_change') { this.pal.set(F.flavor, now); this.pending = 'new'; }
      else if (['timbre_change', 'bass_change', 'layer_in', 'layer_out'].includes(kind)) {
        if (now - this.lastChange > 6) { this.cur.vary(); this.pal.set(F.flavor, now); this.lastChange = now; this.rig.setMode(this.B); }
      } else if (ty === 'lift') { this.punch = Math.max(this.punch, .6); this.phraseFlag = true; }
      else if (ty === 'phrase' && (m.bars || 8) >= 8) this.phraseFlag = true;
    }
  }
  clock(F, now) {
    const target = F.beat_count + F.beat_phase;
    const dt = this.tprev === null ? 0 : clamp(now - this.tprev, 0, .1); this.tprev = now;
    if (this.B === null) { this.B = target; return dt; }
    this.B += dt * F.bpm / 60;
    const err = target - this.B;
    if (Math.abs(err) > 1) {
      const old = this.B; this.B = target + 32 * Math.ceil((this.B - target) / 32); this.rig.onResync(this.B, old - this.B);
      if (this.trans) this.trans.B0 += this.B - old;
    } else this.B += err * Math.min(1, dt * 4);
    return dt;
  }
  step(F, events, now) {
    const dt = this.clock(F, now);
    if (F.flavor !== this.flavor) { this.flavor = F.flavor; this.pal.set(this.flavor, now); }
    this.onEvents(F, events, now);
    if (F.bar_count !== this.lastBar) {
      this.lastBar = F.bar_count;
      if (F.bar_count < this.lastSwitchBar) this.lastSwitchBar = F.bar_count;
      const since = F.bar_count - this.lastSwitchBar, shift = Math.abs(this.eSlow - this.eAtSwitch);
      const go = (calm = null) => { this.morphTo(this.pick(F, calm), now, this.transBeats(F)); this.lastSwitchBar = F.bar_count; };
      if (!this.canAuto()) this.pending = null;
      else if (this.trans || F.state === 'build') { /* never mid-blend or mid-build (the drop will cut) */ }
      else if (this.pending && since >= 8) { const kind = this.pending; this.pending = null; go(kind === 'calm' ? .85 : null); }
      else if (since >= 16 && shift > .3) go();                                   // the energy really moved: follow it
      else if (since >= 16 && this.phraseFlag && Math.random() < .5) go();        // sometimes on a new section
      else if (since >= this.holdLen) go();                                        // otherwise 8-16 bars, random
      this.phraseFlag = false;
      if (!this.trans && this.queued) { const [w, b, m] = this.queued; this.queued = null; this.morphTo(w, now, b, m); }
    }
    this.eSlow += (clamp(F.energy) - this.eSlow) * (1 - Math.exp(-dt / 4));
    this.punch *= Math.exp(-dt * 4); this.flash *= Math.exp(-dt * 9);
    let master = F.silence ? 0 : 1;
    master *= (1 + 1.2 * this.flash) * (.7 + .3 * clamp(F.level * 1.6 + .25));    // steady brightness, soft flashes
    this.dt = dt;
    this.rig.update(F, this.B, dt);
    const T = this.trans;
    if (!T) {
      this.master = master; this.cur.setMaster(master); this.cur.update(F, this, now);
      this.rig.pose(this.cur.stage, this.cam);
      return;
    }
    // ---- both worlds live during the blend
    T.k = this.forceK ?? clamp((this.B - T.B0) / T.beats);                // forceK: test hook (?to=N&tk=0.5)
    const e = smooth(T.k), A = this.cur, Bw = T.w;
    const mA = T.mode === 'morph' ? master * (1 - smooth(clamp(T.k / .65))) : master;          // overlapping fades:
    const mB = T.mode === 'morph' ? master * smooth(clamp((T.k - .35) / .65)) : master;       // never a dark gap
    this.master = mA; A.setMaster(mA); A.update(F, this, now);
    this.master = mB; Bw.setMaster(mB); Bw.update(F, this, now);
    this.master = master;
    this.rig.pose(A.stage, this.camA); this.rig.pose(Bw.stage, this.camB);
    blendCam(this.cam, this.camA, this.camB, e);
    T.e = e;
    if (T.k >= 1) this.finishTrans();
  }
}

// calm music: long organic blends (liquid / luma / 3D morph); hot music: punchier ones (zoom / dissolve / morph)
const newHold = () => 16 + Math.floor(Math.random() * 17);                  // hold a world 16-32 bars
function pickMode(energy = .5) {
  const hot = clamp((energy - .35) / .5);
  const W = [['morph', .34], ['liquid', .3], ['luma', .26], ['zoom', .04 + .08 * hot]];     // smooth styles only (no noise dissolve)
  let r = Math.random() * W.reduce((a, x) => a + x[1], 0); for (const [m, w] of W) { r -= w; if (r <= 0) return m; } return 'morph';
}
function blendCam(out, a, b, e) {
  out.position.lerpVectors(a.position, b.position, e);
  out.quaternion.slerpQuaternions(a.quaternion, b.quaternion, e);
  out.up.copy(a.up).lerp(b.up, e);
  out.fov = a.fov + (b.fov - a.fov) * e; out.updateProjectionMatrix();
}
