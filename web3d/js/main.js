// AEIOU 3D (web) - app: control panel (like the 2D show), music engine, director, keys, render loop.
import { makeRenderer } from './gfx.js';
import { Music, now } from './music.js';
import { Director, PATHS, PACE } from './director.js';
import { WORLDS } from './worlds.js';
import { DESIGNS2 } from './worlds2.js';
import { MATH_WORLDS } from './math/index.js';
import { NATURE_WORLDS } from './nature/index.js';
import { choice, clamp } from './util.js';
import { transitionPass, MorphCloud, Register, MODES } from './transitions.js';
import { VRRig, Relay } from './vr.js';
import { Constellation } from './constellation.js';

const A = window.AEIOU;
const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);

// ---------------------------------------------------------------------------------------------- settings (saved)
const DEFAULTS = { gain: 1, intensity: 1, flashAmt: .35, bright: 1, motion: 1, auto: true, phrase: 32, deviceId: '', visLat: 30,
  reactor: true, debug: false, flavor: 'auto', pace: '2d', pressure: 1, fpv: true, dives: true,
  vrSend: false, vrComfort: 'glide', vrScale: 1, smart: true, vrLat: 0, vrMany: 0, theme: 'math', overlays: 5 };
const SKEY = 'aeiou3d-settings-v2';                       // v2: the 2D director is the default (older saved 'smooth' pace is not carried over)
const S = Object.assign({}, DEFAULTS);
try { Object.assign(S, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) {}
if (Q.has('noreactor')) S.reactor = false;
if (Q.has('debug')) S.debug = true;
if (Q.has('pace') && PACE[Q.get('pace')]) S.pace = Q.get('pace');
if (Q.has('vrsend')) S.vrSend = true;
// SENDING to the VR headset is automatic: any page that HEARS real music (browser capture, or main's reactor hearing the
// PC) streams it; a page without music (the headset) follows. The 'Send music to VR' box forces it on.
const sending = () => !!(S.vrSend || (audio && (audio.mode !== 'demo' || audio.reactorActive)));
if (Q.has('vrscale')) S.vrScale = clamp(parseFloat(Q.get('vrscale')) || 1, .2, 5);
// THEMES: the show runs ONE theme at a time - the director, the satellites / places, the world list, keys and the VR
// trigger only use that theme's worlds. Chosen in the panel (saved) or by the URL (?theme=worlds / ?theme=math, as the
// start_theme*.bat files do). The PC sends its theme to the VR headset with the music, so the headset follows it.
//   math   = THEME 1, the mathematical meshes (classic, designs, math)
//   combo  = THEME 1 + 2: you are inside a Theme 2 world (seen from inside, morphing into the next on the music) and
//            Theme 1's mathematical patterns float around inside it (constellation.js overlay mode)
//   worlds = THEME 2, the 13 nature worlds - laid out as PLACES all around you (life size, upright, on the horizon), and
//            the main place is seen from INSIDE (its immersive camera variants), so you feel you are in these places
const THEMES = { math: (w) => groupOf(w) !== 'nature', worlds: (w) => groupOf(w) === 'nature', combo: (w) => groupOf(w) === 'nature' };
const IMMERSE = {   // nature world -> its camera variants (variant % 4) that put you inside the place
  REEF: [1, 2], THUNDERSTORM: [0, 1], 'NEON CITY': [1, 2], 'BLACK HOLE': [2], 'ICE CAVE': [0, 2, 3], VOLCANO: [1, 2],
  'FIREFLY FOREST': [0, 1, 2], NEURONS: [1, 2], AURORA: [2, 3], CLOUDSCAPE: [2], 'SOLAR SYSTEM': [0, 2], 'SEA NETTLE': [1, 2] };
if (Q.has('theme') && THEMES[Q.get('theme')]) S.theme = Q.get('theme');
let theme = THEMES[S.theme] ? S.theme : 'math', immerse = false;
function installImmerse() {             // every nature world's vary() skips to an inside view while Theme 2 runs
  for (const w of worlds) {
    const set = IMMERSE[w.name]; if (!set || w._immerseVary) continue;
    const base = w.vary.bind(w); w._immerseVary = true;
    w.vary = () => { base(); for (let n = 0; immerse && n < 4 && !set.includes(((w.variant % 4) + 4) % 4); n++) base(); };
  }
}
function applyTheme(t) {
  theme = THEMES[t] ? t : 'math'; relay.theme = theme; immerse = theme === 'worlds' || theme === 'combo';
  const list = worlds.filter(THEMES[theme]);
  D.worlds = list; many.mode = theme === 'combo' ? 'overlay' : theme === 'worlds' ? 'places' : 'orbs';
  many.pool = theme === 'combo' ? worlds.filter(THEMES.math) : null;      // the floating patterns come from Theme 1
  for (const s of many.sats.slice()) many.remove(s);                    // the other theme's satellites go at once
  if (!list.includes(D.cur)) D.cut(D.make('mid', D.flavor).w); else if (immerse) D.cur.vary();
  fillWorldSel();
  const el = $('theme'); if (el && el.value !== theme) el.value = theme;
  toast('Theme ' + (theme === 'combo' ? '1 + 2: math patterns floating in the 3D worlds' : theme === 'worlds' ? '2: 3D worlds' : '1: math meshes') + ' (' + list.length + ' worlds)');
}
function fillWorldSel() {
  const ws = $('worldSel'); if (!ws) return; ws.innerHTML = '';
  (D ? D.worlds : worlds).forEach((w) => { const o = document.createElement('option'); o.value = worlds.indexOf(w); o.textContent = (worlds.indexOf(w) + 1) + '  ' + w.name + '  (' + groupOf(w) + ')'; ws.appendChild(o); });
}
if (!S.oneWorld) { S.vrMany = 0; S.oneWorld = true; }
if (!(S.overlays >= 4)) S.overlays = 5;                  // Theme 1 + 2: at least 4 floating patterns     // one world at a time (the 'worlds around' layout is now opt-in)
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} };

// ---------------------------------------------------------------------------------------------- core objects
const tpass = transitionPass();
const G = makeRenderer($('c'), tpass);
const cloud = new MorphCloud(G.scene);
const reg = new Register();                      // the 2D show's image-registration morph, on the two world renders
const music = new Music(), audio = music.audio, reactor = music.reactor;
const vr = new VRRig(G, S);                       // WebXR (Meta Quest): comfortable rig that rides the show camera
const relay = new Relay(); music.relay = relay;   // PC -> headset music data (serve.js /relay)
audio.visualLatency = S.visLat / 1000;
reactor.onStatus = (s) => { const el = $('reactorSt'); if (el) el.textContent = s; };
let D = null, many = null, worlds = [], groups = [], blackout = false;

function toast(msg) {
  const el = $('toast'); if (!el) return;
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 1800);
}
const groupOf = (w) => { const i = worlds.indexOf(w); const g = groups.find((x) => i >= x[1] && i < x[2]); return g ? g[0] : ''; };
const label = (w) => `${worlds.indexOf(w) + 1}/${worlds.length}  ${w.name}  [${groupOf(w)}]`;

async function boot() {
  // patterns only: the real-life objects (worlds2.js OBJECTS) and the physics props (props.js) are not part of the show
  worlds = [...WORLDS, ...DESIGNS2].map((W) => new W(G.scene));
  const nD = worlds.length;
  worlds.push(...MATH_WORLDS.map((W) => new W(G.scene)));
  const nM = worlds.length;
  worlds.push(...NATURE_WORLDS.map((W) => new W(G.scene)));
  groups = [['classic', 0, 7], ['designs', 7, nD], ['math', nD, nM], ['nature', nM, worlds.length]];
  D = new Director(worlds, { main: G.camera, a: G.camA, b: G.camB }, music, S, toast);
  D.onTransEnd = () => cloud.end();
  D.onDrop = (mag, src) => { if (sending()) relay.outEv.push('xdrop|' + (mag === undefined ? '' : (+mag).toFixed(3)) + '|' + String(src || 'drop').replace(/^pc:/, '').replace(/\|/g, '/')); };   // the headset drops on the same kick
  D.onScene = (s) => { if (sending()) relay.outEv.push('xscene|' + s.w + '|' + s.v + '|' + (s.beats || 4) + '|' + (s.cut ? 1 : 0)); };   // the headset mirrors every scene change
  relay.scene = () => ({ w: D.cur.name, v: D.cur.variant, t: D.trans ? D.trans.w.name : '', pf: D.pal.flavor, pi: D.pal.idx,
    ov: many.on ? many.sats.filter((s) => s.aT > 0 && !s.drive).map((s) => [s.w.name, s.slot, s.w.variant]) : [] });   // + the floating patterns
  many = new Constellation(D, S);                     // VR: more worlds all around you (?many shows it on the PC too)
  installImmerse(); applyTheme(theme);
  D.startDetectors();                                  // ?try=drops / stems (the 2D show's optional drop detectors)
  if (Q.has('test')) window.AEIOU3D = { D, music, audio, relay, worlds, S, many, G };   // test hook (headless checks)
  setupUI();
  const wn = Q.get('wname');                // test hook: ?wname=CHLADNI picks a world by title
  if (wn !== null) { const w = worlds.find((x) => x.name.toUpperCase() === wn.toUpperCase()); if (w) { D.cut(w); S.auto = false; $('auto').checked = false; } }
  const w0 = Q.get('world');
  if (w0 !== null) { const i = parseInt(w0, 10); if (worlds[i]) { D.cut(worlds[i]); S.auto = false; $('auto').checked = false; } }
  if (Q.has('to')) {                       // test hook: ?world=A&to=B&mode=liquid&tk=0.5
    const w = worlds[parseInt(Q.get('to'), 10)];
    if (w) setTimeout(() => { D.morphTo(w, now(), 8, Q.get('mode') || null); if (Q.has('tk')) D.forceK = parseFloat(Q.get('tk')); }, 800);
  }
  G.renderer.setAnimationLoop(loop);              // (also drives the headset's frames in VR)
  setupVR();
}

// ---------------------------------------------------------------------------------------------- frame
let xrTarget = null, lastTo = null, statT = 0, frames = 0, fps = 0, seqN = 0; const seq = [], t0 = now();
// BACKGROUND TICK: Chrome freezes requestAnimationFrame when this window is minimised or covered (e.g. you put the headset
// on). While "Send music to VR" is on, a worker timer (not frozen) keeps the music analysis, the director and the stream
// to the headset going whenever no frame has been drawn for 120 ms - only the drawing pauses.
let lastLoopMs = performance.now();
try {
  const tw = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000 / 60);'], { type: 'text/javascript' })));
  tw.onmessage = () => { if (sending() && D && performance.now() - lastLoopMs > 120) loop(undefined, undefined, true); };
} catch (e) {}
function loop(time, xrFrame, bg = false) {
  if (!bg) lastLoopMs = performance.now();
  const t = now();
  xrTarget = G.renderer.getRenderTarget();        // in VR: the headset's framebuffer, set by three.js for this frame
  const snd = sending(); music.relaySend = snd;
  // how far ahead this frame is seen: in VR the headset's own predicted display time (WebXR) + the trim, else the
  // visual latency slider - the relayed beat is aimed at the headset's photons
  const xl = xrFrame && xrFrame.predictedDisplayTime ? clamp((xrFrame.predictedDisplayTime - performance.now()) / 1000, 0, .1) : 0;
  music.lead = vr.presenting ? xl + S.vrLat / 1000 : audio.visualLatency;
  D.follower = !snd && relay.live();   // following the PC: its director decides the drops
  if (D.follower && relay.P && relay.P.th && relay.P.th !== theme) applyTheme(relay.P.th);
  if (D.follower && relay.P && relay.P.sc) {                      // keep in step with the PC's scene (also catches up after joining late)
    const sc = relay.P.sc;
    if (!D.trans && !sc.t && sc.w !== D.cur.name) D.mirror({ w: sc.w, v: sc.v, cut: true, pf: sc.pf });
    else if (!D.trans && sc.w === D.cur.name && sc.v !== D.cur.variant) D.cur.variant = sc.v;
    if (!D.trans || sc.t) D.mirrorPal(sc.pf, sc.pi);
    many.mirrorList = sc.ov || null;
  }   // the headset takes the PC's theme
  const F = music.tick(t);
  if (snd) relay.sendFrame(audio);           // PC: stream this frame's music analysis to the headset
  if (Q.has('vac')) { const v = +Q.get('vac'); F.vacuum = v; F.pzHist.fill(-.8 * v); }   // test hook: ?vac=0.8 holds a vacuum
  try {
    D.blackout = blackout; D.xr = vr.presenting; D.step(F, t);
    if (theme === 'combo' ? S.overlays > 0 : (vr.presenting || Q.has('many')) && S.vrMany > 0) many.step(F, t, fps || 72, (vr.session && vr.session.frameRate) || 72); else many.off();
  } catch (e) { showError(e); return; }
  if (D.trans && D.trans.w !== lastTo) { lastTo = D.trans.w; seq.push(`${(t - t0).toFixed(0)}s ${D.cur.name}->${D.trans.w.name} (${D.trans.mode})`); $('log').textContent = seq.join(' | '); }
  if (!D.trans) lastTo = null;
  if (bg) return;                                 // background tick: no drawing
  render(t);
  frames++; if (t - statT > 1) { fps = frames / (t - statT); frames = 0; statT = t; }
  drawMeter();
  if ((seqN++ & 7) === 0) { drawStatus(); drawDebug(); }
}

// one render per world into its own buffer, then the transition shader composites them (+ bloom)
function render(t) {
  const T = D.trans, R = G.renderer, U = tpass.uniforms;
  if (vr.presenting) {                            // VR: one scene render per eye (no screen-space passes / bloom)
    vr.update(G.camera, D.cur, D.dt || 1 / 72, D.cur.stage);
    D.cur.group.visible = true; if (T) T.w.group.visible = true;
    if (T && T.mode === 'morph') { if (T.fresh) { cloud.begin(D.cur, T.w); T.fresh = false; } cloud.update(T.k, D.master, D.pal, t); }   // the 3D particle morph, in the headset too
    else cloud.end();
    R.setRenderTarget(xrTarget); R.render(G.scene, vr.cam);   // NOT null: null is the page canvas, the headset would stay black
    return;
  }
  if (T && T.mode === 'morph') {
    if (T.fresh) { cloud.begin(D.cur, T.w); T.fresh = false; }
    D.cur.group.visible = true; T.w.group.visible = true; cloud.update(T.k, D.master, D.pal, t);
    R.setRenderTarget(G.rtA); R.render(G.scene, G.camera); U.mode.value = 0;
  } else if (T) {
    cloud.end();
    T.w.group.visible = false; D.cur.group.visible = true; R.setRenderTarget(G.rtA); R.render(G.scene, G.camA);
    D.cur.group.visible = false; T.w.group.visible = true; R.setRenderTarget(G.rtB); R.render(G.scene, G.camB);
    D.cur.group.visible = true; U.mode.value = MODES[T.mode]; U.k.value = T.e;
    if (T.mode === 'register') { reg.step(R, G.rtA.texture, G.rtB.texture, T.regFresh !== false); T.regFresh = false; U.tFld.value = reg.field; }
  } else {
    R.setRenderTarget(G.rtA); R.render(G.scene, G.camera); U.mode.value = 0;
  }
  R.setRenderTarget(null); U.time.value = t; G.composer.render();
}

// ---------------------------------------------------------------------------------------------- panel: status, meter, debug
function drawStatus() {
  const F = audio.F;
  $('fps').textContent = fps.toFixed(0) + ' fps';
  $('status').textContent = (theme === 'combo' ? 'THEME 1+2 | ' : theme === 'worlds' ? 'THEME 2 | ' : 'THEME 1 | ') + (F.source === 'reactor' ? 'REACTOR + ' : '') + audio.label + (D.follower ? ' | following the PC' : '');
  const T = D.trans, b = audio.lastBeatInt;
  $('sceneName').textContent = (T ? `${D.cur.name} -> ${T.w.name} (${T.mode} ${Math.round(T.k * 100)}%)` : label(D.cur)) +
    `  [${D.flavor}]` + (S.auto ? (b < D.hold ? '  [HOLD ' + Math.ceil((D.hold - b) / 4) + ' bars]' : '') : '  [MANUAL]') + (blackout ? '  [BLACKOUT]' : '');
  const cp = $('camPath'); if (cp && document.activeElement !== cp && cp.value !== D.rig.mode) cp.value = D.rig.mode;
}
const mc = $('meter'), mx = mc ? mc.getContext('2d') : null;
function drawMeter() {                                    // same meter as the 2D show
  if (!mx || document.body.classList.contains('uihidden') || document.body.classList.contains('idle')) return;
  const W = mc.width, H = mc.height, F = audio.F;
  mx.clearRect(0, 0, W, H);
  mx.fillStyle = 'rgba(255,255,255,.06)'; mx.fillRect(0, 0, W, H);
  mx.fillStyle = 'rgba(160,120,255,.35)';
  for (let i = 0; i < 128; i++) { const v = F.fft[i * 2] / 255; mx.fillRect(i * (W / 128), H - v * H, W / 128 - .5, v * H); }
  const bars = [['B', F.bass, '#ff3d7f'], ['L', F.lowmid, '#ffb13d'], ['M', F.mid, '#3dffb1'], ['H', F.high, '#3db1ff'],
    ['K', F.kick, '#fff'], ['S', F.snare, '#ff8'], ['h', F.hat, '#8ff'], ['E', F.energy, '#c77dff'], ['U', F.build, '#f80'], ['D', F.drop, '#ff2']];
  bars.forEach((b, i) => {
    const x = 4 + i * 14; mx.fillStyle = 'rgba(0,0,0,.5)'; mx.fillRect(x, 6, 10, H - 20);
    mx.fillStyle = b[2]; const h = clamp(b[1], 0, 1) * (H - 20); mx.fillRect(x, 6 + H - 20 - h, 10, h);
    mx.fillStyle = '#aaa'; mx.font = '9px monospace'; mx.fillText(b[0], x + 2, H - 3);
  });
  const bc4 = ((music.F.bar_beat % 4) + 4) % 4;
  for (let i = 0; i < 4; i++) { mx.fillStyle = i === bc4 ? `rgba(255,255,255,${1 - F.beat * .7})` : 'rgba(255,255,255,.15)'; mx.beginPath(); mx.arc(156 + i * 14, 14, 5, 0, 7); mx.fill(); }
  mx.fillStyle = '#fff'; mx.font = 'bold 18px monospace'; mx.fillText(F.bpm.toFixed(1), 150, 44);
  mx.font = '10px monospace'; mx.fillStyle = F.tapLock ? '#ff2' : '#aaa';
  mx.fillText(F.tapLock ? 'BPM (TAP)' : 'conf ' + Math.round(F.bpmConf * 100) + '%', 150, 58);
  mx.fillStyle = F.breakdown ? '#3db1ff' : '#666';
  mx.fillText(F.breakdown ? 'BREAKDOWN' : (F.silent && audio.mode !== 'demo' ? 'SILENT' : ''), 222, 14);
  mx.fillStyle = F.source === 'reactor' ? '#3dffb1' : '#777'; mx.fillText(F.source.toUpperCase(), 222, 28);
}
function drawDebug() {
  const el = $('debug'); if (!el || !S.debug) return;
  const F = audio.F, LY = D.LY, CH = D.CH, b = audio.lastBeatInt;
  const rs = reactor.enabled ? `${reactor.status} ${reactor.rate.toFixed(0)}msg/s off=${reactor.offset === null ? '-' : reactor.offset.toFixed(4)}s(${reactor.offsetSrc}) rtt=${reactor.rtt === null ? '-' : (reactor.rtt * 1000).toFixed(1)}ms` : 'off';
  el.textContent =
    `FPS ${fps.toFixed(1)}  pace ${S.pace}  auto ${S.auto ? 'on' : 'off'}${b < D.hold ? ' (hold)' : ''}\n` +
    `src ${F.source}  bpm ${F.bpm.toFixed(2)} beat ${F.beatCount} ph ${F.beat.toFixed(2)} bar-beat ${music.F.bar_beat}  visLat ${S.visLat}ms inLat ${(audio.inputLatency * 1000).toFixed(0)}ms\n` +
    `reactor ${rs}\n` +
    `layers ${LY.sig || '-'}  section ${LY.nSec} (${LY.secBars} bars)  recent ${LY.hist.slice(-6).join(' ')}\n` +
    `loud ${(F.loud || 0).toFixed(2)} quiet ${(F.quiet || 0).toFixed(1)}s master ${D.mGate.toFixed(2)}  hype ${D.hype.toFixed(2)}\n` +
    `pressure ${music.F.pressure >= 0 ? '+' : ''}${music.F.pressure.toFixed(2)} ${'#'.repeat(Math.round(Math.max(0, music.F.pressure) * 20))}  vacuum ${music.F.vacuum.toFixed(2)} ${'#'.repeat(Math.round(music.F.vacuum * 20))}
` +
    `E ${F.energy.toFixed(2)} build ${F.build.toFixed(2)} drop ${F.drop.toFixed(2)} ${F.breakdown ? 'BREAKDOWN' : ''}\n` +
    `flavor ${D.flavor} (lock ${S.flavor}) score ${D.FL.score.toFixed(2)} offbass ${(F.offbass || 0).toFixed(2)} acid ${(F.acid || 0).toFixed(2)}${F.flavorHint ? ' hint ' + F.flavorHint : ''}\n` +
    `scene ${D.cur.name} (${D.mood})  ${Math.round((b - D.lastNewBeat) / 4)} bars, ${(now() - D.lastNewT).toFixed(0)} s${D.trans ? '  ->  ' + D.trans.w.name + ' ' + D.trans.mode : ''}${D.q ? '  queued ' + D.q.sc.w.name + ' @' + D.q.beat : ''}\n` +
    `camera ${D.rig.mode}  swing x${D.rig.ampK.toFixed(2)}\n` +
    `changes: ${audio.changeLog.slice(-3).map((c) => c.kind + ' ' + c.mag + (c.src === 'reactor' ? 'R' : '')).join('  ') || '-'}  novelty z ${(audio.novelty || 0).toFixed(2)}\n` +
    `director: ${CH.log.slice(-4).join(' | ')}`;
}
function showError(e) {
  console.error(e); const el = $('err'); el.style.display = 'block'; el.textContent = 'Error: ' + (e && e.stack || e);
  if (!showError.n || showError.n++ < 20) { showError.n = showError.n || 1; remoteLog('ERROR ' + (e && e.stack || e)); }
}
// headset diagnostics: the Quest page reports to the PC server window (you can't see a console inside VR)
function remoteLog(msg) { try { fetch('/log', { method: 'POST', body: String(msg).slice(0, 4000) }); } catch (e) {} }
window.addEventListener('error', (e) => showError(e.error || e.message));

// ---------------------------------------------------------------------------------------------- UI (same layout as the 2D show)
let uiHidden = Q.has('noui') || Q.has('clean'), idleT = performance.now(), helpOn = !uiHidden;
function applyUi() {
  document.body.classList.toggle('uihidden', uiHidden);
  $('help').classList.toggle('on', helpOn && !uiHidden);
  $('debug').classList.toggle('on', !!S.debug);
}
setTimeout(() => { helpOn = false; applyUi(); }, 12000);
window.addEventListener('mousemove', () => { idleT = performance.now(); document.body.classList.remove('idle'); });
setInterval(() => { if (performance.now() - idleT > 4000) document.body.classList.add('idle'); }, 500);
function showCapHelp(on, warn) { const el = $('capHelp'); el.classList.toggle('on', on); el.classList.toggle('warn', !!warn); }
const toggleFs = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); };
const setBlackout = (on) => { blackout = on; toast(on ? 'BLACKOUT' : 'blackout off'); };

function setupUI() {
  const ws = $('worldSel');
  fillWorldSel();
  ws.onchange = () => { pick(worlds[+ws.value]); ws.blur(); };
  const cp = $('camPath');
  Object.keys(PATHS).forEach((m) => { const o = document.createElement('option'); o.value = m; o.textContent = 'Camera: ' + m; cp.appendChild(o); });
  cp.onchange = () => { D.rig.setMode(D.B || 0, cp.value, 0, false, 8); toast('camera path: ' + cp.value); cp.blur(); };
  const bind = (id, key, fmt, cb) => {
    const el = $(id); if (!el) return;
    if (el.type === 'checkbox') el.checked = !!S[key]; else el.value = S[key];
    const show = () => { const v = $(id + 'V'); if (v && fmt) v.textContent = fmt(S[key]); };
    show();
    el.addEventListener('input', () => {
      S[key] = el.type === 'checkbox' ? el.checked : (el.type === 'range' || (el.tagName === 'SELECT' && el.dataset.num) ? +el.value : el.value);
      show(); save(); cb && cb();
    });
    el.addEventListener('change', () => el.blur());
  };
  bind('gain', 'gain', (v) => (+v).toFixed(2) + 'x', () => audio.setGain(S.gain));
  bind('intensity', 'intensity', (v) => (+v).toFixed(2));
  bind('flashAmt', 'flashAmt', (v) => (+v).toFixed(2));
  bind('bright', 'bright', (v) => (+v).toFixed(2));
  bind('motion', 'motion', (v) => (+v).toFixed(2));
  bind('pressure', 'pressure', (v) => (+v).toFixed(2));
  bind('visLat', 'visLat', (v) => v + ' ms', () => { audio.visualLatency = S.visLat / 1000; });
  bind('auto', 'auto', null, () => { D.hold = -1e9; toast(S.auto ? 'AUTO director ON - follows the music' : 'AUTO director OFF - you choose'); });
  bind('phrase', 'phrase'); bind('flavor', 'flavor', null, () => toast('flavor: ' + S.flavor + ' (from the next scene)'));
  bind('pace', 'pace', null, () => toast(PACE[S.pace].label));
  bind('reactor', 'reactor', null, () => reactor.enable(S.reactor));
  bind('fpv', 'fpv', null, () => toast(S.fpv ? 'FPV drone camera ON' : 'FPV drone OFF (cinema camera)'));
  bind('dives', 'dives', null, () => toast(S.dives ? 'dives into the models ON' : 'dives OFF'));
  bind('vrSend', 'vrSend', null, () => toast(S.vrSend ? 'sending this music to the VR headset' : 'not sending to VR'));
  bind('vrComfort', 'vrComfort', null, () => toast('VR comfort: ' + S.vrComfort));
  bind('theme', 'theme', null, () => applyTheme(S.theme));
  bind('overlays', 'overlays', (v) => (+v ? v + '' : 'off'), () => toast(S.overlays ? 'Theme 1 + 2: ' + S.overlays + ' floating patterns' : 'Theme 1 + 2: no floating patterns'));
  bind('vrMany', 'vrMany', (v) => (+v ? v + ' more' : 'off'), () => toast(S.vrMany ? 'VR: up to ' + S.vrMany + ' more worlds around you' : 'VR: one world at a time'));
  bind('vrLat', 'vrLat', (v) => (v > 0 ? '+' : '') + v + ' ms');
  bind('smart', 'smart', null, () => toast(S.smart ? 'SMART: worlds + colours follow the music' : 'smart off (mood + flavor weighting)'));
  audio.setGain(S.gain);
  document.querySelectorAll('#panel button').forEach((b) => b.addEventListener('click', () => b.blur()));

  const fillDevices = async () => {
    try {
      const devs = await audio.listInputs(), ds = $('devSel'), cur = S.deviceId;
      ds.innerHTML = '<option value="">Default input</option>';
      devs.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || ('Input ' + (i + 1)); ds.appendChild(o); });
      ds.value = devs.some((d) => d.deviceId === cur) ? cur : '';
    } catch (e) {}
  };
  fillDevices();
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', fillDevices);
  const err = (e) => { console.error(e); toast(e.message || String(e)); };
  const startMic = () => audio.useMic(S.deviceId).then((l) => { toast(l); fillDevices(); }).catch(err);
  $('devSel').addEventListener('change', () => { S.deviceId = $('devSel').value; save(); $('devSel').blur(); if (audio.mode === 'mic') startMic(); });
  $('btnMic').onclick = startMic;
  $('btnTab').onclick = () => {
    showCapHelp(true);
    audio.useDisplay().then((l) => { showCapHelp(false); toast(l + ' - you can click "Hide" on Chrome\'s sharing bar'); })
      .catch((e) => { if (e && e.noAudio) showCapHelp(true, true); else { showCapHelp(false); err(e); } });
  };
  $('capClose').onclick = () => showCapHelp(false);
  $('btnFile').onclick = () => $('fileIn').click();
  $('fileIn').onchange = () => { const f = $('fileIn').files[0]; if (f) audio.useFile(f).then(toast).catch(err); };
  $('btnDemo').onclick = () => { audio.stop(); toast('DEMO beat (120 BPM)'); };
  $('btnVary').onclick = () => D.vary();
  $('btnDrop').onclick = () => D.triggerDrop(false, 'manual');
  $('btnBlack').onclick = () => setBlackout(!blackout);
  $('btnFs').onclick = toggleFs;
  if (location.protocol === 'file:') toast('Opened from file:// - capture needs http://localhost (run start_web3d.bat)');
  if (S.reactor) reactor.enable(true);
  if (A.STEMBARS) A.STEMBARS.start(audio);      // instrument bars under the meter (spectrum guess; taught by reactor/stems.py on :8771)
  applyUi();
}

// operator pick: blends in over 1 bar; the director holds for 2 phrases (A = director off for good)
function pick(w) {
  if (!w) return;
  D.goto(w);
  toast(label(w) + (S.auto ? '   (director resumes in ' + Math.round(2 * S.phrase / 4) + ' bars)' : '   (auto OFF)'));
}

// ---------------------------------------------------------------------------------------------- keys
window.addEventListener('keydown', (e) => {
  if (!D || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const W = D.worlds, cur = D.trans ? D.trans.w : D.cur, i = W.indexOf(cur), k = e.key;   // this theme's worlds only
  if (k === 'ArrowRight' || k === 'PageDown') pick(W[(i + 1) % W.length]);
  else if (k === 'ArrowLeft' || k === 'PageUp') pick(W[(i - 1 + W.length) % W.length]);
  else if (k === 'ArrowUp' || k === 'ArrowDown') {
    const gs = [...new Set(W.map(groupOf))], gi = gs.indexOf(groupOf(cur)), g = gs[(gi + (k === 'ArrowDown' ? 1 : gs.length - 1)) % gs.length]; pick(W.find((w) => groupOf(w) === g)); e.preventDefault();
  } else if (/^Digit[0-9]$/.test(e.code)) {
    const d = parseInt(e.code.replace('Digit', ''), 10); const n = (d === 0 ? 10 : d) + (e.shiftKey ? 10 : 0) + (e.altKey || e.ctrlKey ? 20 : 0);
    pick(W[n - 1]); e.preventDefault();
  } else if (k === ' ') { pick(choice(W.filter((w) => w !== cur))); e.preventDefault(); }
  else if (k === 'a' || k === 'A') { S.auto = !S.auto; $('auto').checked = S.auto; D.hold = -1e9; save(); toast(S.auto ? 'AUTO director ON - follows the music' : 'AUTO director OFF - you choose'); }
  else if (k === 'u' || k === 'U') { const L = ['auto', 'psy', 'techno', 'peak']; S.flavor = L[(L.indexOf(S.flavor) + 1) % L.length]; $('flavor').value = S.flavor; save(); toast('flavor: ' + S.flavor); }
  else if (k === 'n' || k === 'N' || k === 'v' || k === 'V') D.vary();
  else if (k === 'i' || k === 'I') {
    if (e.shiftKey) { S.dives = !S.dives; $('dives').checked = S.dives; save(); toast('dives ' + (S.dives ? 'ON' : 'OFF')); }
    else { D.rig.planDive(D.B || 0, music.F); toast('dive: ' + D.rig.dive.kind); }
  }
  else if (k === 'g' || k === 'G') { S.fpv = !S.fpv; $('fpv').checked = S.fpv; save(); toast(S.fpv ? 'FPV drone camera ON' : 'FPV drone OFF (cinema camera)'); }
  else if (k === 'c' || k === 'C') { D.rig.setMode(D.B || 0, null, 0, false, 8); toast('camera path: ' + D.rig.mode); }
  else if (k === 'p' || k === 'P') { D.pal.set(D.flavor, now()); toast('palette'); }
  else if (k === 'Enter') D.triggerDrop(false, 'manual');
  else if (k === 't' || k === 'T') toast('tap: ' + audio.tap().toFixed(1) + ' BPM');
  else if (k === 'Backspace') { audio.unlockTempo(); toast('tempo: auto'); e.preventDefault(); }
  else if (k === ',') { audio.nudge(-.05); toast('beat phase -'); }
  else if (k === '.') { audio.nudge(.05); toast('beat phase +'); }
  else if (k === 'z' || k === 'Z') D.flash = 1;
  else if (k === 'b' || k === 'B') setBlackout(!blackout);
  else if (k === 'd' || k === 'D') { S.debug = !S.debug; save(); applyUi(); }
  else if (k === 'h' || k === 'H') { uiHidden = !uiHidden; applyUi(); }
  else if (k === 'F1' || k === '/' || k === '?') { helpOn = !helpOn; applyUi(); e.preventDefault(); }
  else if (k === 'f' || k === 'F') toggleFs();
});

boot();

// ---------------------------------------------------------------------------------------------- VR (Meta Quest)
async function setupVR() {
  const btn = $('btnVR'), go = $('vrGo'), st = $('vrSt');
  const ok = await VRRig.supported();
  const enter = async () => { try { await vr.enter(); remoteLog('VR session started'); } catch (e) { toast('VR: ' + e.message); remoteLog('VR enter failed: ' + e.message); } };
  if (btn) { btn.disabled = !ok; btn.textContent = ok ? 'Enter VR' : 'VR: open this page on the headset'; btn.onclick = enter; }
  const onHeadset = /OculusBrowser|Quest|Pacific/i.test(navigator.userAgent) || Q.has('vr');
  if (go && ok && onHeadset) { go.style.display = 'block'; go.onclick = () => { go.style.display = 'none'; enter(); }; }
  vr.onEnd = () => { remoteLog('VR session ended'); if (go && ok && onHeadset) go.style.display = 'block'; };
  if (!onHeadset) setInterval(() => remoteLog(`PC | theme ${theme} | audio ${audio.mode} | reactor ${audio.reactorActive ? 'LIVE' : 'off'} | sending ${sending()} | link ${relay.open ? 'open' : 'down'} | bpm ${audio.F.bpm.toFixed(1)} | ${D.cur.name}`), 10000);
  if (onHeadset) remoteLog(`headset page loaded: ${location.href} | theme ${theme} | ${navigator.userAgent} | VR supported: ${ok}`);
  setInterval(() => {
    if (!vr.presenting && !onHeadset) return;            // the headset reports every 5 s (also before entering VR)
    const p = vr.dolly.position, c = D.cur;
    remoteLog(`VR ${fps.toFixed(0)} fps | world ${c.name} visible ${c.group.visible} master ${D.master.toFixed(2)} | rig ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} theme ${theme} | following PC ${!!D.follower} | colour ${vr.presenting ? (vr.srgbLayer ? "sRGB layer" : "default") : "-"} | comfort ${S.vrComfort} | around ${many.sats.length}/${many.n} | music ${relay.live() ? 'PC ' + relay.rate.toFixed(0) + '/s, rtt ' + (relay.rtt !== null ? (relay.rtt * 1000).toFixed(0) + ' ms' : '?') + ', age ' + ((relay.age || 0) * 1000).toFixed(0) + ' ms, lead ' + ((music.lead || 0) * 1000).toFixed(0) + ' ms' : 'demo'}`);
  }, 5000);
  vr.onSelect = () => pick(choice(D.worlds.filter((w) => w !== D.cur)));                // trigger / pinch: a new world
  vr.onSqueeze = () => {                                                              // grip: next comfort mode
    const L = ['still', 'glide', 'fly']; S.vrComfort = L[(L.indexOf(S.vrComfort) + 1) % L.length]; save();
    const el = $('vrComfort'); if (el) el.value = S.vrComfort;
  };
  setInterval(() => {
    if (!st) return;
    st.textContent = sending() ? (relay.open ? 'sending to headset' + (audio.reactorActive ? ' (reactor)' : '') : 'no link to server')
      : relay.live() ? `PC music ${relay.rate.toFixed(0)}/s` + (relay.rtt !== null ? ` | clock synced, rtt ${(relay.rtt * 1000).toFixed(0)} ms` : ' | clock: arrival times') + ` | lead ${((music.lead || 0) * 1000).toFixed(0)} ms` : relay.open ? 'linked, no PC music' : 'off';
  }, 500);
}
