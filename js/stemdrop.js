// aeiou - STEM DROP detector for the show (?try=stems). Listens to the stem service (reactor/stems.py, ws://127.0.0.1:8771) and
// runs the same causal detector as stems.html / factory/stems_detect4.py (tested on recorded songs: every drop, no false ones):
//   GROOVE = the kick at this song's FULL level 4+ beats in a row. AWAY = time since the groove ran (a fill is short).
//   TENSION = something louder than it ever is in the groove (roll / roll squeeze / synths-riser / vocals, each vs its own level).
//   CUT = kick and roll fall near this song's silence. DROP = after a long away stretch with tension and a cut, the FULL kick
//   is back on 2 beats in a row. A pause (service says idle) resets it: a resume is never a drop.
// Events: A.STEMDROP.onEvent({ k: 'build' | 'cut' | 'drop' | 'groove', why, lag }) - lag = seconds behind the music.
window.AEIOU = window.AEIOU || {};
(function(){
const A = window.AEIOU;
const pw10 = d => Math.pow(10, d / 10), mdb = a => 10 * Math.log10(a.reduce((p, d) => p + pw10(d), 0) / a.length + 1e-12);
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (xs, q) => { const so = xs.slice().sort((a, b) => a - b); return so[Math.min(so.length - 1, Math.floor(q * so.length))]; };
const twoGroups = xs => { const so = xs.slice().sort((a, b) => a - b); let lo = so[Math.floor(.2 * so.length)], hi = so[Math.floor(.8 * so.length)];
  for(let it = 0; it < 30; it++){ const c = (lo + hi) / 2, a = xs.filter(x => x < c), b = xs.filter(x => x >= c); if(!a.length || !b.length) break; lo = mean(a); hi = mean(b); } return [(lo + hi) / 2, lo, hi]; };
const SD = A.STEMDROP = { onEvent: null, connected: false, H: [], S: {}, t: 0, lag: 0 };
function emit(k, why){ if(SD.onEvent) try { SD.onEvent({ k, why, lag: SD.lag }); } catch(e){} }
function reset(){ Object.assign(SD.S, { known: false, run: 0, away: 0, tension: 0, cut: -1e9, saidBuild: false, saidCut: false }); }
reset(); SD.S.lastDrop = -1e9;
function hop(msg){
  const H = SD.H, S = SD.S; SD.t += .5; SD.lag = msg.lag || 0; const t = SD.t;
  const kpk = Math.max(...msg.drumparts.kick), rl = 10 * Math.log10(pw10(mdb(msg.drumparts.snare)) + pw10(mdb(msg.drumparts.hats)) + 1e-12);
  const oth = mdb(msg.stems.other.db), vo = mdb(msg.stems.vocals.db);
  const pr = msg.drumparts.snare.map((d, i) => pw10(d) + pw10(msg.drumparts.hats[i])), sq = mean(pr) / Math.max(...pr);
  H.push({ k: kpk, r: rl, o: oth, v: vo, s: sq }); if(H.length > 4000) H.shift();
  if(H.length < 40) return;                                                   // 20 s of this song first
  const ks = H.map(h => h.k), [c1] = twoGroups(ks), [kc0, kweak] = twoGroups(ks.filter(k => k > c1));
  const top = ks.filter(k => k > kc0), tm = mean(top), kfull = tm - 2 * Math.sqrt(mean(top.map(k => (k - tm) ** 2)));
  S.run = kpk > kfull ? S.run + 1 : 0;
  const groove = H.filter((h, j) => j >= 3 && [0, 1, 2, 3].every(q => H[j - q].k > kfull));
  if(groove.length < 8) return;
  const hi = { r: pct(groove.map(h => h.r), .9), o: pct(groove.map(h => h.o), .9), v: pct(groove.map(h => h.v), .9), s: pct(groove.map(h => h.s), .9) };
  const medR = pct(groove.map(h => h.r), .5), silK = pct(ks, .05), silR = pct(H.map(h => h.r), .05);
  if(S.run >= 4){ if(S.away >= 8) emit('groove', 'groove back'); Object.assign(S, { known: true, away: 0, tension: 0, cut: -1e9, saidBuild: false, saidCut: false }); return; }
  if(!S.known) return;                                                        // after a pause: wait for the groove first
  S.away++;
  const audible = rl > (medR + silR) / 2, now = { r: rl, o: oth, v: vo, s: audible ? sq : 0 };
  const NAME = { r: 'roll', o: 'synths/riser', v: 'vocals', s: 'roll squeezing' }, loud = Object.keys(hi).filter(q => now[q] > hi[q]);
  if(loud.length) S.tension++;
  if(S.away >= 8 && S.tension >= 2 && !S.saidBuild){ S.saidBuild = true; emit('build', loud.map(q => NAME[q]).join(' + ') || 'tension'); }
  if(kpk < (kweak + silK) / 2 && rl < (medR + silR) / 2){ S.cut = t; if(S.saidBuild && !S.saidCut){ S.saidCut = true; emit('cut', 'drums cut'); } }
  if(S.run === 2 && S.away >= 10 && S.tension >= 2 && S.cut >= t - 8 && t - S.lastDrop > 20){
    S.lastDrop = t; emit('drop', `full kick back after ${(S.away / 2).toFixed(0)} s without the groove, ${(S.tension / 2).toFixed(0)} s of tension, drums cut ${(t - S.cut).toFixed(1)} s before`);
  }
}
SD.connect = function(){
  let ws; try { ws = new WebSocket('ws://127.0.0.1:8771'); } catch(e){ setTimeout(SD.connect, 3000); return; }
  ws.onopen = () => { SD.connected = true; };
  ws.onclose = () => { SD.connected = false; setTimeout(SD.connect, 3000); };
  ws.onerror = () => {};
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch(err){ return; } if(m.hello) return; if(m.idle){ reset(); return; } if(m.stems) hop(m); };
};
// ARMED = the stems have heard a real build (no groove 5 s+, something louder than the groove ever is) and no drop yet. Their
// knowledge is ~1.5 s old, which is fine: builds last much longer. The director's own instant detectors fire; this only judges.
SD.armed = () => SD.connected && SD.S.known && SD.S.away >= 10 && SD.S.tension >= 2 && SD.t - SD.S.lastDrop > 20;
SD.cutRecent = () => SD.t - SD.S.cut <= 8;                                 // the drums cut within the last 8 s (as far as the stems know)
SD.hop = hop; SD.reset = reset;                                               // for offline replay tests
})();
