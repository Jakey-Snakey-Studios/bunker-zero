/* JSS FX: the shared effects engine for every Jakey Snakey Studios 3D game (three.js r170). Sibling of jss-look.js.
   Master copy: jakey-snakey-studios.github.io/studio/jss-fx.js, pictures in studio/fx/. Each game ships a copy in lib/ and assets/fxs/. Edit the master, then copy it out.
   Pictures: Unity Labs VFX flipbooks (CC0); dust ring and shock ring from OpenGameArt animated-particle-effects-1 (CC0). Only the sheets a game uses are loaded.

     import { createFx } from '../lib/jss-fx.js';
     const FXS = createFx({ S, base: 'assets/fxs/', lite, ground: (x, z) => 0 });
     await FXS.ready;                      (optional: effects are skipped until their picture has loaded)
     FXS.explosion(x, y, z, size);  FXS.burst(...);  FXS.smoke(...);  FXS.puff(...);  FXS.muzzle(...);  const f = FXS.flame(...); f.stop();
     FXS.warm();                           (once in the game's warm-up, followed by one normal frame)
     FXS.step(dt, cam);  FXS.clear();
   Sizes are metres. FXS.sheets.<name>.add({...}) takes the same options as the games' own Sheet class, so old recipes can point at the new pictures.
   Works with or without jss-look, in its normal and display (keep-colors) modes. Edges fade near the ground, not against walls (no soft depth yet).
   Sound, camera shake, lights and debris stay with the game. */
import * as THREE from 'three';
export const FX_VERSION = '0.4.2';
/* cols, rows, additive, width/height of a cell, share of the cell the picture fills, frames per second when looping, brightness lift of the hottest parts (for bloom) */
export const SHEETS = {
  boom_hd: [5, 5, 0, 1, .96, 0, 1.6], boom_a: [5, 5, 0, 1, .92, 0, 1.6], boom_b: [5, 5, 0, 1, .85, 0, 1.6], burst: [5, 5, 0, 1, .92, 0, 0],
  smoke: [8, 8, 0, 1, .74, 24, 0], wisp: [8, 8, 0, 1, .74, 24, 0], cloud: [8, 8, 0, 1, .89, 20, 0],
  fire: [8, 8, 1, 1, .84, 30, 1.2], ember: [8, 8, 1, 1, .8, 30, 1], flame: [16, 4, 0, .5, .91, 30, 1.2],
  dustring: [8, 8, 0, 1, .9, 0, 0], shock: [8, 8, 0, 1, .9, 0, .8]   /* rings drawn lying down: for blasts in the air only, near the ground they get cut by it */
};
/* how far each picture reaches from the middle of its cell in 8 directions: sprites are drawn as that eight-sided shape, not a square, so empty corners cost nothing */
const HULL = {
  boom_hd: [0.5, 0.553, 0.498, 0.476, 0.5, 0.462, 0.495, 0.491],
  boom_a: [0.495, 0.403, 0.485, 0.434, 0.466, 0.437, 0.5, 0.534],
  boom_b: [0.5, 0.357, 0.417, 0.42, 0.431, 0.5, 0.5, 0.465],
  burst: [0.5, 0.403, 0.48, 0.472, 0.5, 0.513, 0.5, 0.479],
  smoke: [0.445, 0.509, 0.453, 0.503, 0.445, 0.498, 0.453, 0.553],
  wisp: [0.453, 0.404, 0.43, 0.481, 0.438, 0.448, 0.422, 0.537],
  cloud: [0.5, 0.52, 0.492, 0.459, 0.5, 0.481, 0.5, 0.531],
  fire: [0.453, 0.525, 0.445, 0.542, 0.445, 0.514, 0.445, 0.537],
  ember: [0.453, 0.476, 0.445, 0.525, 0.461, 0.548, 0.461, 0.553],
  flame: [0.5, 0.629, 0.49, 0.648, 0.5, 0.582, 0.5, 0.607],
  dustring: [0.5, 0.47, 0.375, 0.465, 0.5, 0.498, 0.477, 0.503],
  shock: [0.5, 0.625, 0.5, 0.619, 0.5, 0.625, 0.5, 0.625]
};
function hullGeo(h) { const P = [], U = [], I = [], q = Math.SQRT1_2;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = a + Math.PI / 4, A = h[i], B = h[(i + 1) & 7], x = (A * Math.sin(b) - B * Math.sin(a)) / q, y = (B * Math.cos(a) - A * Math.cos(b)) / q; P.push(x, y, 0); U.push(x + .5, y + .5); if (i > 1) I.push(0, i - 1, i) }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g }
const rnd = (a, b) => a + Math.random() * (b - a), PI2 = Math.PI * 2;
/* aBox: size, turn, ground height, foot (1 = stands on its point, for flames). Near the ground the picture fades out, so it never shows a straight cut line. */
const VS = `attribute vec3 iPos; attribute vec4 iCol; attribute vec4 iBox; attribute float iF;
uniform vec2 grid; uniform float aspect, loop; varying vec2 vA, vB; varying float vM, vH; varying vec4 vC;
vec2 cell(float f) { return vec2(mod(f, grid.x), grid.y - 1.0 - floor(f / grid.x)); }
void main() {
  float n = grid.x * grid.y, f = floor(iF), g = f + 1.0; g = loop > 0.5 ? mod(g, n) : min(g, n - 1.0); f = loop > 0.5 ? mod(f, n) : f;
  vec2 p = position.xy * vec2(aspect, 1.0) * iBox.x; float c = cos(iBox.y), s = sin(iBox.y); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  p.y += iBox.w * iBox.x * 0.5;
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 w = iPos + R * p.x + mix(U, vec3(0.0, 1.0, 0.0), iBox.w) * p.y;
  vH = (w.y - iBox.z) / max(0.05, iBox.x * 0.16) + iBox.w * 9.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vec2 q = uv * 0.992 + 0.004; vA = (cell(f) + q) / grid; vB = (cell(g) + q) / grid; vM = fract(iF); vC = iCol;
}`;
const FS = `uniform sampler2D map; uniform float hot, add; varying vec2 vA, vB; varying float vM, vH; varying vec4 vC;
void main() {
  vec4 t = mix(texture2D(map, vA), texture2D(map, vB), vM);
  float l = max(t.r, max(t.g, t.b)); t.rgb *= vC.rgb * (1.0 + hot * smoothstep(0.35, 1.0, l));
  float a = vC.a * smoothstep(0.0, 1.0, vH);
  if (add > 0.5) { gl_FragColor = vec4(t.rgb * a, 1.0); } else { a *= t.a; if (a < 0.004) discard; gl_FragColor = vec4(t.rgb, a); }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export class FxSheet {
  constructor(S, map, d, cap, ground, hull) {
    const [cols, rows, add, aspect, fill, fps, hot] = d; this.cap = cap; this.P = []; this.frames = cols * rows; this.fps = fps; this.fill = fill; this.ground = ground;
    const g = this.g = hullGeo(hull); g.instanceCount = 0; this.near = !add;
    const A = (k, n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b };
    this.pos = A('iPos', 3); this.col = A('iCol', 4); this.box = A('iBox', 4); this.fr = A('iF', 1);
    const m = this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: map }, grid: { value: new THREE.Vector2(cols, rows) }, aspect: { value: aspect }, loop: { value: fps ? 1 : 0 }, hot: { value: hot }, add: { value: add } } });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 3 : 2; this.mesh.name = 'jss-fx'; S.add(this.mesh);
  }
  /* x,y,z, vx,vy,vz, life, s0,s1 (size), r,vr, c (color), a0,a1, fade (share of life spent fading in), grav, drag, f0,f1 (frames), delay, foot, gy (ground height: pass the true ground, or haze seen from above ends in a straight cut line), near: 0 (keep it even when it covers the screen), wx,wz (steady drift that drag never slows: wind, or the ground rushing past a train) */
  add(o) {
    if (this.P.length >= this.cap) { let k = 0; for (let i = 1; i < this.P.length; i++) if (this.P[i].t / this.P[i].life > this.P[k].t / this.P[k].life) k = i; this.P.splice(k, 1) }
    o.t = -(o.delay || 0); o.vx ??= 0; o.vy ??= 0; o.vz ??= 0; o.vr ??= 0; o.a0 ??= 1; o.a1 ??= 0; o.grav ??= 0; o.drag ??= 0; o.c ??= [1, 1, 1]; o.s1 ??= o.s0; o.foot ??= 0; o.wx ??= DX; o.wz ??= DZ; o.r ??= o.foot ? 0 : rnd(0, PI2);
    o.gy ??= this.ground(o.x, o.z); o.f0 ??= this.fps ? Math.random() * this.frames : 0; o.f1 ??= this.frames - 1.001; this.P.push(o); return o;
  }
  step(dt, cam) {
    const P = this.P, e = cam.matrixWorldInverse.elements; let j = 0;
    for (const p of P) { p.t += dt; if (p.t < p.life || p.hold) P[j++] = p } P.length = j;   /* keeps the order, so nothing flickers in front of anything else */
    for (const p of P) { p.x += p.wx * dt; p.z += p.wz * dt; if (p.t < 0) continue; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt }
    for (const p of P) p.d = e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]; P.sort((a, b) => a.d - b.d);   /* far to near */
    for (const p of P) {
      p.a = 0; if (p.t < 0) continue; const k = Math.min(1, p.t / p.life), f = p.fade || 0;
      let a = p.hold ? p.a0 * Math.min(1, p.t * 3) : k < f ? p.a0 * k / f : p.a0 + (p.a1 - p.a0) * (k - f) / (1 - f), s = (p.s0 + (p.s1 - p.s0) * (1 - (1 - k) * (1 - k))) / this.fill;
      if (p.d > s) continue;   /* behind the player */
      if (this.near && p.near !== 0) a *= Math.min(1, Math.max(0, (-p.d / s - .3) / .5));   /* smoke about to cover the whole screen thins out: easier to see through, and it is the costliest thing to draw */
      p.a = a; p.s = s;
    }
  }
  /* writes what is left after the drawing budget */
  draw() {
    let n = 0; for (const p of this.P) {
      const a = p.a * (p.m ?? 1); if (a < .012) continue;
      this.pos.setXYZ(n, p.x, p.y, p.z); this.col.setXYZW(n, p.c[0], p.c[1], p.c[2], a); this.box.setXYZW(n, p.s, p.r, p.gy, p.foot);
      this.fr.setX(n, this.fps ? p.f0 + p.t * this.fps : p.f0 + (p.f1 - p.f0) * Math.min(1, p.t / p.life)); n++;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of [this.pos, this.col, this.box, this.fr]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true }
  }
  /* one see-through copy, so the next frame drawn compiles the shader and uploads the picture */
  warm() { this.pos.setXYZ(0, 0, 0, 0); this.col.setXYZW(0, 0, 0, 0, 0); this.box.setXYZW(0, 1, 0, 0, 0); this.fr.setX(0, 0); for (const b of [this.pos, this.col, this.box, this.fr]) b.needsUpdate = true; this.g.instanceCount = 1; this.mesh.visible = true }
  clear() { this.P.length = 0; this.g.instanceCount = 0; this.mesh.visible = false }
}
/* back to front, fixed, so a blast looks the same whichever picture loads first */
const LAYER = ['wisp', 'cloud', 'smoke', 'dustring', 'shock', 'boom_hd', 'boom_b', 'boom_a', 'flame', 'burst', 'ember', 'fire'];
let DX = 0, DZ = 0;   /* drift given to sprites made right now, see explosion() */
const HAZE = ['wisp', 'cloud', 'smoke', 'burst', 'dustring'];
const NONE = { add: o => o, step() { }, draw() { }, warm() { }, clear() { }, P: [] };
/* budget: how many whole screens of smoke and fire may be drawn on top of each other in one frame. Past it, the faintest smoke and dust goes first; fireballs, flames and flashes always stay. FXS.cover is what the last frame asked for.
   caps: most live sprites per sheet, e.g. { smoke: 80 }; the oldest gives way. lite: half-size pictures, half the caps, fewer sprites a blast (phones).
   use: which sheets to load. tint: [r,g,b] on smoke and dust, for night or colored light (about .35 at night, or smoke looks lit from nowhere). renderer: pass it to upload the pictures at load, so the first blast never hitches. */
export function createFx({ S, base = 'assets/fxs/', lite = false, ground = () => 0, use = lite ? ['boom_a', 'burst', 'smoke', 'fire', 'flame'] : ['boom_hd', 'boom_a', 'boom_b', 'burst', 'smoke', 'cloud', 'fire', 'ember', 'flame'], tint = [1, 1, 1], caps = {}, budget = lite ? 5 : 12, renderer = null, loader = new THREE.TextureLoader() }) {
  const sheets = {}, jobs = [], CAP = { boom_hd: 10, boom_a: 24, boom_b: 24, burst: 60, smoke: 220, wisp: 160, cloud: 160, fire: 160, ember: 160, flame: 60, dustring: 12, shock: 12, ...caps };
  for (const n in SHEETS) sheets[n] = NONE;
  for (const n of use) jobs.push(new Promise(ok => loader.load(base + n + (lite ? '_s' : '') + '.webp', t => {
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; if (renderer) renderer.initTexture(t);
    sheets[n] = new FxSheet(S, t, SHEETS[n], lite ? Math.ceil(CAP[n] / 2) : CAP[n], ground, HULL[n]); sheets[n].mesh.renderOrder += LAYER.indexOf(n) / 100; ok(n) }, undefined, () => { console.warn('jss-fx: missing', n); ok(null) })));
  const has = n => sheets[n] !== NONE, one = (...a) => { const l = a.filter(has); return sheets[l[Math.random() * l.length | 0]] || NONE }, C = (v, w = 1) => [v * tint[0] * w, v * tint[1] * w, v * tint[2] * w];
  const F = {
    sheets, tint, ready: Promise.all(jobs),
    /* a full blast about 5 x size metres across: fireball that rolls into its own smoke, a hot core, a low dust skirt and a rising column */
    explosion(x, y, z, size = 1, { smoke = 1, skirt = true, tongues = size >= 1, drift = null } = {}) {   /* tongues: side fireballs; off below size 1, where they read as loose balls floating free of the blast. drift: { x, z } metres a second, carries the whole blast along */
      DX = drift ? drift.x || 0 : 0; DZ = drift ? drift.z || 0 : 0;
      const s = 5 * size, big = has('boom_hd') && size >= 1.2, T = 0.85 + 0.35 * Math.sqrt(size), gy = ground(x, z), low = y - gy < s * 0.6;
      (big ? sheets.boom_hd : one('boom_a', 'boom_b')).add({ x, y: Math.max(y, gy + s * 0.36), z, vy: 0.5 * size, life: T * 1.5, s0: s * 0.8, s1: s * 1.25, r: rnd(-.35, .35), f0: big ? 2 : 0, a0: 1, a1: big ? 0 : 0.55, gy });
      if (tongues) for (let i = 0; i < (lite ? 2 : 4); i++) { const a = rnd(0, PI2), u = rnd(.25, .5) * s; one('boom_a', 'boom_b').add({ x: x + Math.cos(a) * u, y: Math.max(y, gy + s * .2) + rnd(-.05, .3) * s, z: z + Math.sin(a) * u, vx: Math.cos(a) * size * 2, vy: rnd(.5, 2) * size, vz: Math.sin(a) * size * 2, delay: rnd(.02, .14), life: T * rnd(.7, 1.1), s0: s * .25, s1: s * rnd(.5, .75), a0: 1, a1: 0, gy }) }
      sheets.fire.add({ x, y, z, life: .16, s0: s * .5, s1: s * 1.05, a0: 1, a1: 0, gy });
      if (skirt && low) for (let i = 0, n = lite ? 4 : 8; i < n; i++) { const a = i / n * PI2 + rnd(-.3, .3), v = rnd(1.6, 2.6) * s; sheets.burst.add({ x, y: gy + s * .1, z, vx: Math.cos(a) * v, vy: .3, vz: Math.sin(a) * v, drag: 4, life: T * rnd(1.2, 1.7), s0: s * .26, s1: s * .7, c: [1.15 * tint[0], 1.02 * tint[1], .88 * tint[2]], a0: .6, a1: 0, fade: .06, f0: 11, gy }) }
      if (smoke > 0) for (let i = 0, n = Math.round((lite ? 2 : 5) * smoke); i < n; i++) (i & 1 && has('cloud') ? sheets.cloud : sheets.smoke).add({ x: x + rnd(-.2, .2) * s, y: Math.max(y, gy + .3 * s) + rnd(0, .3) * s, z: z + rnd(-.2, .2) * s, vx: rnd(-.4, .4), vy: rnd(.25, .5) * s * .5, vz: rnd(-.4, .4), drag: .4, vr: rnd(-.12, .12), delay: T * .45 + i * .06, life: rnd(2.2, 3.6) * T, s0: s * .55, s1: s * 1.35, c: C(rnd(.4, .6)), a0: .5, a1: 0, fade: .22, gy });
      DX = DZ = 0;
    },
    /* dust or masonry thrown from a point. n: the way the wall faces, if any */
    burst(x, y, z, s = 1, { c = [1.3, 1.18, 1.04], n = null, count = lite ? 2 : 4 } = {}) {
      for (let i = 0; i < count; i++) sheets.burst.add({ x, y, z, vx: (n ? n.x * 4 : 0) * s * rnd(.4, 1) + rnd(-1, 1) * s, vy: (n ? n.y * 4 : 1) * s * rnd(.4, 1) + rnd(0, 1) * s, vz: (n ? n.z * 4 : 0) * s * rnd(.4, 1) + rnd(-1, 1) * s, drag: 3, grav: .5, life: rnd(.7, 1.2) * Math.sqrt(s), s0: .5 * s, s1: rnd(1.6, 2.4) * s, c: [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2]], a0: .75, a1: 0, fade: .05, f0: 9 });
    },
    smoke(x, y, z, s = 1, { v = .4, life = 2.4, a = .5, rise = 1.2, vx = 0, vz = 0 } = {}) { sheets.smoke.add({ x, y, z, vx: vx + rnd(-.3, .3), vy: rise, vz: vz + rnd(-.3, .3), drag: .5, vr: rnd(-.3, .3), life: life * rnd(.8, 1.2), s0: s * .5, s1: s * 2, c: C(v), a0: a, a1: 0, fade: .12 }) },
    puff(x, y, z, s = 1, { c = [.85, .82, .78], a = .55, life = .9 } = {}) { (has('cloud') ? sheets.cloud : sheets.smoke).add({ x, y, z, vx: rnd(-.4, .4) * s, vy: rnd(.4, 1) * s, vz: rnd(-.4, .4) * s, drag: 2, life: life * rnd(.8, 1.2), s0: .4 * s, s1: 1.6 * s, c: [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2]], a0: a, a1: 0, fade: .08 }) },
    /* flash of flame at a barrel plus a wisp of smoke pushed along the shot. d: the way it points */
    muzzle(x, y, z, d = { x: 0, y: 0, z: -1 }, s = 1) {
      for (let i = 0; i < 3; i++) sheets.fire.add({ x: x + d.x * s * i * .22, y: y + d.y * s * i * .22, z: z + d.z * s * i * .22, vx: d.x * 4 * s, vy: d.y * 4 * s, vz: d.z * 4 * s, life: rnd(.04, .07), s0: s * (.5 - i * .1), s1: s * (.75 - i * .15), a0: 1, a1: 0, gy: -1e6 });
      sheets.smoke.add({ x: x + d.x * s * .4, y: y + d.y * s * .4, z: z + d.z * s * .4, vx: d.x * 2.4 * s, vy: d.y * 2.4 * s + .3, vz: d.z * 2.4 * s, drag: 3, life: .8, s0: .3 * s, s1: 1.3 * s, c: C(.75), a0: .25, a1: 0, fade: .1, gy: -1e6, near: 0 });
    },
    /* a fire that burns until stopped, h metres tall */
    flame(x, y, z, h = 1) { const p = sheets.flame.add({ x, y, z, life: 1, hold: true, s0: h, s1: h, foot: 1, a0: 1, a1: 0 }); return { p, move(X, Y, Z) { p.x = X; p.y = Y; p.z = Z }, stop() { p.hold = false; p.t = 0; p.life = .4 } } },
    /* after ready: FXS.warm(), then draw one frame the way the game draws (same composer), so the first blast never stalls */
    warm() { for (const n in sheets) sheets[n].warm() },
    cover: 0,
    get budget() { return budget }, set budget(v) { budget = v > 0 ? +v : Infinity },   /* can be changed while running; 0 means no limit. Smoke eases to the new amount over about a third of a second */
    step(dt, cam) {
      const L = [], v = cam.matrixWorldInverse.elements, q = cam.projectionMatrix.elements; let sum = 0;
      for (const n in sheets) { sheets[n].step(dt, cam); for (const p of sheets[n].P) if (p.a >= .012) {
        const z = Math.max(.05, -p.d), w = p.s * q[0] / z / 2, h = p.s * q[5] / z / 2, X = Math.abs((v[0] * p.x + v[4] * p.y + v[8] * p.z + v[12]) * q[0] / z), Y = Math.abs((v[1] * p.x + v[5] * p.y + v[9] * p.z + v[13]) * q[5] / z);
        const ow = Math.max(0, Math.min(1, X + w) - Math.max(-1, X - w)) / 2, oh = Math.max(0, Math.min(1, Y + h) - Math.max(-1, Y - h)) / 2; p.cv = ow * oh * .78; sum += p.cv; p.v = HAZE.includes(n) ? p.a : 9; L.push(p) } }
      F.cover = sum; if (sum > budget) L.sort((a, b) => b.v - a.v); let c = 0;
      for (const p of L) { const want = sum > budget && p.v < 9 ? Math.max(0, Math.min(1, (budget - c) / (budget * .3))) : 1; c += p.cv; p.m = p.m === undefined ? want : p.m + (want - p.m) * Math.min(1, dt * 8) }
      for (const n in sheets) sheets[n].draw();
    },
    clear() { for (const n in sheets) sheets[n].clear() }
  };
  return F;
}
