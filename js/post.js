// aeiou visualizer - post-processing shaders
window.AEIOU = window.AEIOU || {};

AEIOU.VS = `#version 300 es
out vec2 v_uv;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

AEIOU.POST = {};

// Layer blend (A1+A2, B1+B2), A->B transition, feedback trails (ping-pong).
AEIOU.POST.comp = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_a1;
uniform sampler2D u_a2;
uniform sampler2D u_b1;
uniform sampler2D u_b2;
uniform sampler2D u_prev;
uniform sampler2D u_fld;                 // MORPH warp field (transition 9), encoded 0.5 + d * 2
uniform int   u_blendA;
uniform int   u_blendB;
uniform float u_amtA;     // layer-2 opacity (0 = single layer)
uniform float u_amtB;
uniform float u_mix;
uniform int   u_trans;
uniform float u_tlin;     // transition progress, linear (u_mix is eased)
uniform float u_tb;       // transition length in beats (beat-stepped transitions hit on every beat)
uniform float u_tseed;    // per-transition random
uniform float u_fb;
uniform float u_zoom;
uniform float u_rot;
uniform float u_hue;
uniform float u_aspect;
uniform vec4  u_view;
uniform vec2  u_texel;
out vec4 o;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float n2(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), u.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), u.x), u.y);
}
vec3 hueShift(vec3 c, float a){
  const vec3 k = vec3(.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1. - ca);
}
float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
// OKLab mixing: blends never pass through grey / mud
vec3 toOk(vec3 c){
  c = max(c, 0.);
  float l = .4122214708 * c.r + .5363325363 * c.g + .0514459929 * c.b;
  float m = .2119034982 * c.r + .6806995451 * c.g + .1073969566 * c.b;
  float s = .0883024619 * c.r + .2817188376 * c.g + .6299787005 * c.b;
  l = pow(l, 1. / 3.); m = pow(m, 1. / 3.); s = pow(s, 1. / 3.);
  return vec3(.2104542553 * l + .7936177850 * m - .0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .8086757660 * s);
}
vec3 fromOk(vec3 c){
  float l = c.x + .3963377774 * c.y + .2158037573 * c.z, m = c.x - .1055613458 * c.y - .0638541728 * c.z, s = c.x - .0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.7076147010 * s);
}
vec3 okMix(vec3 a, vec3 b, float t){ return max(fromOk(mix(toOk(a), toOk(b), t)), 0.); }
float lt(vec3 c){ float l = luma(c); return l / (1. + l); }
vec3 blendL(vec3 a, vec3 b, int m, float k){
  if(k <= 0.) return a;
  b *= k;
  if(m == 0) return a + b;                                            // add
  if(m == 1) return a + b - a * b * .5;                               // screen-ish (HDR safe)
  if(m == 2) return max(a, b);                                        // lighten
  if(m == 3) return abs(a - b) + min(a, b) * .25;                     // difference
  if(m == 4) return mix(b, a, smoothstep(.04, .35, luma(a)));         // b fills a's darkness
  if(m == 5) return a * (.25 + b * 1.6) + b * .1;                     // modulate
  return a + b;
}
vec3 SA(vec2 uv){ return blendL(texture(u_a1, uv).rgb, u_amtA > 0. ? texture(u_a2, uv).rgb : vec3(0.), u_blendA, u_amtA); }
vec3 SB(vec2 uv){ return blendL(texture(u_b1, uv).rgb, u_amtB > 0. ? texture(u_b2, uv).rgb : vec3(0.), u_blendB, u_amtB); }
// ---- helpers for the "wow" transitions 11-19 (screen coords c: centred, aspect-correct)
vec2 toUV(vec2 c){ return (c / vec2(u_aspect, 1.) + .5 - u_view.xy) / u_view.zw; }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float bstep(float x){ float nb = max(floor(u_tb + .5), 1.), b = x * nb; return min(1., (floor(b) + smoothstep(0., .45, fract(b))) / nb); }   // moves on each beat, rests between
vec2 vseed(vec2 id){ return id + .15 + .7 * vec2(h21(id), h21(id + 17.31)); }
vec2 vcell(vec2 p){ vec2 ip = floor(p), best = ip; float d1 = 9.; for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ vec2 id = ip + vec2(i, j); float d = length(p - vseed(id)); if(d < d1){ d1 = d; best = id; } } return best; }
float vedge(vec2 p){ vec2 ip = floor(p); float d1 = 9., d2 = 9.; for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){ float d = length(p - vseed(ip + vec2(i, j))); if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d; } return (d2 - d1) * .5; }
vec3 SBin(vec2 c){ vec2 uv = toUV(c); float ok = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.); return SB(uv) * ok; }
void main(){
  vec2 g = u_view.xy + v_uv * u_view.zw;
  vec3 A = SA(v_uv);
  vec3 col = A;
  if(u_mix > 0.){
    vec3 B = SB(v_uv);
    float m = u_mix;                       // already eased (smootherstep) on the CPU
    bool done = false;
    vec2 c0 = (g - .5) * vec2(u_aspect, 1.);
    float r0 = length(c0);
    if(u_trans == 11){                     // SHATTER: A cracks into glass shards (glowing cracks) that spin, shrink and fly away beat by beat; B behind
      vec2 p = c0 * 4.5, ip = floor(p);
      float tq = bstep(u_tlin), crack = smoothstep(0., .12, u_tlin) * (1. - smoothstep(.7, 1., u_tlin));
      vec3 S = vec3(0.); float hit = 0.;
      for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
        if(hit > 0.) continue;
        vec2 id = ip + vec2(i, j), sd = vseed(id); float r = h21(id + 3.7);
        float pc = clamp(tq * 1.5 - r * .5, 0., 1.); pc = pc * pc * (3. - 2. * pc);
        float sc = 1. - pc; if(sc < .02) continue;
        vec2 drift = (normalize(sd + 1e-4) * .5 + vec2(0., -.35)) * pc * pc;
        vec2 q = sd + rot2(-pc * (r - .5) * 6.) * (p - sd - drift) / sc;
        if(vcell(q) != id) continue;
        float e = vedge(q);
        vec3 a = SA(toUV(q / 4.5)) * (1. + pc * .6);
        S = a + (a * 1.5 + vec3(.35)) * (1. - smoothstep(0., .05 + .04 * pc, e)) * max(crack, pc * (1. - pc) * 3.); hit = 1.;
      }
      vec3 B2 = SB(toUV(c0 / (1.12 - .12 * u_mix))) * smoothstep(0., .5, u_mix);
      col = hit > 0. ? S : B2;
      done = true;
    } else if(u_trans == 12){              // SHOCKWAVE: a refracting ring (with chromatic split and an echo ring) rolls out; B lives inside it
      vec2 dir = c0 / (r0 + 1e-4);
      float R = u_mix * (.5 * sqrt(u_aspect * u_aspect + 1.) + .3) - .04;
      float w = exp(-pow((r0 - R) / .07, 2.)), w2 = exp(-pow((r0 - R * .7) / .05, 2.)) * .5;
      vec2 off = dir * (.09 * w + .05 * w2) * (1. - .5 * u_mix);
      float ins = 1. - smoothstep(R - .03, R + .03, r0);
      vec2 cb = c0 * (1. + .3 * (1. - u_mix));
      vec3 Ar = vec3(SA(toUV(c0 - off * 1.4)).r, SA(toUV(c0 - off)).g, SA(toUV(c0 - off * .6)).b);
      vec3 Br = vec3(SBin(cb + off * 1.4).r, SBin(cb + off).g, SBin(cb + off * .6).b);
      col = mix(Ar, Br, ins) + (Ar + Br) * .6 * (w + w2) + vec3(.3) * w * (1. - u_mix);
      done = true;
    } else if(u_trans == 13){              // KALEIDO FOLD: the screen folds into a spinning kaleidoscope, A turns into B inside it, it unfolds as B
      float f = sin(3.14159265 * u_mix); f = f * f * (3. - 2. * f);
      float N = 6. + 2. * floor(u_tseed * 4.), s = 6.2831853 / N;
      float a = atan(c0.y, c0.x) + f * 1.4 + u_mix * 1.2;
      float af = abs(mod(a, s) - s * .5);
      vec2 cc = mix(c0, r0 * vec2(cos(af), sin(af)) * (1. - .22 * f), f);
      col = okMix(SA(toUV(cc)), SB(toUV(cc)), smoothstep(.4, .6, u_mix));
      float seam = 1. - smoothstep(0., .006, min(af, s * .5 - af) * r0);
      col += (col + vec3(.15)) * seam * f * .5;
      done = true;
    } else if(u_trans == 14){              // VORTEX: A is swirled down a black hole (lensing ring), B is spun back out of it
      float tA = smoothstep(0., .6, u_mix), tB = 1. - smoothstep(.4, 1., u_mix), sw = 7. * exp(-r0 * 2.2), pull = exp(-r0 * 1.5);
      vec3 A2 = SA(toUV(rot2(tA * tA * sw) * c0 * (1. + 2.5 * tA * tA * pull)));
      vec3 B2 = SB(toUV(rot2(-tB * tB * sw) * c0 * (1. + 2.5 * tB * tB * pull)));
      float pk = sin(3.14159265 * u_mix);
      float hole = mix(1., smoothstep(.03, .15, r0), pk);
      float ring = exp(-pow((r0 - .16) / .025, 2.)) * pk;
      col = okMix(A2, B2, smoothstep(.35, .65, u_mix)) * hole + (A2 + B2 + vec3(.15)) * ring * .9;
      done = true;
    } else if(u_trans == 15){              // TILE FLIP: a board of tiles flips over in diagonal waves, beat by beat - A on the front, B on the back
      float ny = 7., nx = ceil(u_aspect * ny * .5);
      vec2 tid = floor(c0 * ny), lu = c0 * ny - tid - .5;
      float del = ((tid.x + nx) + (tid.y + ny * .5)) / (2. * nx + ny);
      if(u_tseed > .5) del = 1. - del;
      del = clamp(del, 0., 1.) * .62 + h21(tid + 5.) * .13;
      float ph = clamp((bstep(u_tlin) - del) / .25, 0., 1.); ph = ph * ph * (3. - 2. * ph);
      float th = ph * 3.14159265, cw = cos(th), w = max(abs(cw), .001), sn = sin(th);
      float sx = lu.x / w, sy = lu.y / (1. + .35 * sn * sx * sign(cw)), gap = .5 - .05 * sn;
      if(abs(sx) < gap && abs(sy) < gap){
        vec2 cc = (tid + .5 + vec2(sx, sy)) / ny;
        col = (cw > 0. ? SA(toUV(cc)) : SB(toUV(cc))) * (.5 + .5 * w) + vec3(.4) * pow(sn, 12.) * (.5 + .5 * sx);
      } else col = okMix(A, B, ph) * .1;
      done = true;
    } else if(u_trans == 16){              // BURN: B burns through A (A's bright parts catch first), a white-hot edge with heat shimmer
      float v = .55 * n2(c0 * 3. + u_tseed * 40.) + .3 * n2(c0 * 8.) + .15 * n2(c0 * 21.);
      v = v * .85 + .15 * (1. - lt(A));
      float d = v - (u_mix * 1.3 - .15);
      float near = 1. - smoothstep(0., .2, abs(d));
      vec2 heat = (vec2(n2(c0 * 12. + u_tlin * 4.), n2(c0 * 12. + 9. - u_tlin * 4.)) - .5) * .025 * near;
      vec3 A2 = SA(toUV(c0 + heat)) * (.25 + .75 * smoothstep(0., .12, d)), B2 = SB(toUV(c0 + heat));
      vec3 hot = normalize(A2 + B2 + vec3(.06));
      col = mix(A2, B2, 1. - smoothstep(-.01, .01, d)) + (hot * .9 + vec3(.15)) * exp(-pow(d / .012, 2.)) * (.4 + lt(A2 + B2) * 2.) + hot * exp(-pow(d / .05, 2.)) * .15;
      done = true;
    } else if(u_trans == 17){              // GLITCH SLICE: on every beat, slices tear sideways with an RGB split and some of them come back as B
      float nb = max(floor(u_tb + .5), 1.), bp = u_tlin * nb, bi = floor(bp);
      float env = smoothstep(0., .06, fract(bp)) * exp(-fract(bp) * 5.) * (1. - smoothstep(.85, 1., u_tlin));
      float K = 6. + floor(h21(vec2(bi, 3.)) * 18.), row = floor(g.y * K);
      float sh = (h21(vec2(row, bi + 7.)) - .5) * .35 * env * step(.45, h21(vec2(row, bi + 1.)));
      float onB = step(h21(vec2(row * 1.37, 11.3 + floor(u_tseed * 50.))), bstep(u_tlin) * 1.05 - .02);
      vec2 cc = c0 + vec2(sh, 0.), ca = vec2(.025 * env, 0.);
      vec3 X0 = mix(SA(toUV(cc + ca)), SB(toUV(cc + ca)), onB), X1 = mix(SA(toUV(cc)), SB(toUV(cc)), onB), X2 = mix(SA(toUV(cc - ca)), SB(toUV(cc - ca)), onB);
      col = vec3(X0.r, X1.g, X2.b) * (1. + env * .5);
      done = true;
    } else if(u_trans == 18){              // PORTAL: a wobbling portal opens with all of B inside it; we fly into A and through the portal
      float a = atan(c0.y, c0.x), diag = .5 * sqrt(u_aspect * u_aspect + 1.), e = pow(u_mix, 1.4);
      float rho = exp(mix(log(.03), log(diag * 1.25), e)), rr = rho * (1. + .07 * sin(a * 5. + u_tlin * 9.) * (1. - e));
      float ins = 1. - smoothstep(rr - .012, rr + .012, r0), rim = exp(-pow((r0 - rr) / .016, 2.));
      vec2 lens = c0 / (r0 + 1e-4) * .05 * exp(-pow((r0 - rr) / .08, 2.)) * (1. - e);
      vec3 A2 = SA(toUV((c0 - lens) / (1. + 2.2 * e * e)));
      vec3 B2 = SBin(c0 * mix(diag / rho, 1., smoothstep(.55, 1., u_mix)));
      col = mix(A2, B2, ins) + (A2 + B2 + vec3(.25)) * rim * (1. - e * .7) * 1.5;
      done = true;
    } else if(u_trans == 19){              // SWARM: A breaks into glowing particles that blow away on a wind, B's particles fly in and assemble
      float cs = .022, pa = smoothstep(0., .65, u_mix), pb = 1. - smoothstep(.35, 1., u_mix);
      vec2 qA = c0 - ((vec2(n2(c0 * 2.3 + 1.7), n2(c0 * 2.3 + 8.1)) - .5) * 1.6 + c0 * .6 + vec2(0., .25)) * pa * pa;
      vec2 qB = c0 - ((vec2(n2(c0 * 2.3 + 4.2), n2(c0 * 2.3 + 2.9)) - .5) * 1.6 - c0 * .6 - vec2(0., .25)) * pb * pb;
      vec2 iA = floor(qA / cs), iB = floor(qB / cs), kA = (iA + .5) * cs, kB = (iB + .5) * cs;
      float rA = cs * (.42 - .25 * pa * h21(iA)), rB = cs * (.42 - .25 * pb * h21(iB));
      vec3 dA = SA(toUV(kA)) * (1. - smoothstep(rA * .55, rA, length(qA - kA))) * (1.7 + pa);
      vec3 dB = SB(toUV(kB)) * (1. - smoothstep(rB * .55, rB, length(qB - kB))) * (1.7 + pb);
      col = mix(A, dA, smoothstep(0., .12, pa)) * (1. - smoothstep(.55, .85, u_mix)) + mix(B, dB, smoothstep(0., .12, pb)) * smoothstep(.15, .45, u_mix);
      done = true;
    } else if(u_trans == 10){              // DEPTH HANDOFF (tunnel -> tunnel): the next tunnel starts at the vanishing point of this one
      vec2 c = (g - .5) * vec2(u_aspect, 1.);                               // and grows toward you along the depth - one continuous tunnel
      float lr = log(length(c) + .004);                                     // depth in a tunnel ~ log of the distance from the centre
      float edge = mix(log(.012), log(1.4), u_mix);                         // the boundary travels from the far end to past the screen
      float k = 1. - smoothstep(edge - .55, edge + .55, lr);                // wide soft edge: a section joint, not a wipe
      vec3 B2 = SB(v_uv), A2 = SA(v_uv);
      col = max(okMix(A2, B2, k), max(A2 * (1. - k), B2 * k) * .9);
      done = true;
    } else if(u_trans == 9){               // MORPH: A's shapes are pushed along the registered warp field onto B's shapes, B unfolds back
      vec2 d = (texture(u_fld, v_uv).rg - .5) * .5;                         // B(x) ~ A(x + d)
      float t = u_mix;
      vec3 A2 = SA(v_uv + d * t);                                            // A travels toward B's shapes
      vec3 B2 = SB(v_uv - d * (1. - t));                                     // B starts in A's shapes and relaxes into its own
      float k = smoothstep(.35, .75, t);
      col = max(okMix(A2, B2, k), max(A2 * (1. - k), B2 * k) * .85);
      done = true;
    } else if(u_trans == 8){               // CONVERGE: the elements MERGE like traffic onto a freeway - both ride one shared swirl,
                                           // A's light is drawn toward B's structure, B grows out of where A's elements were
      vec2 ctr = vec2(.5), q = v_uv - ctr;
      float flow = sin(3.14159265 * u_mix);                                   // the shared flow peaks mid-merge, rests at both ends
      float ang = flow * .35 * (1. - smoothstep(0., .8, length(q * vec2(u_aspect, 1.))));
      vec2 uvS = ctr + mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;     // one swirl for both: the lanes
      vec2 R1 = u_texel * 24., R2 = u_texel * 70.;                           // wide sampling = where the other pattern's structure IS
      float bx = lt(SB(uvS + vec2(R1.x, 0.))) - lt(SB(uvS - vec2(R1.x, 0.))) + .6 * (lt(SB(uvS + vec2(R2.x, 0.))) - lt(SB(uvS - vec2(R2.x, 0.))));
      float by = lt(SB(uvS + vec2(0., R1.y))) - lt(SB(uvS - vec2(0., R1.y))) + .6 * (lt(SB(uvS + vec2(0., R2.y))) - lt(SB(uvS - vec2(0., R2.y))));
      float ax = lt(SA(uvS + vec2(R1.x, 0.))) - lt(SA(uvS - vec2(R1.x, 0.))) + .6 * (lt(SA(uvS + vec2(R2.x, 0.))) - lt(SA(uvS - vec2(R2.x, 0.))));
      float ay = lt(SA(uvS + vec2(0., R1.y))) - lt(SA(uvS - vec2(0., R1.y))) + .6 * (lt(SA(uvS + vec2(0., R2.y))) - lt(SA(uvS - vec2(0., R2.y))));
      float pullA = smoothstep(0., .75, u_mix) * .09, pullB = (1. - smoothstep(.25, 1., u_mix)) * .09;
      vec3 A2 = SA(uvS - vec2(bx, by) * pullA);                               // A's elements travel toward B's bright lines
      vec3 B2 = SB(uvS + vec2(ax, ay) * pullB);                               // B starts where A's elements were, then settles
      float k = smoothstep(.2, .85, u_mix);
      col = max(okMix(A2, B2, k), max(A2 * (1. - k), B2 * k) * .9);           // keep the merge lit (no dark dip in the middle)
      done = true;
    } else if(u_trans == 1){               // soft noise dissolve, wide edge
      float n = .65 * n2(g * vec2(u_aspect, 1.) * 4.) + .35 * n2(g * vec2(u_aspect, 1.) * 13.);
      m = smoothstep(n - .3, n + .3, u_mix * 1.6 - .3);
    } else if(u_trans == 4){               // LIQUID MORPH: A flows along B's structure and vice versa
      vec2 dx = vec2(u_texel.x * 6., 0.), dy = vec2(0., u_texel.y * 6.);
      vec2 gB = vec2(lt(SB(v_uv + dx)) - lt(SB(v_uv - dx)), lt(SB(v_uv + dy)) - lt(SB(v_uv - dy)));
      vec2 gA = vec2(lt(SA(v_uv + dx)) - lt(SA(v_uv - dx)), lt(SA(v_uv + dy)) - lt(SA(v_uv - dy)));
      float amp = sin(3.14159265 * u_mix) * .05;
      vec3 A2 = SA(v_uv + gB * amp), B2 = SB(v_uv - gA * amp);
      col = okMix(A2, B2, smoothstep(.15, .85, u_mix)); done = true;
    } else if(u_trans == 5){               // FEEDBACK MELT: A dissolves into (boosted) trails, B emerges
      col = A * (1. - smoothstep(.1, .6, u_mix)) + B * smoothstep(.4, 1., u_mix); done = true;
    } else if(u_trans == 6){               // DIP THROUGH DARK: A's darks go first, B rises from its brightest features
      float thrA = smoothstep(0., .5, u_mix) * 1.05, thrB = 1.05 - smoothstep(.5, 1., u_mix) * 1.1;
      col = A * smoothstep(thrA - .1, thrA, lt(A)) + B * smoothstep(thrB, thrB + .1, lt(B)); done = true;
    } else if(u_trans == 7){               // SYMMETRY MORPH (layers interpolate N / rotation on the CPU) + gentle flow
      vec2 dx = vec2(u_texel.x * 4., 0.), dy = vec2(0., u_texel.y * 4.);
      vec2 gB = vec2(lt(SB(v_uv + dx)) - lt(SB(v_uv - dx)), lt(SB(v_uv + dy)) - lt(SB(v_uv - dy)));
      vec3 A2 = SA(v_uv + gB * sin(3.14159265 * u_mix) * .02);
      col = okMix(A2, B, u_mix); done = true;
    } else if(u_trans == 2){
      float r = length((g - .5) * vec2(u_aspect, 1.));
      float e = u_mix * (.5 * sqrt(u_aspect * u_aspect + 1.) + .25) - .1;
      m = 1. - smoothstep(e - .1, e + .1, r);
    } else if(u_trans == 3){
      float l = clamp(luma(B), 0., 1.);
      m = smoothstep(0., .25, u_mix * 1.4 - (1. - l) * .4);
    }
    if(!done) col = okMix(A, B, clamp(m, 0., 1.));
  }
  vec2 c = (g - .5) * vec2(u_aspect, 1.);
  float cr = cos(u_rot), sr = sin(u_rot);
  c = mat2(cr, -sr, sr, cr) * c / u_zoom;
  vec2 fuv = (c / vec2(u_aspect, 1.) + .5 - u_view.xy) / u_view.zw;
  vec3 prev = max(hueShift(texture(u_prev, fuv).rgb, u_hue), 0.);
  float inb = step(0., fuv.x) * step(fuv.x, 1.) * step(0., fuv.y) * step(fuv.y, 1.);
  col = max(col, prev * u_fb * inb);
  o = vec4(min(col, vec3(64.)), 1.);
}`;

// FX: snare glitch/slices, pixel-sort-ish smear, edge/outline, hat sparkle, invert.
AEIOU.POST.fx = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2  u_texel;
uniform float u_time;
uniform float u_glitch;
uniform float u_sort;
uniform vec2  u_sortDir;
uniform float u_edge;
uniform float u_sparkle;
uniform float u_invert;
uniform vec3 u_sparkCol;
uniform float u_vf;
uniform vec2 u_vfR;
uniform float u_vfTilt;
uniform vec3 u_vfCol;
uniform float u_vfAspect;
uniform vec4 u_vfView;
uniform float u_vfInner;
out vec4 o;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
void main(){
  vec2 uv = v_uv;
  float tq = floor(u_time * 30.);
  if(u_glitch > .01){
    float sl = floor(uv.y * 28.);
    float on = step(1. - u_glitch * .35, h21(vec2(sl * 1.3, tq)));
    uv.x += (h21(vec2(sl, tq)) - .5) * .09 * u_glitch * on;
    vec2 b = floor(uv * vec2(14., 8.));
    if(h21(b + tq) > 1. - .05 * u_glitch) uv = fract(uv + (vec2(h21(b * 1.7 + tq), h21(b * 2.3 - tq)) - .5) * .12);
  }
  vec3 c = texture(u_src, uv).rgb;
  if(u_glitch > .01){
    float s = .012 * u_glitch;
    c.r = texture(u_src, uv + vec2(s, 0.)).r;
    c.b = texture(u_src, uv - vec2(s, 0.)).b;
  }
  if(u_sort > .01){
    float l0 = luma(c);
    for(int i = 1; i <= 8; i++){
      vec3 s = texture(u_src, uv - u_sortDir * u_texel * float(i) * 7.).rgb;
      float ls = luma(s);
      if(ls > .45 && ls > l0) c = mix(c, s, u_sort * (1. - float(i) / 9.));
    }
  }
  if(u_edge > .01){
    vec2 t = u_texel * 1.5;
    float tl = luma(texture(u_src, uv + t * vec2(-1., 1.)).rgb), tr = luma(texture(u_src, uv + t * vec2(1., 1.)).rgb);
    float bl = luma(texture(u_src, uv + t * vec2(-1., -1.)).rgb), br = luma(texture(u_src, uv + t * vec2(1., -1.)).rgb);
    float gx = (tr + br) - (tl + bl), gy = (tl + tr) - (bl + br);
    float e = clamp(sqrt(gx * gx + gy * gy) * 2.5, 0., 3.);
    vec3 hue = c / max(max(c.r, max(c.g, c.b)), 1e-3);
    c = mix(c, hue * e * 1.4 + c * .1, u_edge);
  }
  if(u_sparkle > .01){
    float sp = h21(floor(gl_FragCoord.xy * .5) + tq * 1.37);
    c += u_sparkCol * step(.994 - u_sparkle * .012, sp) * u_sparkle * smoothstep(.15, .7, luma(c)) * 3.;
  }
  if(u_vf > .002){
    vec2 g = u_vfView.xy + v_uv * u_vfView.zw;
    vec2 q = (g - .5) * vec2(u_vfAspect, 1.);
    float ca = cos(u_vfTilt), sa = sin(u_vfTilt);
    q = mat2(ca, -sa, sa, ca) * q;
    vec2 R = max(u_vfR, vec2(.01));
    float e = (length(q / R) - 1.) * min(R.x, R.y);                         // ~distance to the vowel contour
    float e2 = (length(q / (R * 1.16)) - 1.) * min(R.x, R.y) * 1.16;          // faint outer echo
    float e3 = (length(q / (R * u_vfInner)) - 1.) * min(R.x, R.y) * u_vfInner; // inner lip
    float fw = fwidth(e) + 1e-5;
    float core = 1. - smoothstep(.0012, .0012 + fw * 1.5, abs(e));
    float glow = exp(-abs(e) * 90.) * .35;
    float echo = (1. - smoothstep(.0008, .0008 + fw * 1.5, abs(e2))) * .35;
    float lip = (1. - smoothstep(.0008, .0008 + fw * 1.5, abs(e3))) * .45;
    c += u_vfCol * (core * 1.3 + glow + echo + lip) * u_vf;
  }
  if(u_invert > .001){
    vec3 inv = vec3(1.05) - clamp(c, 0., 1.);
    c = mix(c, inv * inv * 1.2, u_invert);
  }
  o = vec4(c, 1.);
}`;

// Bright-pass + 4x4 box downsample.
AEIOU.POST.bright = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_texel;
uniform float u_thresh;
out vec4 o;
void main(){
  vec3 c = texture(u_src, v_uv + u_texel * vec2(-1., -1.)).rgb
         + texture(u_src, v_uv + u_texel * vec2( 1., -1.)).rgb
         + texture(u_src, v_uv + u_texel * vec2(-1.,  1.)).rgb
         + texture(u_src, v_uv + u_texel * vec2( 1.,  1.)).rgb;
  c *= .25;
  float l = max(c.r, max(c.g, c.b));
  c *= max(l - u_thresh, 0.) / max(l, 1e-4);
  o = vec4(c, 1.);
}`;

// 9-tap gaussian via linear sampling.
// ---- MORPH (transition 9): "demons" image registration between pattern A and pattern B, at low resolution. mlum turns a layer
// into a small blurred brightness map; demons refines a smooth warp field d (B(x) ~ A(x + d)) a few steps per frame; the comp
// shader then slides A along d toward B and B back from A's positions - A's shapes are physically pushed onto B's shapes.
// The field is stored encoded (0.5 + d * 2) so it also works on 8-bit targets.
AEIOU.POST.mlum = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_tx;                      // the SMALL target's texel (uv)
out vec4 o;
float lt(vec3 c){ float l = dot(c, vec3(.299, .587, .114)); return l / (1. + l); }
void main(){
  float s = 0., w = 0.;                                                 // a wide soft blur: shapes 'see' each other from afar
  for(int j = -2; j <= 2; j++) for(int i = -2; i <= 2; i++){ float k = exp(-float(i * i + j * j) * .3); s += lt(texture(u_src, v_uv + vec2(float(i), float(j)) * u_tx).rgb) * k; w += k; }
  o = vec4(vec3(s / w), 1.);
}`;
AEIOU.POST.demons = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_fld, u_la, u_lb;
uniform vec2 u_tx;
out vec4 o;
vec2 D(vec2 uv){ return (texture(u_fld, uv).rg - .5) * .5; }
void main(){
  vec2 d = vec2(0.); float w = 0.;                                     // smooth the field strongly (5x5 binomial): the warp bends
  for(int j = -2; j <= 2; j++) for(int i = -2; i <= 2; i++){            // like one fluid sheet - no saw-teeth, no tearing
    float k = float((i == 0 ? 6 : abs(i) == 1 ? 4 : 1) * (j == 0 ? 6 : abs(j) == 1 ? 4 : 1));
    d += D(v_uv + vec2(float(i), float(j)) * u_tx) * k; w += k; }
  d /= w;
  vec2 p = v_uv + d;
  float a = texture(u_la, p).r, b = texture(u_lb, v_uv).r, diff = a - b;
  vec2 gA = vec2(texture(u_la, p + vec2(u_tx.x, 0.)).r - texture(u_la, p - vec2(u_tx.x, 0.)).r, texture(u_la, p + vec2(0., u_tx.y)).r - texture(u_la, p - vec2(0., u_tx.y)).r) * .5;
  vec2 gB = vec2(texture(u_lb, v_uv + vec2(u_tx.x, 0.)).r - texture(u_lb, v_uv - vec2(u_tx.x, 0.)).r, texture(u_lb, v_uv + vec2(0., u_tx.y)).r - texture(u_lb, v_uv - vec2(0., u_tx.y)).r) * .5;
  vec2 g = gA + gB;
  vec2 step_ = diff * g / (dot(g, g) + diff * diff * .25 + 1e-4);     // symmetric demons force (in texels)
  d -= step_ * u_tx * 2.2;
  d = clamp(d, vec2(-.24), vec2(.24));
  o = vec4(.5 + d * 2., 0., 1.);
}`;

AEIOU.POST.blur = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_dir;
out vec4 o;
void main(){
  vec3 c = texture(u_src, v_uv).rgb * .2270270270;
  c += texture(u_src, v_uv + u_dir * 1.3846153846).rgb * .3162162162;
  c += texture(u_src, v_uv - u_dir * 1.3846153846).rgb * .3162162162;
  c += texture(u_src, v_uv + u_dir * 3.2307692308).rgb * .0702702703;
  c += texture(u_src, v_uv - u_dir * 3.2307692308).rgb * .0702702703;
  o = vec4(c, 1.);
}`;

// Final: split mapping, chromatic aberration, bloom, tonemap, flash/strobe, master.
AEIOU.POST.final = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_img;
uniform sampler2D u_bl1;
uniform sampler2D u_bl2;
uniform int   u_split;      // 0 none, 1 duplicate, 2 mirror
uniform int   u_flip;
uniform float u_ca;
uniform float u_bloom;
uniform float u_flash;
uniform vec3  u_flashCol;
uniform float u_strobe;
uniform float u_master;
uniform float u_time;
uniform float u_exposure;
uniform float u_hueKeep;   // 1 = bright areas keep their colour (neon cores stay magenta / orange), 0 = classic tonemap (highlights go white)
uniform sampler2D u_lum;
uniform float u_lumCap;
uniform float u_vib;
uniform float u_proj;     // projector mode 0..1: near-black haze -> true zero, deeper curve (a projector can't show black)
out vec4 o;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec2 uv = v_uv;
  if(u_flip == 1) uv.x = 1. - uv.x;
  if(u_split == 1) uv.x = fract(uv.x * 2.);
  else if(u_split == 2){ float x = uv.x * 2.; uv.x = x < 1. ? x : 2. - x; }
  vec2 d = uv - .5;
  vec2 off = d * u_ca;
  vec3 col;
  col.r = texture(u_img, uv + off).r;
  col.g = texture(u_img, uv).g;
  col.b = texture(u_img, uv - off).b;
  col += (texture(u_bl1, uv).rgb * .8 + texture(u_bl2, uv).rgb * 1.3) * u_bloom;
  col *= 1. - .45 * dot(d, d);
  float avg = dot(textureLod(u_lum, vec2(.5), 8.).rgb, vec3(.3, .6, .1)) + 1e-4;
  col *= mix(1., min(1., u_lumCap / avg), .8);
  { vec3 x = col * u_exposure; float m = max(max(x.r, x.g), x.b);
    vec3 hp = m > 1e-4 ? x * (aces(vec3(m)).r / m) : vec3(0.);        // hue-preserving: tonemap the peak channel, keep the colour
    col = pow(mix(aces(x), hp, clamp(u_hueKeep, 0., 1.)), vec3(.92)); }
  { float l = dot(col, vec3(.299, .587, .114)); col = clamp(mix(vec3(l), col, u_vib * (1. + .3 * u_proj)), 0., 1.); }
  if(u_proj > 0.){ const float bc = .045;                                   // faint glow/haze sends NO light; contrast curve keeps neon bright
    col = mix(col, pow(max(col - bc, 0.) / (1. - bc), vec3(1.3)), u_proj); }
  col += u_flashCol * u_flash;
  col = mix(col, vec3(1.), clamp(u_strobe, 0., 1.));
  col += (h21(gl_FragCoord.xy + fract(u_time * 7.13) * 400.) - .5) * .02;
  o = vec4(clamp(col * u_master, 0., 1.), 1.);
}`;
