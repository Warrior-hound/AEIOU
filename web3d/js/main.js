// AEIOU 3D (web) - app: start screen, music source, director, keys, HUD, render loop.
import { makeRenderer, loadProps } from './gfx.js';
import { Music, now } from './music.js';
import { Director } from './director.js';
import { WORLDS } from './worlds.js';
import { PROP_WORLDS } from './props.js';
import { DESIGNS2, OBJECTS } from './worlds2.js';
import { choice } from './util.js';
import { transitionPass, MorphCloud, MODES } from './transitions.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const tpass = transitionPass();
const G = makeRenderer($('c'), tpass);
const cloud = new MorphCloud(G.scene);
const music = new Music(!params.has('noreactor'));
let D = null, worlds = [], groups = [];

const hud = { msg: '', t: -99, on: true, help: false };
const say = (m) => { hud.msg = m; hud.t = now(); };
const label = (w) => { const i = worlds.indexOf(w); const g = groups.find((x) => i >= x[1] && i < x[2]); return `${i + 1}/${worlds.length}  ${w.name}   [${g ? g[0] : ''}]`; };

async function boot() {
  let geos = null;
  try { geos = await loadProps(); } catch (e) { console.warn('props.glb not loaded', e); }
  worlds = [...WORLDS, ...DESIGNS2].map((W) => new W(G.scene));
  const nD = worlds.length;
  worlds.push(...OBJECTS.map((W) => new W(G.scene)));
  const nO = worlds.length;
  if (geos) worlds.push(...PROP_WORLDS.map((W) => new W(G.scene, geos)));
  groups = [['classic', 0, 7], ['designs', 7, nD], ['objects', nD, nO], ['props', nO, worlds.length]];
  D = new Director(worlds, { main: G.camera, a: G.camA, b: G.camB });
  D.onTransEnd = () => cloud.end();
  const w0 = params.get('world');
  if (w0 !== null) { const i = parseInt(w0, 10); if (worlds[i]) { D.cut(worlds[i]); D.auto = false; } }
  if (params.has('to')) {                       // test hook: ?demo&world=A&to=B&mode=liquid&tk=0.5
    const w = worlds[parseInt(params.get('to'), 10)];
    if (w) setTimeout(() => { D.morphTo(w, now(), 8, params.get('mode') || null); if (params.has('tk')) D.forceK = parseFloat(params.get('tk')); }, 800);
  }
  requestAnimationFrame(loop);
}

let lastCur = null, lastTo = null, statT = 0, frames = 0, fps = 0; const seq = [], t0 = now();
function loop() {
  requestAnimationFrame(loop);
  const t = now();
  const [F, ev] = music.tick(t);
  try { D.step(F, ev, t); } catch (e) { showError(e); return; }
  if (D.cur !== lastCur) { lastCur = D.cur; say(label(D.cur)); }
  if (D.trans && D.trans.w !== lastTo) { lastTo = D.trans.w; seq.push(`${(t - t0).toFixed(0)}s ${D.cur.name}->${D.trans.w.name} (${D.trans.mode}, e=${D.eSlow.toFixed(2)})`); $('log').textContent = seq.join(' | '); }
  if (!D.trans) lastTo = null;
  render(t);
  frames++; if (t - statT > 1) { fps = frames / (t - statT); frames = 0; statT = t; }
  drawHud(F, t);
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
  } else {
    R.setRenderTarget(G.rtA); R.render(G.scene, G.camera); U.mode.value = 0;
  }
  R.setRenderTarget(null); U.time.value = t; G.composer.render();
}

function drawHud(F, t) {
  const el = $('hud'); el.style.display = hud.on ? 'block' : 'none';
  const a = t - hud.t < 2.5 ? 1 : Math.max(0, 1 - (t - hud.t - 2.5));
  $('msg').textContent = hud.msg; $('msg').style.opacity = a;
  $('status').textContent = `${{ reactor: 'REACTOR', browser: 'BROWSER AUDIO', demo: 'DEMO SONG' }[F.source]}  ${F.bpm.toFixed(0)} BPM  ${F.state}  ${D.auto ? 'auto' : 'manual'}${D.trans ? '  ' + D.trans.mode + ' ' + Math.round(D.trans.k * 100) + '%' : ''}  ${fps.toFixed(0)} fps`;
  $('help').style.display = hud.help ? 'block' : 'none';
}
function showError(e) { console.error(e); const el = $('err'); el.style.display = 'block'; el.textContent = 'Error: ' + (e && e.stack || e); }
window.addEventListener('error', (e) => showError(e.error || e.message));

// ---------------------------------------------------------------------------------------------- keys
window.addEventListener('keydown', (e) => {
  if (!D) return;
  const t = now(), W = worlds, i = W.indexOf(D.cur), k = e.key;
  let picked = null;
  if (k === 'ArrowRight' || k === 'PageDown') picked = W[(i + 1) % W.length];
  else if (k === 'ArrowLeft' || k === 'PageUp') picked = W[(i - 1 + W.length) % W.length];
  else if (k === 'ArrowUp' || k === 'ArrowDown') {
    const gi = groups.findIndex((g) => i >= g[1] && i < g[2]); const g = groups[(gi + (k === 'ArrowDown' ? 1 : groups.length - 1)) % groups.length]; picked = W[g[1]];
  } else if (/^[0-9]$/.test(k) || /^Digit[0-9]$/.test(e.code)) {
    const d = parseInt(e.code.replace('Digit', ''), 10); const n = (d === 0 ? 10 : d) + (e.shiftKey ? 10 : 0) + (e.altKey || e.ctrlKey ? 20 : 0);
    if (W[n - 1]) picked = W[n - 1]; e.preventDefault();
  } else if (k === ' ') { picked = choice(W.filter((w) => w !== D.cur)); e.preventDefault(); }
  else if (k === 'a' || k === 'A') { D.auto = !D.auto; D.holdBar = -1e9; say(D.auto ? 'AUTO director ON - follows the music' : 'AUTO director OFF - you choose'); }
  else if (k === 'c' || k === 'C') { D.rig.setMode(D.B || 0); say('camera path: ' + D.rig.mode); }
  else if (k === 'v' || k === 'V') { D.cur.vary(); D.pal.set(D.flavor || 'psy', t); say(D.cur.name + '  - variation'); }
  else if (k === 'Enter' || k === 'd' || k === 'D') { D.onEvents({ ...music.lastF, flavor: D.flavor || 'peak', bar_count: D.lastBar }, [['drop', t, { how: 'manual' }]], t); say('DROP'); }
  else if (k === 'h' || k === 'H') hud.on = !hud.on;
  else if (k === 'F1' || k === '/' || k === '?') { hud.help = !hud.help; hud.on = true; e.preventDefault(); }
  else if (k === 'f' || k === 'F') { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); }
  if (picked) { D.goto(picked, t); say(label(D.cur) + (D.auto ? '   (auto resumes in 16 bars)' : '   (auto OFF)')); }
});
const _tick = music.tick.bind(music); music.tick = (t) => { const r = _tick(t); music.lastF = r[0]; return r; };

// ---------------------------------------------------------------------------------------------- start screen
async function start(kind) {
  $('start').style.display = 'none';
  if (kind !== 'demo') {
    try { await music.capture(kind); say(kind === 'mic' ? 'Listening to the microphone' : 'Listening to the shared audio'); }
    catch (e) { say('No audio captured - using the demo song (' + (e.message || e) + ')'); }
  }
  hud.help = true; setTimeout(() => { hud.help = false; }, 10000);
}
$('b-share').onclick = () => start('share');
$('b-mic').onclick = () => start('mic');
$('b-demo').onclick = () => start('demo');
if (params.has('demo')) { $('start').style.display = 'none'; hud.on = !params.has('clean'); }
setInterval(() => { $('reactor').textContent = music.reactor.connected ? 'Reactor connected (ws://localhost:8766) - it will drive the beat.' : 'Reactor not running - the browser will analyse the audio itself.'; }, 500);
boot();
