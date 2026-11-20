// AEIOU 3D (web) - app: control panel (like the 2D show), music engine, director, keys, render loop.
import { makeRenderer } from './gfx.js';
import { Music, now } from './music.js';
import { Director, PATHS, PACE } from './director.js';
import { WORLDS } from './worlds.js';
import { DESIGNS2 } from './worlds2.js';
import { MATH_WORLDS } from './math/index.js';
import { Enclosure } from './enclosure.js';
import { NATURE_WORLDS } from './nature/index.js';
import { choice, clamp } from './util.js';
import { transitionPass, MorphCloud, Register, MODES } from './transitions.js';

const A = window.AEIOU;
const $ = (id) => document.getElementById(id);
const Q = new URLSearchParams(location.search);

// ---------------------------------------------------------------------------------------------- settings (saved)
const DEFAULTS = { gain: 1, intensity: 1, flashAmt: .35, bright: 1, motion: 1, auto: true, phrase: 32, deviceId: '', visLat: 30,
  reactor: true, debug: false, flavor: 'auto', pace: '2d', pressure: 1, fpv: true, dives: true, encl: true };
const SKEY = 'aeiou3d-settings-v2';                       // v2: the 2D director is the default (older saved 'smooth' pace is not carried over)
const S = Object.assign({}, DEFAULTS);
try { Object.assign(S, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) {}
if (Q.has('noreactor')) S.reactor = false;
if (Q.has('debug')) S.debug = true;
if (Q.has('pace') && PACE[Q.get('pace')]) S.pace = Q.get('pace');
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} };

// ---------------------------------------------------------------------------------------------- core objects
const tpass = transitionPass();
const G = makeRenderer($('c'), tpass);
const cloud = new MorphCloud(G.scene);
const reg = new Register();                      // the 2D show's image-registration morph, on the two world renders
const music = new Music(), audio = music.audio, reactor = music.reactor;
audio.visualLatency = S.visLat / 1000;
reactor.onStatus = (s) => { const el = $('reactorSt'); if (el) el.textContent = s; };
let D = null, worlds = [], groups = [], blackout = false;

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
  D.encl = new Enclosure(G.scene);                     // the big shell around every world (camera stays inside)
  setupUI();
  const wn = Q.get('wname');                // test hook: ?wname=CHLADNI picks a world by title
  if (wn !== null) { const w = worlds.find((x) => x.name.toUpperCase() === wn.toUpperCase()); if (w) { D.cut(w); S.auto = false; $('auto').checked = false; } }
  const w0 = Q.get('world');
  if (w0 !== null) { const i = parseInt(w0, 10); if (worlds[i]) { D.cut(worlds[i]); S.auto = false; $('auto').checked = false; } }
  if (Q.has('to')) {                       // test hook: ?world=A&to=B&mode=liquid&tk=0.5
    const w = worlds[parseInt(Q.get('to'), 10)];
    if (w) setTimeout(() => { D.morphTo(w, now(), 8, Q.get('mode') || null); if (Q.has('tk')) D.forceK = parseFloat(Q.get('tk')); }, 800);
  }
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------------------------- frame
let lastTo = null, statT = 0, frames = 0, fps = 0, seqN = 0; const seq = [], t0 = now();
function loop() {
  requestAnimationFrame(loop);
  const t = now();
  const F = music.tick(t);
  if (Q.has('vac')) { const v = +Q.get('vac'); F.vacuum = v; F.pzHist.fill(-.8 * v); }   // test hook: ?vac=0.8 holds a vacuum
  try { D.blackout = blackout; D.step(F, t); } catch (e) { showError(e); return; }
  if (D.trans && D.trans.w !== lastTo) { lastTo = D.trans.w; seq.push(`${(t - t0).toFixed(0)}s ${D.cur.name}->${D.trans.w.name} (${D.trans.mode})`); $('log').textContent = seq.join(' | '); }
  if (!D.trans) lastTo = null;
  render(t);
  frames++; if (t - statT > 1) { fps = frames / (t - statT); frames = 0; statT = t; }
  drawMeter();
  if ((seqN++ & 7) === 0) { drawStatus(); drawDebug(); }
}

// one render per world into its own buffer, then the transition shader composites them (+ bloom)
function render(t) {
  const T = D.trans, R = G.renderer, U = tpass.uniforms;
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
  $('status').textContent = (F.source === 'reactor' ? 'REACTOR + ' : '') + audio.label;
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
function showError(e) { console.error(e); const el = $('err'); el.style.display = 'block'; el.textContent = 'Error: ' + (e && e.stack || e); }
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
  worlds.forEach((w, i) => { const o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '  ' + w.name + '  (' + groupOf(w) + ')'; ws.appendChild(o); });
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
  bind('encl', 'encl', null, () => toast(S.encl ? 'enclosure ON' : 'enclosure OFF'));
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
  const W = worlds, cur = D.trans ? D.trans.w : D.cur, i = W.indexOf(cur), k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown') pick(W[(i + 1) % W.length]);
  else if (k === 'ArrowLeft' || k === 'PageUp') pick(W[(i - 1 + W.length) % W.length]);
  else if (k === 'ArrowUp' || k === 'ArrowDown') {
    const gi = groups.findIndex((g) => i >= g[1] && i < g[2]); const g = groups[(gi + (k === 'ArrowDown' ? 1 : groups.length - 1)) % groups.length]; pick(W[g[1]]); e.preventDefault();
  } else if (/^Digit[0-9]$/.test(e.code)) {
    const d = parseInt(e.code.replace('Digit', ''), 10); const n = (d === 0 ? 10 : d) + (e.shiftKey ? 10 : 0) + (e.altKey || e.ctrlKey ? 20 : 0);
    pick(W[n - 1]); e.preventDefault();
  } else if (k === ' ') { pick(choice(W.filter((w) => w !== cur))); e.preventDefault(); }
  else if (k === 'a' || k === 'A') { S.auto = !S.auto; $('auto').checked = S.auto; D.hold = -1e9; save(); toast(S.auto ? 'AUTO director ON - follows the music' : 'AUTO director OFF - you choose'); }
  else if (k === 'u' || k === 'U') { const L = ['auto', 'psy', 'techno', 'peak']; S.flavor = L[(L.indexOf(S.flavor) + 1) % L.length]; $('flavor').value = S.flavor; save(); toast('flavor: ' + S.flavor); }
  else if (k === 'n' || k === 'N' || k === 'v' || k === 'V') D.vary();
  else if (k === 'e' || k === 'E') {
    if (e.shiftKey) { S.encl = !S.encl; $('encl').checked = S.encl; save(); toast('enclosure ' + (S.encl ? 'ON' : 'OFF')); }
    else if (D.encl) { D.encl.morph(D.B || 0, 4); toast('enclosure: new shape'); }
  }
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
