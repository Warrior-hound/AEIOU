// aeiou visualizer - 3D ROOM SIMULATOR (index.html?sim or sim.html)
// Renders the simulated room and throws the two projector outputs onto it with projective
// texturing + shadow maps, so mapping can be judged without the venue.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;

const VS = `#version 300 es
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_nrm;
layout(location = 2) in vec3 a_alb;
uniform mat4 u_mvp;
out vec3 v_pos; out vec3 v_nrm; out vec3 v_alb;
void main(){ v_pos = a_pos; v_nrm = a_nrm; v_alb = a_alb; gl_Position = u_mvp * vec4(a_pos, 1.); }`;

const DEPTH_FS = `#version 300 es
precision highp float;
out vec4 o;
void main(){ o = vec4(1.); }`;

const ROOM_FS = `#version 300 es
precision highp float;
in vec3 v_pos; in vec3 v_nrm; in vec3 v_alb;
uniform sampler2D u_out;
uniform highp sampler2D u_sh0;
uniform highp sampler2D u_sh1;
uniform mat4 u_pv0; uniform mat4 u_pv1;
uniform vec3 u_pp0; uniform vec3 u_pp1;
uniform float u_gain;
uniform float u_two;
uniform int u_self;
out vec4 o;
vec3 proj(mat4 pv, vec3 pp, highp sampler2D sh, float half_){
  vec4 c = pv * vec4(v_pos, 1.);
  if(c.w <= 0.) return vec3(0.);
  vec3 ndc = c.xyz / c.w;
  if(abs(ndc.x) > 1. || abs(ndc.y) > 1.) return vec3(0.);
  vec2 uv = ndc.xy * .5 + .5;
  float d = ndc.z * .5 + .5;
  vec3 L = pp - v_pos;
  float dist = length(L);
  float ndl = max(dot(normalize(v_nrm), L / dist), 0.);
  float bias = .0004 + .0015 * (1. - ndl);
  vec2 ts = 1. / vec2(textureSize(sh, 0));
  float lit = 0.;
  for(int i = -1; i <= 1; i++) for(int j = -1; j <= 1; j++) lit += (d - bias <= texture(sh, uv + vec2(i, j) * ts).r) ? 1. : 0.;
  lit /= 9.;
  vec3 col = texture(u_out, vec2((uv.x + half_) * .5, uv.y)).rgb;
  col = pow(col, vec3(2.2));                // display-referred -> linear light
  return col * lit * ndl * (26. / (dist * dist));
}
void main(){
  if(u_self == 1){ o = vec4(.05, .05, .06, 1.); return; }
  vec3 light = proj(u_pv0, u_pp0, u_sh0, 0.) + proj(u_pv1, u_pp1, u_sh1, 1.) * u_two;
  vec3 c = v_alb * (light * u_gain + vec3(.012, .012, .016));
  c = c / (1. + c);
  o = vec4(pow(c * 1.15, vec3(1. / 2.2)), 1.);
}`;

const BLIT_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_src;
out vec4 o;
void main(){ o = vec4(texture(u_src, v_uv).rgb, 1.); }`;

function boxTris(b, out){
  const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max, c = b.alb;
  const F = (p0, p1, p2, p3, n) => { [p0, p1, p2, p0, p2, p3].forEach(p => out.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2])); };
  F([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  F([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  F([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  F([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  F([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  F([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
}

// extruded convex polygon on a wall (simroom prisms: wall clock disc, triangle panel)
function prismTris(pr, out){
  const c = pr.alb, A3 = pr.wall === 'B' ? (u, y, d) => [d, y, u] : (u, y, d) => [u, y, d];
  const nF = pr.wall === 'B' ? [1, 0, 0] : [0, 0, 1];
  const push = (p, n) => out.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]);
  const P = pr.poly, n = P.length;
  const cx = P.reduce((a, q) => a + q[0], 0) / n, cy = P.reduce((a, q) => a + q[1], 0) / n;
  // winding so the front face is counter-clockwise as seen from the front
  let area = 0; for(let i = 0; i < n; i++){ const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const ccw = (area > 0) !== (pr.wall === 'B');
  for(let i = 0; i < n; i++){
    let a = P[i], b = P[(i + 1) % n]; if(!ccw){ const t = a; a = b; b = t; }
    push(A3(cx, cy, pr.d), nF); push(A3(a[0], a[1], pr.d), nF); push(A3(b[0], b[1], pr.d), nF);
    const ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1;
    const sn = pr.wall === 'B' ? [0, -ex / L, ey / L] : [ey / L, -ex / L, 0];
    const q = [A3(a[0], a[1], 0), A3(b[0], b[1], 0), A3(b[0], b[1], pr.d), A3(a[0], a[1], pr.d)];
    [q[0], q[1], q[2], q[0], q[2], q[3]].forEach(p => push(p, sn));
  }
}

const S = {
  flat: false, yaw: -.72, pitch: .2, dist: 6.6, target: [2.0, 1.25, 1.6],
  init(gl, canvas){
    const R = A.simRoom;
    this.gl = gl;
    const mk = (fs, name) => {
      const p = gl.createProgram();
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if(!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(name, gl.getShaderInfoLog(x)); return x; };
      gl.attachShader(p, sh(gl.VERTEX_SHADER, fs === BLIT_FS ? A.VS : VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error('sim program ' + name + ': ' + gl.getProgramInfoLog(p));
      const u = {}; const loc = n => (n in u) ? u[n] : (u[n] = gl.getUniformLocation(p, n));
      return { p, loc };
    };
    if(R.CORNER){ this.target = [.6, 1.8, .6]; this.dist = 2.7; this.yaw = -.62; this.pitch = -.15; }   // standing in the room, facing the corner
    this.room = mk(ROOM_FS, 'room'); this.depth = mk(DEPTH_FS, 'depth'); this.blit = mk(BLIT_FS, 'blit');
    const v = [];
    R.boxes.forEach(b => boxTris(b, v));
    (R.prisms || []).forEach(p => prismTris(p, v));
    this.nScene = v.length / 9;
    R.projectors.forEach(P => boxTris({ min: [P.pos[0] - .15, P.pos[1] - .06, P.pos[2] - .15], max: [P.pos[0] + .15, P.pos[1] + .06, P.pos[2] + .15], alb: [.05, .05, .05] }, v));
    this.nAll = v.length / 9;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    [0, 1, 2].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); });
    gl.bindVertexArray(null);
    this.sh = [0, 1].map(() => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1024, 1024, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { t, f };
    });
    this.pv = [R.pv(0), R.pv(1)];
    this.shadowsDone = false;
    // orbit controls
    let drag = null;
    canvas.addEventListener('pointerdown', e => { if(this.flat || document.body.classList.contains('mapping')) return; drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if(!drag) return; this.yaw -= (e.clientX - drag[0]) * .005; this.pitch = Math.max(-.2, Math.min(1.2, this.pitch + (e.clientY - drag[1]) * .005)); drag = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('wheel', e => { if(this.flat) return; this.dist = Math.max(2, Math.min(14, this.dist * (1 + Math.sign(e.deltaY) * .08))); e.preventDefault(); }, { passive: false });
    const hint = document.getElementById('simhint'); if(hint) hint.classList.add('on');
  },
  draw(gl, outTex, R){
    const SR = A.simRoom;
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    const cw = gl.canvas.width, ch = gl.canvas.height;
    if(this.flat){
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
      gl.useProgram(this.blit.p); gl.bindVertexArray(R.vao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, outTex); gl.uniform1i(this.blit.loc('u_src'), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }
    gl.bindVertexArray(this.vao);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    if(!this.shadowsDone){
      gl.useProgram(this.depth.p);
      for(let i = 0; i < 2; i++){
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.sh[i].f); gl.viewport(0, 0, 1024, 1024);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(this.depth.loc('u_mvp'), false, this.pv[i]);
        gl.drawArrays(gl.TRIANGLES, 0, this.nScene);
      }
      this.shadowsDone = true;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let t = this.target, cp = Math.cos(this.pitch), fov = 60;
    let eye = [t[0] + Math.sin(this.yaw) * cp * this.dist * -1, t[1] + Math.sin(this.pitch) * this.dist, t[2] + Math.cos(this.yaw) * cp * this.dist];
    if(this.eye){ const P0 = SR.projectors[0]; eye = P0.pos.map((v, k) => v + (k === 1 ? .12 : 0)); t = P0.target; fov = P0.vfov * 1.25; }   // the projector's eye (just above the lens)
    const mvp = SR.mul(SR.perspective(fov, cw / ch, .05, 50), SR.lookAt(eye, t));
    const P = this.room; gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.loc('u_mvp'), false, mvp);
    gl.uniformMatrix4fv(P.loc('u_pv0'), false, this.pv[0]); gl.uniformMatrix4fv(P.loc('u_pv1'), false, this.pv[1]);
    gl.uniform3fv(P.loc('u_pp0'), SR.projectors[0].pos); gl.uniform3fv(P.loc('u_pp1'), SR.projectors[1].pos);
    gl.uniform1f(P.loc('u_gain'), 5.0); gl.uniform1f(P.loc('u_two'), SR.oneProj ? 0 : 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, outTex); gl.uniform1i(P.loc('u_out'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.sh[0].t); gl.uniform1i(P.loc('u_sh0'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.sh[1].t); gl.uniform1i(P.loc('u_sh1'), 2);
    gl.uniform1i(P.loc('u_self'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, this.nScene);
    gl.uniform1i(P.loc('u_self'), 1);
    gl.drawArrays(gl.TRIANGLES, this.nScene, this.nAll - this.nScene);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(R.vao);
  }
};
A.sim = S;
})();
