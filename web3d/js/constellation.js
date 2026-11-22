// AEIOU 3D (web) - CONSTELLATION: in VR, several worlds at once, placed all around you, so wherever the camera goes or
// you look there is always a pattern in view.
//   - the director's world stays the main one, in the middle (unchanged)
//   - SATELLITES: 2..8 more worlds on a big sphere around it (most near your horizon, a few above / below), each turned to
//     show its best side to the middle and slowly orbiting on the music clock; all of them run the usual per-frame music
//     update (beat, kick, spectrum, pressure, drops), slightly dimmer than the main world. Chosen by SMART, like the director.
//   - SWAP TRANSITIONS: when the director picks a world that is a satellite, it FLIES IN to the middle while the old main
//     world FLIES OUT into the free place, both in step with the camera blend (no fade to dark). A world from outside fades
//     in as usual and the old one still flies out to a place. A drop cut: the old world flies out in 1.5 s.
//   - every phrase, on the bar's "1", the satellite that has been there longest fades out and a new one fades in
//   - the number adapts to the headset: one less while the frame rate sags, one more back when there's headroom
// Every world keeps its own coordinates; a satellite is only its group's position / rotation / scale.
import * as THREE from 'three';
import { TAU, clamp, smooth } from './util.js';

const FLY = new Set(['TUNNEL', 'LASERS', 'TERRAIN']);            // fly-through worlds: endless, no centre - never satellites
const DIM = .9;                                                 // satellites a little dimmer than the main world
const SIZE = 10;                                                // a satellite's radius (m)
const RING = 30;                                                // distance from the main world's centre
// places [azimuth deg, elevation deg] about the main world's vertical, in fill order (horizon first)
const SLOTS = [[0, 10], [180, -8], [90, -6], [270, 12], [45, 48], [225, -45], [135, 30], [315, -28]];
// PLACES mode (Theme 2, the nature worlds): the other worlds are neighbouring PLACES, not floating models - life size
// (0.9: they hide their own sky / far parts, the place you are in keeps its sky), upright, standing on the horizon all
// round you at the main place's ground level, each turned to face you. The main place is seen from inside.
const P_SLOTS = [[0, 0], [180, 0], [90, 0], [270, 0], [45, 0], [225, 0], [135, 0], [315, 0]];
const P_RING = 50, P_SCALE = .9;
// OVERLAY mode (Theme 1 + 2): the place you are in is a Theme 2 world; Theme 1's mathematical patterns FLOAT inside it -
// smaller (radius 3.6 m), on a slowly turning ring round the place's centre at different heights, bobbing on the bar,
// each showing its best side to the middle. They fade as the camera comes close. Every phrase one pattern dissolves into
// a new one in the same spot; a drop renews the whole set; a breakdown thins them to one.
const O_SLOTS = [[20, 1.5, 1], [200, -1.2, 1.35], [110, 3.4, .8], [290, -2.6, 1.2], [65, -3.8, 1.5], [245, 4.4, .9]];   // [azimuth deg, height m, distance factor]
const O_SIZE = 3.6, O_DIM = .78;
const I_Q = new THREE.Quaternion(), V0 = new THREE.Vector3(), Z_UP = new THREE.Vector3(0, 0, 1);

export class Constellation {
  constructor(D, S) {
    this.D = D; this.S = S; this.sats = []; this.on = false; this.n = 0; this.c = null; this.lastCur = null; this.lastTrans = null;
    this.lowT = 0; this.highT = 0; this.lastPhrase = null; this.mode = 'orbs'; this.pool = null; this.mirrorList = null; this.seenDrop = null; this.mainR = 10;
    this.up = new THREE.Vector3(0, 0, 1); this.e1 = new THREE.Vector3(); this.e2 = new THREE.Vector3();
    this.tq = new THREE.Quaternion(); this.tv = new THREE.Vector3(); this.tw = new THREE.Vector3();
  }
  get want() { return this.overlay ? clamp(Math.round(this.S.overlays ?? 3), 0, O_SLOTS.length) : clamp(Math.round(this.S.vrMany ?? 5), 0, SLOTS.length); }
  get overlay() { return this.mode === 'overlay'; }
  get places() { return this.mode === 'places'; }
  // a world's centre (its own coordinates) and radius
  static frame(w) {
    const st = w.stage; if (!st || st.kind !== 'orbit') return null;
    return { c: st.target, R: st.R ?? st.dist * .42, el: st.el ? st.el[0] : .4 };
  }
  // the radius a world REALLY draws (85th percentile of its line vertices round its centre), measured once per variant -
  // some declare a small stage radius but draw much more (CUBEFIELD's grid is ~27 m across)
  static extent(w, f) {
    if (w._ext && w._extV === w.variant) return w._ext;
    const d = [], c = f.c;
    for (const m of w.wires || []) {
      const a = m.pos && m.pos.array; if (!a) continue;
      const step = Math.max(3, Math.floor(a.length / 3 / 800) * 3);
      for (let i = 0; i + 2 < a.length; i += step) { const x = a[i] - c[0], y = a[i + 1] - c[1], z = a[i + 2] - c[2]; if (x || y || z) d.push(Math.hypot(x, y, z)); }
    }
    if (d.length < 20) return f.R;
    d.sort((p, q) => p - q);
    w._ext = clamp(d[Math.floor(d.length * .85)], f.R * .5, f.R * 2.5); w._extV = w.variant;   // (capped: some park unused lines far away)
    return w._ext;
  }
  okSat(w) { return !FLY.has(w.name) && !(w.stage && w.stage.kind !== 'orbit') && !w.isEnclosure && (!this.pool || this.pool.includes(w)); }
  busy() { const D = this.D; return new Set([D.cur, D.trans && D.trans.w, D.q && D.q.sc.w, ...this.sats.map((s) => s.w)].filter(Boolean)); }
  pick() {
    const D = this.D, b = this.busy(), mood = D.moodNow ? D.moodNow() : 'mid';
    for (let k = 0; k < 8; k++) { const w = D.make(mood, D.flavor, this.pool).w; if (!b.has(w) && this.okSat(w)) return w; }
    const c = (this.pool || D.worlds).filter((w) => !b.has(w) && this.okSat(w)); return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  }
  freeSlot() { const used = new Set(this.sats.filter((s) => s.a0 > 0 || s.aT > 0).map((s) => s.slot)); for (let i = 0; i < this.n; i++) if (!used.has(i)) return i; return -1; }
  add(w, slot, opts = {}) {
    if (!opts.keep) w.vary();
    const s = { w, slot, a0: opts.a ?? 0, aT: 1, born: this.D.B ?? 0, ph: Math.random() * TAU, tween: null, drive: null, mag: 1 };
    w.show(true); this.sats.push(s); return s;
  }
  remove(s, reset = true) {
    const i = this.sats.indexOf(s); if (i >= 0) this.sats.splice(i, 1);
    if (reset && s.w !== this.D.cur && !(this.D.trans && this.D.trans.w === s.w)) { s.w.show(false); this.identity(s.w); }
  }
  identity(w) { w.group.position.set(0, 0, 0); w.group.quaternion.identity(); w.group.scale.setScalar(1); }
  off() {
    if (!this.on && !this.sats.length) return;
    for (const s of this.sats.slice()) this.remove(s);
    for (const w of this.D.all || this.D.worlds) this.identity(w);
    this.on = false; this.lastCur = null; this.lastTrans = null;
  }
  // the main world's centre in world space, smoothed (a new main world glides the whole constellation over)
  centre(dt) {
    const st = this.D.cur.stage; let c;
    if (st && st.kind === 'orbit') c = st.target;
    else if (st) { const d = this.tv.fromArray(st.look).sub(V0.fromArray(st.pos)).normalize(); c = [st.pos[0] + d.x * 12, st.pos[1] + d.y * 12, st.pos[2] + d.z * 12]; }
    else c = [0, 0, 0];
    if (!this.c) this.c = new THREE.Vector3(...c); else this.c.lerp(this.tv.set(...c), 1 - Math.exp(-dt / 1.5));
    this.up.fromArray((st && st.up) || [0, 0, 1]).normalize();
    this.e1.set(1, 0, 0); if (Math.abs(this.e1.dot(this.up)) > .9) this.e1.set(0, 1, 0);
    this.e1.addScaledVector(this.up, -this.e1.dot(this.up)).normalize(); this.e2.crossVectors(this.up, this.e1);
  }
  // where a satellite sits and how it is turned: {p, q, s} (its centre lands on the slot, its best side faces the middle)
  place(s, B, out) {
    const f = Constellation.frame(s.w); if (!f) return null;
    const F = this.D.music ? this.D.music.F : null, k = F ? F.kick_env || 0 : 0;
    if (this.places) {                                         // a neighbouring place: life size, upright, facing you
      const a = P_SLOTS[s.slot][0] * Math.PI / 180, R = P_RING + Math.max(0, f.R * P_SCALE - 14);
      out.p.copy(this.c).addScaledVector(this.e1, Math.cos(a) * R).addScaledVector(this.e2, Math.sin(a) * R);
      out.q.setFromAxisAngle(Z_UP, a + Math.PI + .25 * Math.sin(s.ph));
      out.s = P_SCALE * (1 + .015 * k);
      out.p.sub(this.tv.fromArray(f.c).multiplyScalar(out.s).applyQuaternion(out.q));
      out.p.addScaledVector(this.up, -out.p.dot(this.up));      // its ground (origin) level with the main place's ground
      return out;
    }
    let dir, size = SIZE;
    if (this.overlay) {                                        // floating inside the place, on a slowly turning ring
      // the ring follows the OPEN SPACE the camera flies in (its distance from the centre), not the world's size: in a
      // city plaza the patterns float in the plaza, in a storm they hang in the rain round you
      const [az, h, dk] = O_SLOTS[s.slot], a = az * Math.PI / 180 + TAU * B / 256, ring = clamp(this.camD * .85, 6, 16) * dk, hk = clamp(ring / 12, .5, 1);   // scattered: each at its own distance
      out.p.copy(this.c).addScaledVector(this.e1, Math.cos(a) * ring).addScaledVector(this.e2, Math.sin(a) * ring)
        .addScaledVector(this.up, (h + 1.1 * Math.sin(TAU * B / 32 + s.ph)) * hk);           // bobbing, one swell per 8 bars
      out.ctr = out.p.clone();
      dir = this.tw.copy(out.p).sub(this.c); const dl = dir.length(); dir.multiplyScalar(1 / Math.max(dl, 1e-3));
      size = clamp(ring * .36, 2.4, O_SIZE); out.size = size;
    } else {
      const [az, el] = SLOTS[s.slot], a = az * Math.PI / 180, e = el * Math.PI / 180;
      dir = this.tw.copy(this.e1).multiplyScalar(Math.cos(e) * Math.cos(a)).addScaledVector(this.e2, Math.cos(e) * Math.sin(a)).addScaledVector(this.up, Math.sin(e));
      out.p.copy(this.c).addScaledVector(dir, RING);
    }
    // best view of this world: from its stage elevation, at an azimuth that turns with the music clock (one turn / 16 bars)
    const spin = s.ph + TAU * B / 64, v = this.tv.set(Math.cos(f.el) * Math.cos(spin), Math.cos(f.el) * Math.sin(spin), Math.sin(f.el));
    out.q.setFromUnitVectors(v, dir.negate());               // that side looks back at the middle
    out.s = size / Math.max(this.overlay ? Constellation.extent(s.w, f) : f.R, 1) * (1 + .05 * k + .08 * this.D.punch);   // breathes on the kick, punches on the drop
    out.p.sub(this.tv.fromArray(f.c).multiplyScalar(out.s).applyQuaternion(out.q));   // the world's own centre -> the slot
    return out;
  }
  apply(w, A, Bt, k) {                                           // transform = mix(A, B) at k (A / B null = identity)
    const g = w.group;
    g.position.copy(A ? A.p : V0.set(0, 0, 0)).lerp(Bt ? Bt.p : this.tv.set(0, 0, 0), k);
    g.quaternion.slerpQuaternions(A ? A.q : I_Q, Bt ? Bt.q : I_Q, k);
    g.scale.setScalar((A ? A.s : 1) + ((Bt ? Bt.s : 1) - (A ? A.s : 1)) * k);
  }
  snapshot(w) { return { p: w.group.position.clone(), q: w.group.quaternion.clone(), s: w.group.scale.x }; }

  step(F, t, fps = 72, hz = 72) {
    const D = this.D, B = D.B ?? 0, dt = D.dt || 1 / 60;
    if (!this.on) { this.on = true; this.n = this.want; this.lastCur = D.cur; this.c = null; }
    // adapt the count to the headset's frame rate
    const bd = F.state === 'breakdown';
    const wantN = this.overlay && bd ? Math.min(4, this.want) : this.want;      // a breakdown thins the floating patterns (never below 4)
    const mf = Constellation.frame(D.cur); if (mf) this.mainR += (mf.R - this.mainR) * (1 - Math.exp(-dt / 2));
    if (fps < hz * .86) { this.lowT += dt; this.highT = 0; } else if (fps > hz * .97) { this.highT += dt; this.lowT = 0; } else { this.lowT = 0; this.highT = 0; }
    if (this.n > wantN) this.n = wantN;
    if (this.overlay && this.n < wantN && this.highT === 0 && this.lowT === 0) this.n = wantN;   // back after the breakdown
    if (this.lowT > 3 && this.n > (this.overlay ? 4 : 2)) { this.n--; this.lowT = 0; }   // never below 4 floating patterns
    if (this.highT > 20 && this.n < wantN) { this.n++; this.highT = 0; }
    for (const s of this.sats) if (s.slot >= this.n && !s.drive) s.aT = 0;   // places beyond the count fade away
    this.centre(dt);
    if (D.cam) { const cd = D.cam.position.distanceTo(this.c); this.camD = this.camD === undefined ? cd : this.camD + (cd - this.camD) * (1 - Math.exp(-dt / 3)); }

    // ---- the director changed the main world
    const T = D.trans;
    if (T && T !== this.lastTrans) {                            // a blend starts: the old world flies out to a place
      this.lastTrans = T;
      const inSat = this.sats.find((s) => s.w === T.w);
      let slot = -1;
      if (inSat) { slot = inSat.slot; T.inSat = this.snapshot(T.w); this.sats.splice(this.sats.indexOf(inSat), 1); }
      else {
        slot = this.freeSlot();
        if (slot < 0 && this.n > 0) { const old = this.oldest(); if (old) { slot = old.slot; old.aT = 0; old.fast = true; } }
      }
      if (slot >= 0 && this.okSat(D.cur)) { const s = this.add(D.cur, slot, { keep: true, a: 1 }); s.drive = T; T.keepA = true; }
    }
    if (!T) this.lastTrans = null;
    if (!T && D.cur !== this.lastCur) {                          // a hard cut (drop): the old world flies out in 1.5 s
      const prev = this.lastCur, was = this.sats.find((s) => s.w === D.cur);
      let slot = -1;
      if (was) { slot = was.slot; this.sats.splice(this.sats.indexOf(was), 1); this.identity(D.cur); }
      const held = prev && this.sats.find((s) => s.w === prev);   // (came out of a blend: already a satellite)
      if (prev && !held && this.okSat(prev) && this.n > 0) {
        if (slot < 0) slot = this.freeSlot();
        if (slot < 0) { const old = this.oldest(); if (old) { slot = old.slot; old.aT = 0; old.fast = true; } }
        if (slot >= 0) { const s = this.add(prev, slot, { keep: true, a: 1 }); s.tween = { from: { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 }, t0: t, dur: 1.5 }; }
      }
    }
    this.lastCur = D.cur;
    if (T && T.inSat) this.apply(T.w, T.inSat, null, smooth(T.k));   // the chosen satellite flies in with the camera blend

    // ---- keep the places filled; every phrase the longest-standing satellite makes room for a new one
    const bar1 = D.toDown && D.toDown(D.b) === 0, ph = Math.floor(D.b / (this.S.phrase || 32));
    if (D.follower && this.mirrorList) this.mirror(this.mirrorList);       // VR headset: the PC's floating patterns
    else {
      if (bar1 && this.lastPhrase !== null && ph !== this.lastPhrase && !T) {
        const old = this.oldest();
        if (old && B - old.born > (this.overlay ? 1 : 2) * (this.S.phrase || 32)) {
          old.aT = 0;
          if (this.overlay) { const w = this.pick(); if (w) this.add(w, old.slot); }   // dissolves into a new one in the same spot
        }
      }
      // a drop renews the whole set of floating patterns, on the drop
      const lastDrop = D.CH ? D.CH.lastDropB : -999;
      if (this.seenDrop === null) this.seenDrop = lastDrop;
      if (this.overlay && lastDrop !== this.seenDrop && B - lastDrop >= 0 && B - lastDrop < 1) {
        for (const old of this.sats.filter((x) => x.aT > 0 && !x.drive)) { old.aT = 0; old.fast = true; const w = this.pick(); if (w) { const n = this.add(w, old.slot); n.fast = true; } }
      }
      this.seenDrop = lastDrop;
      const free = this.freeSlot();
      if (free >= 0 && !this.sats.some((s) => s.a0 < .5 && s.aT > 0 && !s.fast)) { const w = this.pick(); if (w) this.add(w, free); }   // one at a time
    }
    if (bar1) this.lastPhrase = ph;

    // ---- every satellite: the music update, its place, its brightness
    const tmp = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 }, master = D.master;
    for (const s of this.sats.slice()) {
      const w = s.w;
      if (s.drive) {                                             // the old main world flying out (the director updates it)
        if (D.trans !== s.drive) { s.drive = null; w.show(true); }
        else { if (this.place(s, B, tmp)) this.apply(w, null, tmp, smooth(s.drive.k)); w.setMaster(master * (1 - (1 - DIM) * smooth(s.drive.k))); continue; }
      }
      const rate = s.fast ? 1 : s.aT > s.a0 ? 2.5 : 3;
      s.a0 += (s.aT - s.a0) * (1 - Math.exp(-dt / rate * 3));
      if (s.aT === 0 && s.a0 < .02) { this.remove(s); continue; }
      w.show(true);
      D.feedPressure(w, F);
      w.setMaster(master * (this.overlay ? O_DIM * (s.near ?? 1) : DIM) * smooth(s.a0)); w.update(F, D, t);
      if (!this.okSat(w)) { s.aT = 0; s.fast = true; }           // its variant turned into a fly-through: replace it
      if (!this.place(s, B, tmp)) continue;
      if (this.overlay && tmp.ctr && D.cam) {                    // fades as the camera comes close (never fills your face)
        const sz = tmp.size || O_SIZE, dc = D.cam.position.distanceTo(tmp.ctr), nT = clamp((dc - sz * 1.1) / (sz * 1.8));
        s.near = (s.near ?? 1) + (nT - (s.near ?? 1)) * (1 - Math.exp(-dt / .25));
      }
      if (this.places) tmp.p.addScaledVector(this.up, -60 * (1 - smooth(s.a0)));   // a place rises over the horizon / sinks away
      else tmp.s *= .35 + .65 * smooth(s.a0);                    // grows in / shrinks away
      if (s.tween) {
        const k = smooth((t - s.tween.t0) / s.tween.dur); this.apply(w, s.tween.from, tmp, k); if (k >= 1) s.tween = null;
      } else this.apply(w, null, tmp, 1);
    }
    // the director's worlds outside the constellation sit at their own coordinates
    if (!T || !T.inSat) { if (!this.sats.some((s) => s.w === D.cur)) this.identity(D.cur); }
    if (T && !T.inSat && !this.sats.some((s) => s.w === T.w)) this.identity(T.w);
    if (T && T.inSat) T.w.setMaster(master * (DIM + (1 - DIM) * smooth(T.k)));   // a satellite flying in: no fade to dark
  }
  // VR headset following the PC: show exactly the PC's floating patterns. list = [[name, slot, variant], ...]
  mirror(list) {
    const D = this.D, want = new Set(list.map((e) => e[0] + '@' + e[1]));
    for (const s of this.sats) if (s.aT > 0 && !s.drive && !want.has(s.w.name + '@' + s.slot)) s.aT = 0;
    for (const [name, slot, v] of list) {
      if (this.sats.some((s) => s.aT > 0 && s.w.name === name && s.slot === slot)) continue;
      const w = (D.all || D.worlds).find((x) => x.name === name); if (!w || w === D.cur || (D.trans && D.trans.w === w)) continue;
      const old = this.sats.find((s) => s.w === w); if (old) this.remove(old);
      this.add(w, slot); if (v !== undefined) w.variant = v;
    }
  }
  oldest() { return this.sats.filter((s) => !s.drive && s.aT > 0).sort((a, b) => a.born - b.born)[0] || null; }
}
