// AEIOU 3D (web) - VR (WebXR, Meta Quest browser) + the music relay from the PC.
//
// VR RIG: the show's camera (director + FPV drone + dives) becomes the FLIGHT PLAN of a comfortable VR rig. Your head
// does the looking; the rig only carries you along it and only ever turns you around the vertical axis (no roll, no
// pitch, no shake - those make people sick). Comfort modes:
//   still - you stand still at a good viewpoint; it moves (teleports with the scene changes)
//   glide - you drift smoothly along the camera path, slowly turned to face the action (default)
//   fly   - follows the camera path closely (dives, orbits): intense
// The worlds are Z-up; WebXR is Y-up, so the rig rotates local +Y onto world +Z.
//
// RELAY: the headset can't hear the PC's music, so the PC page (the one capturing System audio / line-in) sends its
// analysis (the 2D engine's audio.F + events + spectrum) ~60x/s through serve.js (/relay websocket) to the headset page,
// which then runs the director on exactly the same music data. Tick "Send music to VR" on the PC page.
import * as THREE from 'three';

const COMFORT = { still: [0, 0], glide: [.9, 3.0], fly: [.3, .8] };   // [position time constant s, yaw time constant s]

export class VRRig {
  constructor(G, S) {
    this.R = G.renderer; this.S = S;
    this.R.xr.enabled = true;
    this.R.xr.setReferenceSpaceType('local');
    this.dolly = new THREE.Group(); this.dolly.name = 'vr-rig';
    this.cam = new THREE.PerspectiveCamera(70, 1, .05, 400);
    this.dolly.add(this.cam); G.scene.add(this.dolly);
    this.pos = null; this.world = null; this.lift = 0; this.liftT = 0;
    this.up = new THREE.Vector3(0, 0, 1); this.fwdH = new THREE.Vector3(0, 1, 0);       // the rig's vertical + facing
    this.fwd = new THREE.Vector3(); this.tmp = new THREE.Vector3(); this.upT = new THREE.Vector3(); this.m = new THREE.Matrix4();
    this.right = new THREE.Vector3(); this.back = new THREE.Vector3();
    this.onSelect = null; this.onSqueeze = null; this.session = null;
    for (let i = 0; i < 2; i++) {                                   // controllers: trigger / pinch = select, grip = squeeze
      const c = this.R.xr.getController(i); this.dolly.add(c);
      c.addEventListener('selectstart', () => this.onSelect && this.onSelect(i));
      c.addEventListener('squeezestart', () => this.onSqueeze && this.onSqueeze(i));
    }
  }
  get presenting() { return this.R.xr.isPresenting; }
  static async supported() {
    try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch (e) { return false; }
  }
  // VR COLOUR = PC COLOUR: on the PC the worlds render into linear buffers, blend there, and one OutputPass converts the
  // result to sRGB. In the headset three.js (r170) would hand out an RGBA8 buffer and convert only inside its own
  // materials - the worlds' custom shaders would come out far too dark (converting inside every shader instead makes
  // additive glows far too bright: it happens before blending). So: ask for an sRGB-format projection layer (the GPU
  // blends in linear and converts on write, exactly like the PC) and let every shader write linear colour. If the
  // browser refuses that format, it falls back to three's default.
  async enter() {
    if (this.session) { this.session.end(); return; }
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    try { this.R.xr.setFoveation(1); } catch (e) {}
    const R = this.R, layers = s.renderState.layers !== undefined && typeof XRWebGLBinding !== 'undefined';
    this.srgbLayer = false;
    if (layers && !XRWebGLBinding.prototype._aeiouSrgb) {
      const orig = XRWebGLBinding.prototype.createProjectionLayer;
      XRWebGLBinding.prototype._aeiouSrgb = true;
      XRWebGLBinding.prototype.createProjectionLayer = function (init = {}) {
        if (!VRRig.wantSrgb) return orig.call(this, init);
        try { const l = orig.call(this, Object.assign({}, init, { colorFormat: 0x8C43 })); VRRig.gotSrgb = true; return l; }   // SRGB8_ALPHA8
        catch (e) { VRRig.gotSrgb = false; R.outputColorSpace = THREE.SRGBColorSpace; return orig.call(this, init); }          // refused: three's default
      };
    }
    VRRig.wantSrgb = layers; VRRig.gotSrgb = false;
    if (layers) R.outputColorSpace = THREE.LinearSRGBColorSpace;   // shaders write linear; the sRGB layer converts after blending
    try { await R.xr.setSession(s); }
    catch (e) { R.outputColorSpace = THREE.SRGBColorSpace; throw e; }
    this.srgbLayer = VRRig.gotSrgb;
    this.session = s; this.pos = null;
    s.addEventListener('end', () => { R.outputColorSpace = THREE.SRGBColorSpace; this.session = null; this.onEnd && this.onEnd(); });   // the PC's colours again
  }
  // carry the viewer along the show camera (src), comfortably.
  // At the start (and at every scene cut) you are put LEVEL WITH THE MODEL'S CENTRE, facing it; after ~2 s that offset
  // fades out over a few seconds and you ride the camera path (in 'still' you stay centred).
  update(src, world, dt, stage) {
    const mode = COMFORT[this.S.vrComfort] ? this.S.vrComfort : 'glide', [tp, ty] = COMFORT[mode];
    const p = src.position, orbit = stage && stage.kind === 'orbit';
    this.upT.fromArray((stage && stage.up) || [0, 0, 1]).normalize();          // the world's own vertical (tunnel: +Y)
    this.fwd.set(0, 0, -1).applyQuaternion(src.quaternion);
    const jump = this.pos ? this.pos.distanceTo(p) : Infinity;
    const snap = !this.pos || jump > 30 || this.upT.dot(this.up) < .99 || (world !== this.world && (mode === 'still' || jump > 12));
    if (snap) {                                                                // scene cut: teleport, centred on the model
      this.pos = p.clone(); this.up.copy(this.upT);
      const anchor = stage && (orbit ? stage.target : stage.look);
      if (orbit && anchor) {
        this.tmp.fromArray(anchor).sub(p);
        this.lift = this.tmp.dot(this.up);                                     // up/down to the model's centre height
        this.horiz(this.tmp, this.fwdH);                                       // and face it
      } else { this.lift = 0; this.horiz(this.fwd, this.fwdH); }
      this.liftT = 0;
    } else {
      if (mode !== 'still') {
        this.pos.lerp(p, 1 - Math.exp(-dt / tp));
        this.horiz(this.fwd, this.tmp);
        if (this.tmp.dot(this.fwdH) < -.95) this.tmp.addScaledVector(this.right, .2);   // avoid turning through zero
        this.fwdH.lerp(this.tmp, 1 - Math.exp(-dt / ty));
        this.horiz(this.fwdH, this.fwdH);
      }
      this.liftT += dt;
      if (mode !== 'still' && this.liftT > 2) this.lift *= Math.exp(-dt / 2.5);   // then fade into the camera path
    }
    this.world = world;
    this.dolly.position.copy(this.pos).addScaledVector(this.up, this.lift);
    this.right.crossVectors(this.fwdH, this.up).normalize();                   // local X = right, Y = up, -Z = facing
    this.back.copy(this.fwdH).negate();
    this.m.makeBasis(this.right, this.up, this.back);
    this.dolly.quaternion.setFromRotationMatrix(this.m);
    this.dolly.scale.setScalar(this.S.vrScale || 1);
  }
  horiz(v, out) {                                                              // v projected onto the rig's horizontal plane
    out.copy(v).addScaledVector(this.up, -v.dot(this.up));
    if (out.lengthSq() < 1e-8) { out.set(1, 0, 0).addScaledVector(this.up, -this.up.x); }
    return out.normalize();
  }
}

// ---------------------------------------------------------------------------------------------- music relay
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
const unb64 = (str, out) => { const s = atob(str), n = Math.min(s.length, out.length); for (let i = 0; i < n; i++) out[i] = s.charCodeAt(i); };

// TIMING (better than a plain copy of the PC's numbers): every packet carries the PC's send time. The headset learns the
// PC <-> headset clock offset NTP-style (ping / pong through the relay, the round trip with the smallest delay wins), so it
// knows each packet's exact AGE. Every frame the beat is then recomputed as the PC's ACOUSTIC beat + age + the headset's
// OWN display lead (WebXR predictedDisplayTime + a trim): WiFi jitter and the network delay drop out, and the beat is timed
// to the headset's photons, not the PC monitor's (the 2D show's output windows do the same: main js/main.js extrapolate).
// Beat events are made on the headset from that clock; kick / snare / hat envelopes decay by the packet's age.
const PCNOW = () => performance.now() / 1000;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export class Relay {
  constructor() {
    this.url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/relay';
    this.ws = null; this.pkt = null; this.P = null; this.lastRx = 0; this.evq = []; this.outEv = []; this.status = 'off'; this.rate = 0; this.nRx = 0; this.rateT = 0;
    this.id = Math.random().toString(36).slice(2, 10); this.pings = []; this.env = []; this.off = null; this.rtt = null; this.bp = null; this.sending = false;
    this.connect();
    setInterval(() => this.ping(), 500);
  }
  connect() {
    try { this.ws = new WebSocket(this.url); } catch (e) { setTimeout(() => this.connect(), 3000); return; }
    this.ws.onopen = () => { this.status = 'connected'; };
    this.ws.onclose = () => { this.status = 'off'; setTimeout(() => this.connect(), 3000); };
    this.ws.onerror = () => {};
    this.ws.onmessage = (m) => {
      let p; try { p = JSON.parse(m.data); } catch (e) { return; }
      const rx = PCNOW();
      if (p.t === 'ping') { if (this.sending && this.open) this.ws.send(JSON.stringify({ t: 'pong', to: p.from, c: p.c, s: PCNOW() })); return; }
      if (p.t === 'pong') { if (p.to === this.id) this.onPong(p, rx); return; }
      if (p.t !== 'f') return;
      this.pkt = p; this.lastRx = rx; this.nRx++;
      if (p.ev && p.ev.length) this.evq.push(...p.ev);
      if (p.ts !== undefined) {                                   // fallback offset: the lower envelope of (PC send - arrival), last 5 s
        const E = this.env; E.push([rx, p.ts - rx]); while (E.length && rx - E[0][0] > 5) E.shift();
      }
    };
  }
  get open() { return this.ws && this.ws.readyState === 1; }
  live() { return this.lastRx > 0 && PCNOW() - this.lastRx < 1; }   // the PC is sending
  // headset: a clock probe (only while the PC is sending)
  ping() { if (!this.sending && this.open && this.live()) this.ws.send(JSON.stringify({ t: 'ping', from: this.id, c: PCNOW() })); }
  onPong(p, rx) {
    const rtt = rx - p.c; if (!(rtt >= 0) || rtt > 1) return;
    this.pings.push({ rx, rtt, off: p.s - (p.c + rx) / 2 }); while (this.pings.length > 24) this.pings.shift();   // ~12 s
    const best = this.pings.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.off = best.off; this.rtt = best.rtt;
  }
  // PC clock - headset clock (seconds); NTP when pongs came back, else the packet envelope (biased by the one-way delay)
  offset() {
    if (this.off !== null && PCNOW() - this.pings[this.pings.length - 1].rx < 15) return this.off;
    return this.env.length ? Math.max(...this.env.map((e) => e[1])) : null;
  }
  // PC side: send this frame's analysis (call once per frame after audio.update)
  sendFrame(au) {
    const F = au.F; this.sending = true;
    for (const e of F.events) this.outEv.push(e);
    if (!this.open) return;
    const o = {};
    for (const k in F) if (k !== 'fft' && k !== 'wave' && k !== 'events') o[k] = F[k];
    this.ws.send(JSON.stringify({ t: 'f', F: o, fft: b64(F.fft), ev: this.outEv.splice(0), lb: au.lastBeatInt, lc: au.lastChange, th: this.theme || '', sc: this.scene ? this.scene() : null,
      lda: PCNOW() - au.lastDrop, ts: PCNOW(), vl: au.visualLatency }));   // drop as an AGE: the clocks differ
  }
  // headset side: replace the local analysis with the PC's. lead = how far ahead of "now" this headset's frame is seen
  // (s): the beat is aimed at the moment the photons leave the headset's display.
  apply(au, dt, lead = 0) {
    const F = au.F, t = PCNOW();
    if (t - this.rateT > 1) { this.rate = this.nRx / (t - this.rateT || 1); this.nRx = 0; this.rateT = t; }
    this.sending = false;
    const p = this.pkt;
    if (p) {
      this.pkt = null; this.P = p;
      Object.assign(F, p.F);
      if (p.fft) unb64(p.fft, au.fft8);
      if (p.lc !== undefined) au.lastChange = p.lc;
      if (p.lda !== undefined) au.lastDrop = t - p.lda;
      F.source = 'pc';
    }
    const P = this.P; if (!P) return;
    F.fft = au.fft8;
    F.events = this.evq.splice(0).filter((e) => e !== 'beat');   // beats are made here, from the headset's own clock
    const bpm = P.F.bpm || 120, off = this.offset(), vl = P.vl ?? au.visualLatency ?? 0;
    // the packet's age: exact with a clock offset; else time since it arrived (the old behaviour, jitter included)
    const age = clamp(off !== null && P.ts !== undefined ? t + off - P.ts : t - this.lastRx, 0, .5);
    const target = (P.F.beatPos || 0) + (age - vl + lead) * bpm / 60;
    if (this.bp === null || Math.abs(target - this.bp) > .5) this.bp = target;             // first packet / a real jump: snap
    else this.bp += dt * bpm / 60 + (target - (this.bp + dt * bpm / 60)) * Math.min(1, dt * 10);   // else glide (no frame jitter)
    const bp = this.bp, bi = Math.floor(bp);
    F.beatPos = bp; F.beat = bp - bi; F.beatCount = bi; F.bpm = bpm;
    if (au.lastBeatInt === undefined || bi < au.lastBeatInt - 1 || bi > au.lastBeatInt + 4) au.lastBeatInt = bi;
    else if (bi > au.lastBeatInt) { au.lastBeatInt = bi; F.events.push('beat'); }
    // hits decay by the packet's age (the PC set them when it heard them)
    F.kick = (P.F.kick || 0) * Math.exp(-age * 7.5); F.snare = (P.F.snare || 0) * Math.exp(-age * 9); F.hat = (P.F.hat || 0) * Math.exp(-age * 14);
    F.drop = (P.F.drop || 0) * Math.exp(-age / 2.8);
    this.age = age;
  }
}
