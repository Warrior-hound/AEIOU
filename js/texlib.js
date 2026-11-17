// aeiou visualizer - texture library for the TEXTURE-ANIMATOR generators (fully optional)
// Reads assets/tex/manifest.json (tolerant schema). If it is missing or empty, texture generators are excluded.
// Textures load asynchronously (createImageBitmap), upload with mipmaps + anisotropic filtering, LRU VRAM budget.
// Quality rule: textures are only ever sampled at <= ~1.5x magnification (generators scale by u_tdens).
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const TEX = {
  items: [], ready: false, gl: null, cache: new Map(), budgetMB: 600, usedMB: 0, aniso: null, fallback: null, pending: new Set(), debug: [],
  init(gl, url){
    this.gl = gl;
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.fallback = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.fallback);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    fetch(url || 'assets/tex/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(m => {
      if(!m) return;
      const list = Array.isArray(m) ? m : (m.items || m.textures || m.images || []);
      this.items = list.map((t, i) => this._norm(t, i)).filter(t => t && t.src);
      this.ready = this.items.length > 0;
      // prefetch a few so the generators have something sharp the moment they are chosen
      this.items.slice(0, 6).forEach(t => this.request(t.id));
    }).catch(() => {});
  },
  _norm(t, i){
    if(typeof t === 'string') t = { file: t };
    const src = t.file || t.path || t.src || t.url; if(!src) return null;
    const base = 'assets/tex/';
    const full = /^(https?:|\/|assets\/)/.test(src) ? src : base + src;
    return { id: t.id || t.name || ('tex' + i), src: full, src1k: t.file_1k || t.path_1k || (t.file ? base + '_1k/' + t.file : null),
      w: +t.width || +t.w || 0, h: +t.height || +t.h || 0, category: t.category || '', tags: t.tags || [], flavor: t.flavor || 'any',
      mood: t.mood || '', palette: t.palette || [], tileable: !!t.tileable, radial: !!t.radial, phase: String(t.phase || 'any').toLowerCase(),
      aff: Array.isArray(t.aff) ? t.aff : null };
  },
  // usable = loaded + allowed in the current show phase
  usable(show){ return [...this.cache.values()].filter(e => e.tex && this._phaseOk(e.item, show)); },
  count(show){ return this.ready ? this.usable(show).length : 0; },
  _phaseOk(it, show){ return !(show === 'party' && /gather/.test(it.phase)); },
  request(id){
    const it = this.items.find(x => x.id === id); if(!it || this.cache.has(id) || this.pending.has(id)) return;
    this.pending.add(id);
    fetch(it.src).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => createImageBitmap(b, { imageOrientation: 'flipY' })).then(bmp => {
      this.pending.delete(id); this._upload(it, bmp);
    }).catch(() => { this.pending.delete(id); });
  },
  _upload(it, bmp){
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if(this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    const mb = bmp.width * bmp.height * 4 * 1.34 / 1048576;
    this.cache.set(it.id, { item: it, tex: t, w: bmp.width, h: bmp.height, mb, used: performance.now() });
    this.usedMB += mb; bmp.close && bmp.close();
    this._evict();
  },
  _evict(){
    while(this.usedMB > this.budgetMB && this.cache.size > 2){
      let old = null; for(const [k, e] of this.cache) if(!old || e.used < old[1].used) old = [k, e];
      this.gl.deleteTexture(old[1].tex); this.usedMB -= old[1].mb; this.cache.delete(old[0]);
    }
  },
  get(id){ const e = this.cache.get(id); if(e){ e.used = performance.now(); return e; } return null; },
  // SMART pick among loaded textures (and start loading a better match in the background)
  pick(show, flavor, need){
    const sm = A.SMART;
    const score = it => (it.aff && sm ? sm.score(it.aff) : 0) + (it.flavor === flavor ? .3 : it.flavor === 'any' ? 0 : -.3) + (need === 'tile' && !it.tileable ? -2 : 0) + Math.random() * .25;
    const ok = this.items.filter(it => this._phaseOk(it, show));
    const best = ok.slice().sort((a, b) => score(b) - score(a));
    if(best[0] && !this.cache.has(best[0].id)) this.request(best[0].id);
    if(best[1] && !this.cache.has(best[1].id)) this.request(best[1].id);
    const loaded = best.filter(it => this.cache.has(it.id));
    return loaded.length ? loaded[0].id : null;
  },
  // debug / test hook: register a canvas as a texture
  addCanvas(id, canvas, opts){
    const it = Object.assign({ id, src: 'canvas:' + id, w: canvas.width, h: canvas.height, flavor: 'any', phase: 'any', tileable: true, tags: [] }, opts || {});
    this.items.push(it); this.ready = true;
    createImageBitmap(canvas, { imageOrientation: 'flipY' }).then(b => this._upload(it, b));
  }
};
A.TEX = TEX;
})();
