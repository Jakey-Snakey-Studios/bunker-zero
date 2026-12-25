// Effects, all batched: billboard sprite sheets, tracers and sparks, ground decals, blob shadows, debris.
// Each batch is one draw call however many are alive.
import { NIGHT, STAGE } from './stage.js';
import { THREE, R, S, ROLL, cam, TOUCH, LITE, rnd, fxTex, glowTex, haloTex, shake, hitStop, CLOCK, FR } from './core.js';
import { blastSound, snd3 } from './audio.js';
import { scraps, stepDebris } from './debris.js';
import { createFx } from '../../lib/jss-fx.js';
/* Bunker Zero: ground height hook (beach and cliffs are not flat) */
let GY = () => 0; export function setGround(f) { GY = f }

// ---------- billboard sprite sheets ----------
// flipbooks blend between neighbouring frames (0.14.0: smoother explosions); random-frame sheets don't (blend = 0)
const SPRITE_VS = `attribute vec3 iPos;attribute vec4 iCol;attribute vec3 iSRF;varying vec2 vUv;varying vec2 vUv2;varying float vMix;varying vec4 vCol;varying float vH;uniform vec2 grid;uniform float blend;
vec2 cellOf(float f){return vec2(mod(f,grid.x),grid.y-1.0-floor(f/grid.x));}
void main(){vec4 c=viewMatrix*vec4(iPos,1.0);float s=iSRF.x,r=iSRF.y,f=floor(iSRF.z),last=grid.x*grid.y-1.0;vec2 p=position.xy*s;float cr=cos(r),sr=sin(r);c.xy+=vec2(p.x*cr-p.y*sr,p.x*sr+p.y*cr);
gl_Position=projectionMatrix*c;vUv=(cellOf(f)+uv)/grid;vUv2=(cellOf(min(f+1.0,last))+uv)/grid;vMix=blend*fract(iSRF.z);vCol=iCol;vH=(iPos.y+p.x*sr+p.y*cr)/max(s,.01);}`;
const SPRITE_FS = `uniform sampler2D map;varying vec2 vUv;varying vec2 vUv2;varying float vMix;varying vec4 vCol;varying float vH;uniform float soft;void main(){vec4 t=mix(texture2D(map,vUv),texture2D(map,vUv2),vMix);gl_FragColor=vec4(t.rgb*vCol.rgb,min(1.,t.a*(1.+.7*soft))*vCol.a*mix(1.,smoothstep(0.,.28,vH),soft));if(gl_FragColor.a<0.004)discard;}`;
class Sheet {
  constructor(map, cols, rows, additive, cap) {
    this.cap = cap; this.P = [];
    const g = new THREE.InstancedBufferGeometry(); g.copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = 0;
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.srf = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.pos); g.setAttribute('iCol', this.col); g.setAttribute('iSRF', this.srf);
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, grid: { value: new THREE.Vector2(cols, rows) }, blend: { value: 0 }, soft: { value: 0 } }, vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 3 : 2; S.add(this.mesh); this.g = g; this.frames = cols * rows;
  }
  // o: x,y,z, vx,vy,vz, life, s0,s1, r,vr, c (color), a0,a1, f0,f1 (frame range), grav, drag, rise
  add(o) { if (this.P.length >= this.cap) this.P.shift(); o.t = 0; if (o.life <= 0.06) o.life *= FR.k; /* re-added every frame: must not pile up at high frame rates */ o.vx ??= 0; o.vy ??= 0; o.vz ??= 0; o.r ??= rnd(0, 6.28); o.vr ??= 0; o.a0 ??= 1; o.a1 ??= 0; o.grav ??= 0; o.drag ??= 0;
    if (o.f0 === undefined) { o.f0 = o.f1 = Math.floor(Math.random() * this.frames) } o.f1 ??= o.f0; o.c ??= [1, 1, 1]; o.s1 ??= o.s0; this.P.push(o); return o }
  step(dt) {
    const P = this.P; let n = 0;
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop() } }
    for (const p of P) {
      const k = p.t / p.life, d = Math.exp(-p.drag * dt);
      p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt;
      if (p.y < 0.05 && p.grav > 0) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6 }
      const a = p.fade ? (k < p.fade ? p.a0 * k / p.fade : p.a0 + (p.a1 - p.a0) * (k - p.fade) / (1 - p.fade)) : p.a0 + (p.a1 - p.a0) * k;
      this.pos.array.set([p.x, p.y, p.z], n * 3);
      this.col.array.set([p.c[0], p.c[1], p.c[2], Math.max(0, a)], n * 4);
      this.srf.array.set([p.s0 + (p.s1 - p.s0) * Math.sqrt(k), p.r, p.f0 + (p.f1 - p.f0 + 0.999) * k], n * 3);
      n++;
    }
    this.g.instanceCount = n; this.pos.needsUpdate = this.col.needsUpdate = this.srf.needsUpdate = true;
  }
  clear() { this.P.length = 0; this.g.instanceCount = 0 }
}

// ---------- tracers, sparks and laser lines: quads stretched between two points ----------
const LINE_VS = `attribute vec3 iA;attribute vec3 iB;attribute vec4 iCol;attribute float iW;varying vec2 vUv;varying vec4 vCol;
void main(){vec3 p=mix(iA,iB,uv.x);vec3 d=normalize(iB-iA+vec3(1e-5));vec3 v=normalize(cameraPosition-p);vec3 s=normalize(cross(d,v));p+=s*(uv.y-0.5)*iW;
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);vUv=uv;vCol=iCol;}`;
const LINE_FS = `varying vec2 vUv;varying vec4 vCol;void main(){float e=1.0-abs(vUv.y-0.5)*2.0;float a=vCol.a*smoothstep(0.0,0.6,e)*mix(0.25,1.0,vUv.x);gl_FragColor=vec4(vCol.rgb*(0.6+0.8*e*e),a);}`;
class Lines {
  constructor(cap, additive = true) {
    this.cap = cap; this.L = [];
    const g = new THREE.InstancedBufferGeometry(); g.copy(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0)); g.instanceCount = 0;
    const A = n => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage);
    this.a = A(3); this.b = A(3); this.c = A(4); this.w = A(1);
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iCol', this.c); g.setAttribute('iW', this.w);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: LINE_VS, fragmentShader: LINE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; S.add(this.mesh); this.g = g;
  }
  // a tracer from a to b; or a spark with velocity (len = streak length)
  add(o) { if (this.L.length >= this.cap) this.L.shift(); o.t = 0; if (o.life <= 0.06) o.life *= FR.k; o.grav ??= 0; this.L.push(o); return o }
  step(dt) {
    const L = this.L; let n = 0;
    for (let i = L.length - 1; i >= 0; i--) { const l = L[i]; l.t += dt; if (l.t >= l.life && !l.hold) { L[i] = L[L.length - 1]; L.pop() } }
    for (const l of L) {
      const k = Math.min(1, l.t / l.life);
      let ax, ay, az, bx, by, bz;
      if (l.v) { l.v[1] -= l.grav * dt; l.p[0] += l.v[0] * dt; l.p[1] += l.v[1] * dt; l.p[2] += l.v[2] * dt; if (l.p[1] < 0.03) { l.p[1] = 0.03; l.v[1] *= -0.35; l.v[0] *= 0.5; l.v[2] *= 0.5 }
        const sp = Math.hypot(...l.v) + 1e-4, q = l.len / sp; bx = l.p[0]; by = l.p[1]; bz = l.p[2]; ax = bx - l.v[0] * q; ay = by - l.v[1] * q; az = bz - l.v[2] * q }
      else { [ax, ay, az] = l.A; [bx, by, bz] = l.B; if (l.slide) { const s = Math.min(1, k * 1.6); ax += (bx - ax) * s } }
      this.a.array.set([ax, ay, az], n * 3); this.b.array.set([bx, by, bz], n * 3);
      this.c.array.set([l.c[0], l.c[1], l.c[2], (l.a ?? 1) * (l.hold ? 1 : 1 - k)], n * 4); this.w.array[n] = l.w; n++;
    }
    this.g.instanceCount = n; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = this.w.needsUpdate = true;
  }
  clear() { this.L.length = 0; this.g.instanceCount = 0 }
}

// ---------- flat ground decals (scorch, blood, ichor) as instanced quads, a ring buffer each ----------
class Decals {
  constructor(map, cap, color, opacity, additive = false, y = 0.03) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.im = new THREE.InstancedMesh(g, m, cap); this.im.count = 0; this.im.frustumCulled = false; this.im.renderOrder = 1; this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cap = cap; this.i = 0; this.y = y; S.add(this.im); this.o = new THREE.Object3D();
  }
  add(x, z, s, r = rnd(0, 6.28), sx = 1, color = null) {
    const o = this.o; o.position.set(x, GY(x, z) + this.y + (this.i % 7) * 0.0006, z - this.im.position.z); o.rotation.set(0, r, 0); o.scale.set(s * sx, 1, s); o.updateMatrix();
    const k = this.i % this.cap; this.im.setMatrixAt(k, o.matrix); if (color) { this.im.setColorAt(k, color); this.im.instanceColor.needsUpdate = true }
    this.im.count = Math.min(this.cap, this.i + 1); this.i++; this.im.instanceMatrix.needsUpdate = true;
  }
  clear() { this.i = 0; this.im.count = 0; this.im.position.z = 0 }
}

// ---------- debris, gibs and brass: small lit boxes with simple bouncing physics ----------
// ---------- blob shadows under every character (one draw) ----------
class Blobs {
  constructor(cap) {
    const m = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 });
    this.im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, cap); this.im.frustumCulled = false; this.im.count = 0; this.im.renderOrder = 1;
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.o = new THREE.Object3D(); this.n = 0; S.add(this.im);
  }
  begin() { this.n = 0 }
  put(x, z, s) { const o = this.o; o.position.set(x, 0.04, z); o.scale.set(s, 1, s); o.updateMatrix(); this.im.setMatrixAt(this.n++, o.matrix) }
  end() { this.im.count = this.n; this.im.instanceMatrix.needsUpdate = true }
}

// ---------- a few real lights for flashes (muzzle, blasts), the rest is sprites ----------
// The light count never changes (no shader recompiles): a small pool for explosions only, plus one dedicated
// muzzle light that follows the player's gun with a smoothed envelope while firing (never re-pooled per shot,
// so sustained fire can't strobe or stack into a white disc). Enemy shots are sprites only.
const LIGHTS = [];
for (let i = 0; i < (LITE ? 1 : 2); i++) { const l = new THREE.PointLight(0xffb070, 0, 40, 2); l.userData = { t: 0, d: 1, i0: 0 }; S.add(l); LIGHTS.push(l) }
export function flash(x, y, z, i, d, color = 0xffb070, range = 14) {
  let l = LIGHTS[0]; for (const L of LIGHTS) if (L.intensity < l.intensity) l = L;
  i = Math.min(i, LITE ? 7 : 9); if (l.intensity > i) return;
  l.position.set(x, Math.max(y, 3), z); l.color.set(color); l.distance = range; l.userData.i0 = i; l.userData.t = 0; l.userData.d = d; l.intensity = i;
}
const MZ = new THREE.PointLight(0xffb070, 0, 6, 2); MZ.userData = { lvl: 0, hot: 0 }; S.add(MZ);
const MZ_CAP = 1.3;
export function muzzleLight(x, y, z) { MZ.position.set(x, y + 1.6, z); MZ.userData.hot = 0.09 }

/* ---------- 0.5.0 heavy beam: one ribbon with a white-hot core, a coloured sheath that also darkens what is behind it (so it holds
   against a bright sky), two energy strands coiling round it and pulses racing to the target. Layered like FreeSpace beams, bent like
   Xonotic's arc (ideas only; written from scratch). heavy({A, B, C?, w0, w1, col, life}); life 0 = this frame only. ---------- */
const HB = [], HBL = [], HBG = new THREE.PlaneGeometry(1, 1, 30, 1).translate(0.5, 0, 0);
const HB_VS = `uniform vec3 A,B,C; uniform vec2 uW; varying float vT,vY,vL; void main(){ float t=position.x; vec3 p=mix(mix(A,C,t),mix(C,B,t),t), d=normalize(mix(C-A,B-C,t)+vec3(1e-5)), s=normalize(cross(d,cameraPosition-p)); float w=mix(uW.x,uW.y,t); vT=t; vY=uv.y*2.-1.; vL=t*distance(A,B); gl_Position=projectionMatrix*viewMatrix*vec4(p+s*vY*w,1.); }`;
const HB_FS = `uniform vec3 uC; uniform float uT,uK,uS; varying float vT,vY,vL; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float y=abs(vY), fl=.94+.06*sin(uT*71.), q=n(vec2(vL*.16-uT*13.,vY*2.4))*.6+n(vec2(vL*.5-uT*29.,vY*5.))*.4; float core=smoothstep(.2*fl+.07*q,.05,y), sh=smoothstep(.6+.12*q,.12,y), halo=pow(max(0.,1.-y),3.);
 float a1=smoothstep(.075,.0,abs(vY-sin(vL*.42-uT*24.)*.46*(.7+.5*q))), a2=smoothstep(.075,.0,abs(vY+sin(vL*.42-uT*24.+.6)*.46*(.7+.5*q))), pu=pow(.5+.5*sin(vL*.2-uT*38.),10.);
 vec3 c=uC*(sh*(.75+.9*q)+halo*.38)+vec3(1.)*core*1.5+mix(uC,vec3(1.),.55)*(a1+a2)*uS+mix(uC,vec3(1.),.4)*pu*sh*1.4; float al=clamp(sh*.8+core,0.,1.); gl_FragColor=vec4(c*uK,al*uK); }`;
export function heavy(o) { if (HBL.length >= 16) HBL.shift(); o.t = 0; HBL.push(o); return o }
function initHeavy() { for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(HBG, new THREE.ShaderMaterial({ vertexShader: HB_VS, fragmentShader: HB_FS, uniforms: { A: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3() }, C: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2(1, 1) }, uC: { value: new THREE.Vector3() }, uT: { value: 0 }, uK: { value: 1 }, uS: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; S.add(m); HB.push(m) } }
let hbT = 0;
function stepHeavy(dt) {
  hbT += dt; for (let i = HBL.length - 1; i >= 0; i--) { const o = HBL[i]; o.t += dt; if (o.life ? o.t >= o.life : o.seen) HBL.splice(i, 1); o.seen = true }
  HB.forEach((m, i) => { const o = HBL[i]; m.visible = !!o; if (!o) return; const u = m.material.uniforms, k = o.life ? 1 - o.t / o.life : 1, w = o.life ? 0.35 + 0.65 * k : 1; u.A.value.copy(o.A); u.B.value.copy(o.B); if (o.C) u.C.value.copy(o.C); else u.C.value.copy(o.A).add(o.B).multiplyScalar(0.5); u.uW.value.set(o.w0 * w, o.w1 * w); u.uC.value.fromArray(o.col); u.uK.value = (o.k ?? 1) * Math.min(1, k * 1.6); u.uS.value = o.s ?? 1.1; u.uT.value = hbT + i * 1.7 });
}
export function clearHeavy() { HBL.length = 0; stepHeavy(0); WAVES.length = POPS.length = 0; for (const w of AIRW) { w.t = 1; w.m.visible = false } }
/* a jagged arc between two points: lightning that jumps from machine to machine */
export function arc(a, b, col = [0.6, 0.9, 1], w = 0.35) {
  const n = Math.max(4, Math.min(10, a.distanceTo(b) / 5 | 0)), j = a.distanceTo(b) * 0.06; let p = a;
  for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(new THREE.Vector3(rnd(-j, j), rnd(-j, j), rnd(-j, j))); FX.beams.add({ A: [p.x, p.y, p.z], B: [q.x, q.y, q.z], life: rnd(0.09, 0.2), w, c: col, a: 1 }); FX.beams.add({ A: [p.x, p.y, p.z], B: [q.x, q.y, q.z], life: 0.08, w: w * 0.35, c: [1, 1, 1], a: 1 }); p = q }
}
/* molten marks: glowing spots that cool where a beam has passed over the ground */
export function molten(x, y, z, s, col = [1, 0.42, 0.12]) { FX.glow.add({ x, y: y + 0.25, z, life: rnd(1.1, 1.7), s0: s * 1.5, s1: s * 0.7, c: col, a0: 0.95, a1: 0 }) }
export const FX = {};
/* 0.14.0: fireballs, smoke and flame come from the shared studio effects (lib/jss-fx.js, Unity Labs CC0 flipbooks). Glows, sparks, lights, debris and sound stay ours. ?fx=0 shows the old set for comparing */
let FXS = null; const NEW = !/[?&]fx=0/.test(location.search), DAY = !NIGHT, TINT = DAY ? [0.85, 0.74, 0.68] : [0.42, 0.34, 0.32], WATER = (x, z) => !STAGE.dry && GY(x, z) < -0.5;
export const fxCover = b => { if (!FXS) return 0; if (b === 'raw') return FXS; if (b !== undefined) FXS.budget = b; return FXS.cover }; /* tests: how many screens of smoke and fire the last frame asked for; pass a number to set the limit */
export const fxReady = () => FXS ? FXS.ready : null, warmFX = () => FXS && FXS.warm();
/* our recipes were tuned for a picture 3.7 times darker, with a random still frame. Same calls, new pictures */
const via = (old, f) => ({ P: [], step() { }, clear() { }, add(o) { if (o.life <= 0.06) o.life *= FR.k; delete o.f0; delete o.f1; const n = f(o); return n ? n.add(o) : old ? old.add(o) : o } });
const asSmoke = o => { const c = o.c || [1, 1, 1], m = Math.max(...c); if (m < 1.4 && c[0] / c[2] < 1.32) return FXS.sheets.cloud.cap ? FXS.sheets.cloud : FXS.sheets.smoke; const k = m >= 1.4 ? 0.2 : 0.4; o.c = [c[0] * k, c[1] * k * 1.1, c[2] * k * 1.15]; return FXS.sheets.smoke };
const asFire = o => { const c = o.c || [1, 1, 1]; if (c[2] > c[0] * 0.8) return LITE ? FXS.sheets.fire : null; /* blue thruster flames keep the old sheet on a PC; phones save the memory */ o.c = [1, 0.7 + c[1] * 0.3, 0.65 + c[2] * 0.3]; return FXS.sheets.fire };
/* burning oil: where a wreck goes into the sea the water burns for a while. Real flames standing on the surface, a dark slick, a leaning column of smoke */
const OIL = [];
export function oil(x, z, s = 1) {
  if (!FXS || !WATER(x, z) || z > -24 || OIL.length >= (LITE ? 2 : 5) || OIL.some(o => Math.hypot(o.x - x, o.z - z) < 14)) return; const F = [];
  for (let i = 0; i < (LITE ? 3 : 6); i++) { const a = i * 2.4, r = Math.sqrt(i / 6) * 5 * s, h = rnd(9, 13) * s * (1 - i * 0.09), p = { x: x + Math.cos(a) * r * 1.3, y: 0.05, z: z + Math.sin(a) * r * 0.7, life: 1, hold: true, s0: h, s1: h, foot: 1, a0: 1, a1: 0, gy: 0, h }; FXS.sheets.flame.add(p); F.push(p) }
  FX.slick.add(x, z, 34 * s, rnd(-0.2, 0.2), 1.6); OIL.push({ x, z, s, t: 0, T: rnd(9, 13), n: 0, F });
}
function stepOil(dt) {
  for (let i = OIL.length - 1; i >= 0; i--) { const o = OIL[i]; o.t += dt; const k = Math.min(1, (o.T - o.t) / 3);
    for (const p of o.F) p.s0 = p.s1 = p.h * Math.max(0.15, k); if ((o.n -= dt) <= 0 && k > 0.3) { o.n = 0.3; FXS.sheets.smoke.add({ x: o.x + rnd(-4, 4) * o.s, y: 8 * o.s, z: o.z - 1, vx: rnd(1.5, 3), vy: rnd(6, 9), vz: 0, life: rnd(3, 4.4), s0: 6 * o.s, s1: 21 * o.s, c: [0.3 * TINT[0], 0.3 * TINT[1], 0.3 * TINT[2]], a0: 0.5 * k, a1: 0, drag: 0.15, vr: rnd(-0.2, 0.2), fade: 0.2 }) }
    if (o.t >= o.T) { for (const p of o.F) { p.hold = false; p.t = 0; p.life = 0.4 } OIL.splice(i, 1) } }
}
/* a heavy gun going off: real flame out of the barrel and smoke pushed along the shot */
export function gunfire(x, y, z, s = 6, d = { x: 0, y: 0, z: 1 }) { if (FXS) FXS.muzzle(x, y, z, d, s) }
/* smoke, fire and marks stay with the ground as the tank rolls on. A jump is a camera cut: nothing carries over */
ROLL.hooks.push((dz, jump) => {
  if (FXS) { if (jump) { FXS.clear(); OIL.length = 0; FX.slick.clear() } else { for (const k in FXS.sheets) for (const p of FXS.sheets[k].P) if (!p.tank) p.z += dz; for (const o of OIL) o.z += dz; FX.slick.im.position.z += dz } }
  if (jump) { for (const k of ['boom', 'fire', 'smoke', 'puff', 'lines']) FX[k].clear(); FX.scorch.clear(); FX.rings.clear(); return }
  for (const k of ['boom', 'fire', 'smoke', 'puff', 'glow']) for (const p of FX[k].P) if (p.life > 0.06 && !p.tank) p.z += dz;
  for (const l of FX.lines.L) if (l.p) l.p[2] += dz; FX.scorch.im.position.z += dz; FX.rings.im.position.z += dz });
export function initFX() {
  const sheet = (p, c, r, add, cap) => new Sheet(fxTex(p), c, r, add, cap);
  if (NEW) { FXS = createFx({ S, base: 'assets/fxs/', lite: LITE, renderer: R, tint: TINT, ground: (x, z) => STAGE.dry ? GY(x, z) : Math.max(0, GY(x, z)), use: LITE ? ['boom_a', 'burst', 'smoke', 'fire', ...(STAGE.dry ? [] : ['flame'])] : ['boom_hd', 'boom_a', 'boom_b', 'burst', 'smoke', 'cloud', 'fire', ...(STAGE.dry ? [] : ['flame'])], caps: { boom_hd: 24, boom_a: 48, boom_b: 48, burst: 90, smoke: 260, fire: 220 } });
    FX.slick = new Decals(fxTex('assets/fx/scorch_01.webp'), 12, 0x0b0a0c, 0.85, false, 1.6) /* the sea bed is 1.4 m down: this floats it on the surface */ }
  FX.boom = NEW ? via(null, () => null) : sheet(LITE ? 'assets/fx/explflip_s.webp' : 'assets/fx/explflip.webp', 6, 6, false, LITE ? 22 : 36); if (!NEW) FX.boom.mesh.material.uniforms.blend.value = 1;
  const fire0 = NEW && LITE ? { P: [], add: o => o, step() { }, clear() { } } : sheet('assets/fx/fire.png', 3, 3, true, NEW ? 60 : LITE ? 260 : 480); FX.fire = NEW ? via(fire0, asFire) : fire0;
  FX.fire0 = fire0; FX.smoke = NEW ? via(null, asSmoke) : sheet('assets/fx/smoke.png', 3, 3, false, LITE ? 300 : 520);
  /* dust and spray: thin smoke that fades out where it meets the ground. The old picture was nearly solid and drew flat pale patches with hard edges */
  FX.puff = sheet('assets/fx/smoke_04.webp', 1, 1, false, LITE ? 420 : 700); FX.puff.mesh.material.uniforms.soft.value = 1;
  FX.flashS = sheet('assets/fx/flash.png', 3, 3, true, 80);
  FX.glow = new Sheet(glowTex, 1, 1, true, 400);
  FX.lamp = new Sheet(haloTex(), 1, 1, true, 40);
  FX.lines = new Lines(LITE ? 260 : 420);
  FX.beams = new Lines(220);
  FX.ebolts = new Lines(220, false);
  FX.pbeam = new Lines(96, false); /* player laser sheath: normal blend so cyan holds against the bright sky */ /* Bunker Zero: enemy bolts, normal blend so red reads against the sunset */
  FX.scorch = new Decals(fxTex('assets/fx/scorch_01.webp'), 90, 0x1a1714, 0.55);
  FX.rings = new Decals(glowTex, 24, 0xff3020, 0.9, true, 0.25);
  FX.chunks = scraps; /* 0.4.0: real scrap plates (debris.js), not boxes */
  FX.blobs = new Blobs(80); initHeavy();
}
export function stepFX(dt) {
  for (const k of ['boom', 'fire', 'smoke', 'puff', 'flashS', 'glow', 'lamp']) FX[k].step(dt);
  if (FXS) { FX.fire0.step(dt); stepOil(dt); FXS.step(dt * 1.25, cam) /* a touch quicker: the view clears for the next target */ }
  stepWaves(dt); stepPops(dt);
  FX.lines.step(dt); FX.beams.step(dt); FX.ebolts.step(dt); FX.pbeam.step(dt); stepDebris(dt); stepHeavy(dt);
  for (const l of LIGHTS) { const u = l.userData; if (l.intensity > 0) { u.t += dt; const k = Math.max(0, 1 - u.t / u.d); l.intensity = u.i0 * k * k; if (k <= 0) l.intensity = 0 } }
  { const u = MZ.userData; u.hot -= dt; u.lvl = u.hot > 0 ? Math.min(1, u.lvl + dt * 40) : Math.max(0, u.lvl - dt / 0.08); MZ.intensity = u.lvl * MZ_CAP * 6 * (0.88 + Math.random() * 0.12) }
}
export function clearNew() { if (FXS) { FXS.clear(); FX.fire0.clear(); FX.slick.clear(); OIL.length = 0 } }
export function clearFX() { clearNew(); for (const k of ['boom', 'fire', 'smoke', 'puff', 'flashS', 'glow', 'lamp', 'lines', 'beams', 'chunks', 'scorch']) FX[k].clear() }
MZ.distance = 18; MZ.color.set(0x7fdcff);

// ---------- recipes (world is in metres; a mech is ~10 m, a tower 30-70 m) ----------
const CONC = new THREE.Color(0x6d6a66), DARK = new THREE.Color(0x2a2826), STEEL = new THREE.Color(0x3a3f44);
export function sparks(x, y, z, n, col = [1, 0.75, 0.4], sp = 14, len = 0.7) {
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), u = rnd(0.2, 1); FX.lines.add({ p: [x, y, z], v: [Math.cos(a) * sp * u, rnd(2, 12), Math.sin(a) * sp * u], len, grav: 26, life: rnd(0.25, 0.6), w: 0.16, c: col }) }
}
// a player laser: a hot white core inside a cyan sheath, held for one frame each, plus impact glow
export function beam(ax, ay, az, bx, by, bz, col = [0.35, 0.85, 1], w = 1) {
  FX.pbeam.add({ A: [ax, ay, az], B: [bx, by, bz], life: 0.1, w: 1.5 * w, c: [col[0] * 0.55, col[1] * 0.9, col[2]], a: 0.85 });
  FX.beams.add({ A: [ax, ay, az], B: [bx, by, bz], life: 0.1, w: 1.1 * w, c: col, a: 0.7 });
  FX.beams.add({ A: [ax, ay, az], B: [bx, by, bz], life: 0.08, w: 0.42 * w, c: [1, 1, 1], a: 1 });
}
export function beamHit(x, y, z, col = [0.4, 0.85, 1], surf = 0) {
  FX.glow.add({ x, y, z, life: 0.09, s0: 3.2, s1: 1.8, c: col, a0: 0.9, a1: 0 });
  if (Math.random() < 0.5) sparks(x, y, z, 2, surf ? [1, 0.7, 0.4] : [0.7, 0.95, 1], 10, 0.5);
  if (Math.random() < 0.25) FX.puff.add({ x, y, z, vx: rnd(-1, 1), vy: rnd(1, 3), vz: rnd(-1, 1), life: 0.8, s0: 1, s1: 3, c: [0.45, 0.43, 0.42], a0: 0.5, a1: 0, drag: 2 });
}
export function muzzle(x, y, z, col = [0.6, 0.9, 1], s = 1) {
  FX.flashS.add({ x, y, z, life: 0.06, s0: 2.2 * s, s1: 3 * s, c: col, a0: 1, a1: 0.2 });
  FX.glow.add({ x, y, z, life: 0.07, s0: 4 * s, s1: 2.5 * s, c: col, a0: 0.5, a1: 0 });
  muzzleLight(x, y - 1.6, z);
}
export function tracer(ax, ay, az, bx, by, bz, col = [1, 0.35, 0.22], w = 0.4) { FX.lines.add({ A: [ax, ay, az], B: [bx, by, bz], life: 0.09, w, c: col, slide: true }) }
// missile exhaust: a flame dot at the head and a smoke puff left behind every frame
export function trail(x, y, z, big = 1, col = [1, 0.7, 0.35]) {
  FX.glow.add({ x, y, z, life: 0.05, s0: 2.2 * big, s1: 1.4 * big, c: col, a0: 0.9, a1: 0 });
  FX.smoke.add({ x: x + rnd(-.2, .2), y, z: z + rnd(-.2, .2), vx: rnd(-.4, .4), vy: rnd(0.2, 0.8), vz: rnd(-.4, .4), life: rnd(1.2, 2.0), s0: 0.9 * big, s1: 3.6 * big, c: [1.35, 1.3, 1.25], a0: 0.36, a1: 0, drag: 1.2, vr: rnd(-.5, .5), fade: 0.08 });
}
export function dust(x, z, s = 1, col = [0.6, 0.57, 0.52]) {
  for (let i = 0; i < (LITE ? 3 : 5); i++) { const a = rnd(0, 6.28); FX.puff.add({ x: x + Math.cos(a) * s, y: 0.6, z: z + Math.sin(a) * s, vx: Math.cos(a) * 4 * s, vy: rnd(0.5, 1.5), vz: Math.sin(a) * 4 * s, life: rnd(0.8, 1.3), s0: 1.5 * s, s1: 4.5 * s, c: col, a0: 0.55, a1: 0, drag: 2.5 }) }
}
// the big one: flipbook fireball, flame burst, sparks, lingering smoke column, debris, scorch, light, shake
export function explosion(x, y, z, size = 1, { loud = true, debris = true, quiet = false } = {}) {
  const s = size * 2.6, /* right under the bow (a bomb the tank runs over): a smaller, quicker fireball, so it never curtains the screen */ nr = z > -26 && z < 6 && Math.abs(x) < 20 && y < 14 ? 0.42 : 1;
  if (FXS) { FXS.explosion(x, y, z, size * 3 * nr, { smoke: nr < 1 ? 0 : Math.hypot(x, y - 15, z) < 48 ? 0.2 : 0.6, skirt: !WATER(x, z) }); if (size >= 1 && y < 9) oil(x, z, Math.min(1.6, size * 0.8)) }
  else FX.boom.add({ x, y: y + 1.6 * s * nr, z, life: (1.3 + size * 0.2) * (nr < 1 ? 0.6 : 1), s0: 5.5 * s * nr, s1: 7 * s * nr, r: rnd(-0.3, 0.3), f0: 0, f1: 35, a0: 1, a1: 1, fade: 0.75 });
  if (!FXS) for (let i = 0; i < (LITE ? 10 : 18) * Math.min(2, size); i++) { const a = rnd(0, 6.28), u = rnd(0.3, 1);
    FX.fire.add({ x: x + Math.cos(a) * 0.6, y: y + 0.8, z: z + Math.sin(a) * 0.6, vx: Math.cos(a) * 7 * u * s, vy: rnd(2, 8) * s * 0.6, vz: Math.sin(a) * 7 * u * s, life: rnd(0.35, 0.75), s0: rnd(1, 1.8) * s, s1: rnd(2, 3) * s, c: [1, rnd(0.6, 0.9), 0.5], a0: 1, a1: 0, drag: 4, vr: rnd(-2, 2) }) }
  /* close blasts get less smoke so they never curtain the screen */ const close = Math.hypot(x, y - 15, z) < 48, sc = NIGHT ? [1.7, 1.15, 1.1] : [6.5, 3.6, 2.6];
  if (!FXS) for (let i = 0; i < (LITE ? 4 : close ? 3 : 7); i++) FX.smoke.add({ x: x + rnd(-1, 1) * s, y: y + rnd(0.8, 2) * s, z: z + rnd(-1, 1) * s, vx: rnd(-1, 1), vy: rnd(1, 2.6), vz: rnd(-1, 1), life: close ? rnd(1.6, 2.6) : rnd(3, 5), s0: 2 * s * nr, s1: (close ? 3.4 : 6) * s * nr, c: sc, a0: close ? 0.22 : 0.32, a1: 0, drag: 0.7, vr: rnd(-.25, .25), fade: 0.2 });
  FX.glow.add({ x, y: y + 1.2 * s, z, life: 0.45, s0: 8 * s * nr, s1: 5 * s * nr, c: [1, 0.5, 0.18], a0: 0.65, a1: 0 });
  sparks(x, y + 1, z, LITE ? 10 : 20, [1, 0.7, 0.3], 16 * Math.sqrt(size), 1.1);
  if (debris) for (let i = 0; i < (LITE ? 3 : 6); i++) { const a = rnd(0, 6.28), sp = rnd(5, 14) * Math.sqrt(size);
    FX.chunks.add({ x, y: y + 1, z, vx: Math.cos(a) * sp, vy: rnd(6, 16), vz: Math.sin(a) * sp, s: [rnd(0.3, 0.8), rnd(0.25, 0.6), rnd(0.3, 0.7)].map(v => v * Math.sqrt(size)), col: i & 1 ? STEEL : CONC, life: rnd(3, 5) }) }
  if (y < GY(x, z) + 2.5 && GY(x, z) > -0.5) FX.scorch.add(x, z, 2.2 * s);
  flash(x, y + 4, z, 14 * size, 0.4, 0xff8a3a, 30 * Math.sqrt(size));
  shake(Math.min(1, 0.4 * size));
  if (loud && !quiet) blastSound(x, z, Math.min(1.3, 0.6 + size * 0.35));
}
// a building coming down: rolling dust wall, debris from the top, sparks and fire bursts up the face
export function collapseFX(b, k) {
  const { cx, cz, w, d, h } = b, r = Math.max(w, d) * 0.5;
  for (let i = 0; i < (TOUCH ? 3 : 6); i++) { const a = rnd(0, 6.28), e = r * rnd(0.6, 1.1);
    FX.puff.add({ x: cx + Math.cos(a) * e, y: rnd(1, 4), z: cz + Math.sin(a) * e, vx: Math.cos(a) * rnd(6, 14), vy: rnd(0.5, 3), vz: Math.sin(a) * rnd(6, 14), life: rnd(2, 3.5), s0: 5, s1: 14, c: STAGE.dust || [0.62, 0.59, 0.54], a0: 0.6, a1: 0, drag: 1.4, vr: rnd(-.3, .3) }) }
  if (Math.random() < 0.5) FX.chunks.add({ x: cx + rnd(-w, w) * 0.5, y: h * (1 - k) + rnd(0, 4), z: cz + rnd(-d, d) * 0.5, vx: rnd(-6, 6), vy: rnd(2, 8), vz: rnd(-6, 6), s: [rnd(0.8, 2), rnd(0.6, 1.5), rnd(0.8, 2)], col: Math.random() < 0.6 ? CONC : DARK, life: rnd(4, 6) });
  if (Math.random() < 0.12) explosion(cx + rnd(-w, w) * 0.4, rnd(2, h * (1 - k) + 2), cz + rnd(-d, d) * 0.4, rnd(0.6, 1.1), { debris: false, loud: false });
}
// a burning building: flames and a smoke column from a point on its face
export function burn(x, y, z, s = 1) {
  FX.fire.add({ x: x + rnd(-1, 1), y, z: z + rnd(-1, 1), vx: rnd(-.5, .5), vy: rnd(2, 4), vz: rnd(-.5, .5), life: rnd(0.5, 0.9), s0: 2 * s, s1: 3.5 * s, c: [1, rnd(0.5, 0.8), 0.35], a0: 0.9, a1: 0, drag: 1, vr: rnd(-1, 1) });
  if (Math.random() < 0.5) FX.smoke.add({ x, y: y + 2, z, vx: rnd(-.5, .5) + 1.2, vy: rnd(3, 5), vz: rnd(-.5, .5), life: rnd(4, 6), s0: 3 * s, s1: 11 * s, c: [4.6, 2.0, 1.4], a0: 0.5, a1: 0, drag: 0.3, vr: rnd(-.2, .2), fade: 0.15 });
}
export function ring(x, z, r, k, col) { const c = col || new THREE.Color().setRGB(1, 0.18 + 0.3 * k, 0.1); FX.rings.add(x, z, r * 2, 0, 1, c) }
export const FXTIME = () => CLOCK.t;

/* ---------- 0.3.0: blaster bolts, flak, hit bursts and big booms (Dead Aim 0.5.0 "Big Booms" layers) ---------- */
/* a short thick streak with a hot head that visibly travels; the hit itself was already decided (hitscan) */
export function bolt(ax, ay, az, bx, by, bz, col, w = 1, speed = 1300) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) + 1e-4, life = Math.max(0.035, d / speed), k = speed / d;
  FX.lines.add({ p: [ax, ay, az], v: [dx * k, dy * k, dz * k], len: Math.min(d, 7 * w), life, w: 0.5 * w, c: col, a: 1 });
  FX.lines.add({ p: [ax, ay, az], v: [dx * k, dy * k, dz * k], len: Math.min(d, 4 * w), life, w: 0.16 * w, c: [1, 1, 1], a: 1 });
  FX.glow.add({ x: ax, y: ay, z: az, vx: dx * k, vy: dy * k, vz: dz * k, life, s0: 1.6 * w, s1: 1.6 * w, c: col, a0: 1, a1: 1 });
  return life;
}
/* flak: a hot flash, a dark burst cloud and a few short splinters, all centred on the point (nothing flies off like a ricochet) */
export function flak(x, y, z, k = 1, col = [1, 0.62, 0.3]) {
  FX.flashS.add({ x, y, z, life: 0.07, s0: 1.4 * k, s1: 2.4 * k, c: [1, 0.7, 0.38], a0: 0.9, a1: 0 });
  FX.glow.add({ x, y, z, life: 0.22, s0: 5 * k, s1: 2.5 * k, c: col, a0: 0.9, a1: 0 });
  FX.puff.add({ x, y, z, vx: rnd(-0.5, 0.5), vy: rnd(0.3, 0.9), vz: rnd(-0.5, 0.5), life: rnd(0.9, 1.3), s0: 1.2 * k, s1: 3.4 * k, c: [0.3, 0.27, 0.26], a0: 0.7, a1: 0, drag: 2.4 });
  for (let i = 0; i < (LITE ? 4 : 7); i++) { const a = rnd(0, 6.28), b = rnd(-1, 1), u = rnd(6, 12) * k;
    FX.lines.add({ p: [x, y, z], v: [Math.cos(a) * u, b * u, Math.sin(a) * u], len: 0.5 * k, life: rnd(0.07, 0.13), w: 0.12 * k, c: [1, 0.75, 0.4] }) }
}
/* 0.16.0 the main gun, from Demo Blaster's cannon. At the barrel: a hard flash with a tongue of flame along the shot, and smoke thrown out to the sides, never up the middle of the view */
export function cannonMuzzle(p, n, k = 1) {
  if (FXS) for (let i = 0; i < 3; i++) FXS.sheets.fire.add({ x: p.x + n.x * i * 0.7, y: p.y + n.y * i * 0.7, z: p.z + n.z * i * 0.7, vx: n.x * 14, vy: n.y * 14, vz: n.z * 14, life: rnd(0.045, 0.075), s0: (1 - i * 0.18) * k, s1: (1.7 - i * 0.35) * k, a0: 0.95, a1: 0, gy: -1e6, near: 0 });
  FX.flashS.add({ x: p.x, y: p.y, z: p.z, life: 0.05, s0: 0.9 * k, s1: 1.5 * k, c: [1, 0.8, 0.5], a0: 0.95, a1: 0.1 }); FX.glow.add({ x: p.x, y: p.y, z: p.z, life: 0.09, s0: 2.4 * k, s1: 1.2 * k, c: [1, 0.5, 0.18], a0: 0.4, a1: 0 });
  for (let i = 0; i < (LITE ? 2 : 6); i++) { const s = i & 1 ? 1 : -1; FX.puff.add({ x: p.x + n.x * 0.5, y: p.y, z: p.z + n.z * 0.5, vx: s * rnd(5, 10) + n.x * 4, vy: rnd(-1.5, 0.8), vz: n.z * rnd(4, 9), life: rnd(0.25, 0.45), s0: 0.35, s1: rnd(1.2, 1.9), c: [0.5, 0.45, 0.41], a0: 0.15, a1: 0, drag: 3.4 }) }
  muzzleLight(p.x, p.y - 1.6, p.z);
}
/* the shell: a fat hot streak and a thin line of smoke left on its path. Returns how long it flies */
export function shell(a, b, w = 1.7) { const d = a.distanceTo(b), v = Math.max(800, d / 0.17), t = bolt(a.x, a.y, a.z, b.x, b.y, b.z, [1, 0.56, 0.2], w, v), n = Math.min(LITE ? 4 : 9, d / 12 | 0), A = a.clone(), B = b.clone();
  for (let i = 2; i < n; i++) { const k = i / n; later(k * t, () => FX.puff.add({ x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, z: A.z + (B.z - A.z) * k, vx: 0, vy: 0.4, vz: 0, life: rnd(0.3, 0.5), s0: 0.4 + k * 0.5, s1: 1 + k * 1.6, c: [0.72, 0.68, 0.64], a0: 0.26, a1: 0, drag: 1 })) } return t }
/* where it goes off: one hard fireball, then smaller charges popping all round it with black flak smoke and hot splinters. k = size, R = how far the small ones reach */
export function flakBurst(x, y, z, k = 1, R = 7, low = false) {
  const col = NIGHT ? [0.2, 0.17, 0.17] : [0.17, 0.14, 0.13];
  if (FXS) { FXS.explosion(x, y, z, 2.3 * k, { smoke: 0.2, skirt: low, tongues: !LITE }); /* a column of earth */ if (low) for (let i = 0; i < (LITE ? 3 : 6); i++) FXS.sheets.burst.add({ x: x + rnd(-2, 2) * k, y: y + 1, z: z + rnd(-1, 1) * k, vx: rnd(-5, 5) * k, vy: rnd(12, 26) * k, vz: rnd(-3, 3), drag: 1.8, grav: 14, life: rnd(0.8, 1.3), s0: 2.4 * k, s1: rnd(6, 9) * k, c: (STAGE.dust || [0.66, 0.57, 0.47]).map(v => v * 0.95), a0: 0.85, a1: 0, fade: 0.05, f0: 7 }) } else flak(x, y, z, 2.6 * k);
  FX.flashS.add({ x, y, z, life: 0.07, s0: 5 * k, s1: 8 * k, c: [1, 0.86, 0.64], a0: NIGHT ? 0.5 : 0.85, a1: 0 }); /* kept soft: three a second must not strobe a dark stage */ FX.glow.add({ x, y, z, life: 0.34, s0: 18 * k, s1: 12 * k, c: [1, 0.48, 0.16], a0: NIGHT ? 0.26 : 0.45, a1: 0 }); flash(x, y + 2, z, 9 * k, 0.22, 0xffa050, 34);
  for (let i = 0; i < (LITE ? 2 : 4); i++) FX.puff.add({ x: x + rnd(-1.4, 1.4) * k, y: y + rnd(-1, 1.4) * k, z: z + rnd(-1, 1) * k, vx: rnd(-1.5, 1.5), vy: rnd(0.4, 1.4), vz: rnd(-1, 1), life: rnd(0.6, 1), s0: 3.4 * k, s1: rnd(8, 11) * k, c: col, a0: 0.55, a1: 0, drag: 2 });
  for (let i = 0; i < (LITE ? 7 : 15); i++) { const a = rnd(0, 6.28), b = low ? rnd(0.1, 1) : rnd(-1, 1), c = Math.sqrt(1 - b * b), u = rnd(26, 52) * Math.sqrt(k); FX.lines.add({ p: [x, y, z], v: [Math.cos(a) * c * u, b * u, Math.sin(a) * c * u], len: rnd(2, 4.4) * k, grav: 26, life: rnd(0.16, 0.38), w: rnd(0.2, 0.38) * k, c: [1, rnd(0.6, 0.86), 0.34] }) }
  const n = LITE ? 3 : 7, a0 = rnd(0, 6.28); for (let i = 0; i < n; i++) later(0.035 + i * rnd(0.018, 0.034), () => { const a = a0 + i * 2.4, r = R * rnd(0.45, 1), X = x + Math.cos(a) * r, Y = y + (low ? rnd(0.12, 0.55) : rnd(-0.6, 0.6)) * R, Z = z + Math.sin(a) * r * 0.6;
    if (FXS) (i & 1 && FXS.sheets.boom_b && FXS.sheets.boom_b.cap ? FXS.sheets.boom_b : FXS.sheets.boom_a).add({ x: X, y: Y, z: Z, life: rnd(0.45, 0.7), s0: 3 * k, s1: 6.4 * k, r: rnd(-0.6, 0.6), a0: 1, a1: 0 });
    FX.flashS.add({ x: X, y: Y, z: Z, life: 0.05, s0: 2.8 * k, s1: 5 * k, c: [1, 0.86, 0.6], a0: 1, a1: 0 }); FX.puff.add({ x: X, y: Y, z: Z, vx: 0, vy: 0.5, vz: 0, life: rnd(0.55, 0.95), s0: 2 * k, s1: 6 * k, c: col, a0: 0.6, a1: 0, drag: 2 }) });
}
/* a hit on armour: an orange pop, a lick of flame, hot sparks that drop, grey smoke and now and then a plate knocked loose */
export function impact(x, y, z, k = 1) {
  FX.glow.add({ x, y, z, life: 0.1, s0: 3 * k, s1: 1.4 * k, c: [1, 0.55, 0.2], a0: 0.9, a1: 0 });
  FX.fire.add({ x, y, z, vx: rnd(-1, 1), vy: rnd(0.5, 2), vz: rnd(0, 2), life: rnd(0.16, 0.26), s0: 1.1 * k, s1: 2.1 * k, c: [1, 0.62, 0.28], a0: 1, a1: 0 });
  FX.puff.add({ x, y, z, vx: rnd(-0.6, 0.6), vy: rnd(0.8, 1.8), vz: rnd(0, 1), life: rnd(0.7, 1.1), s0: 0.8 * k, s1: 2.6 * k, c: [0.34, 0.31, 0.3], a0: 0.6, a1: 0, drag: 2 });
  for (let i = 0; i < (LITE ? 3 : 6); i++) FX.lines.add({ p: [x, y, z], v: [rnd(-7, 7) * k, rnd(1, 9) * k, rnd(0, 7) * k], len: 0.35 * k, grav: 24, life: rnd(0.18, 0.42), w: 0.07 * k, c: [1, 0.6, 0.22] });
  if (Math.random() < 0.22) scraps.add({ x, y, z, vx: rnd(-5, 5), vy: rnd(4, 9), vz: rnd(1, 6), s: [0.35 * k, 0.3 * k, 0.4 * k], life: 2 });
}
/* camera-facing shockwave rings in the air (Void Ace), a fixed pool so nothing recompiles mid-fight */
const AIRW = [], airGeo = new THREE.RingGeometry(0.9, 1, 48); let airI = 0;
function airRing(x, y, z, size) {
  if (!AIRW.length) for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(airGeo, new THREE.MeshBasicMaterial({ color: 0xff8a40, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.visible = false; m.frustumCulled = false; S.add(m); AIRW.push({ m, t: 1, size: 1 }) }
  const w = AIRW.find(o => o.t >= 1) || AIRW[airI = (airI + 1) % AIRW.length];
  w.t = 0; w.size = size; w.m.position.set(x, y, z); w.m.lookAt(cam.getWorldPosition(new THREE.Vector3())); w.m.visible = true;
}
const WAVES = [], POPS = [];
export function shockwave(x, z, r, d = 0.42, pale) { WAVES.push({ x, z, r, d, t: 0, pale }) }
function stepWaves(dt) {
  FX.rings.clear(); /* redrawn every step: without this the last rings of a blast stayed on the ground as a red glow */
  for (let i = WAVES.length - 1; i >= 0; i--) { const w = WAVES[i]; w.t += dt; const k = w.t / w.d; if (k >= 1) { WAVES.splice(i, 1); continue }
    const e = 1 - (1 - k) * (1 - k); FX.rings.add(w.x, w.z, w.r * 2 * (0.15 + 0.85 * e), 0, 1, (w.pale ? new THREE.Color().setRGB(1, 0.86, 0.7) : new THREE.Color().setRGB(1 - k * 0.5, 0.45 - k * 0.3, 0.12)).multiplyScalar((1 - k) * (w.pale ? 0.5 : 0.9))) }
  for (const w of AIRW) { if (w.t >= 1) continue; w.t = Math.min(1, w.t + dt / 0.5); const k = 1 - (1 - w.t) ** 3; w.m.scale.setScalar(w.size * (1 + k * 5)); w.m.material.opacity = 0.35 * (1 - w.t) ** 2; if (w.t >= 1) w.m.visible = false }
}
function stepPops(dt) { for (let i = POPS.length - 1; i >= 0; i--) { const p = POPS[i]; p.t -= dt; if (p.t <= 0) { POPS.splice(i, 1); p.fn() } } }
export function later(t, fn) { POPS.push({ t, fn }) }
export const SCREEN = { flash: () => { } };
/* the big one: on top of explosion(), a white-hot core, an air shockwave, embers, a flat dust ring when near the ground,
   a second pop 0.42 s later and a warm screen flash */
export function bigBlast(x, y, z, size = 1.6) {
  const nr = z > -26 && z < 6 && Math.abs(x) < 20 && y < 14 ? 0.45 : 1; explosion(x, y, z, size);
  FX.flashS.add({ x, y: y + 1, z, life: 0.16, s0: 6 * size * nr, s1: 9 * size * nr, c: [1, 0.95, 0.85], a0: 1, a1: 0 });
  FX.glow.add({ x, y: y + 1, z, life: 0.7 * nr, s0: 11 * size * nr, s1: 7 * size * nr, c: [1, 0.42, 0.12], a0: 0.55, a1: 0 });
  if (nr === 1) airRing(x, y + 1, z, 2.2 * size);
  for (let i = 0; i < (LITE ? 10 : 18); i++) { const a = rnd(0, 6.28), u = rnd(2, 9) * size;
    FX.lines.add({ p: [x + rnd(-1, 1), y + rnd(1, 2.5), z + rnd(-1, 1)], v: [Math.cos(a) * u, rnd(4, 12), Math.sin(a) * u], len: 0.25, grav: 7, life: rnd(1, 2.1), w: 0.09, c: [1, 0.55, 0.18] }) }
  const gy = GY(x, z); if (y - gy < 4 && gy > -0.5) { shockwave(x, z, 6 * size);
    for (let i = 0; i < (LITE ? 10 : 16); i++) { const a = i / 16 * 6.28 + rnd(-0.15, 0.15), sp = rnd(7, 12) * size * 0.7;
      if (nr < 1 && i & 1) continue; FX.puff.add({ x: x + Math.cos(a) * 1.2, y: gy + 0.4, z: z + Math.sin(a) * 1.2, vx: Math.cos(a) * sp, vy: rnd(0.2, 0.8), vz: Math.sin(a) * sp, life: rnd(0.8, 1.3), s0: 1.4 * size, s1: 4 * size, c: STAGE.dust || [0.62, 0.55, 0.48], a0: 0.65, a1: 0, drag: 2.6 }) } }
  later(0.42, () => { explosion(x + rnd(-2, 2), y + rnd(0, 2), z + rnd(-2, 2), size * 0.55, { debris: false, loud: false }); snd3('boomclose' + (1 + (Math.random() * 3 | 0)), x, y, z, { vol: 0.5, rate: 1.15, ref: 80 }) });
  snd3('subdrop', x, y, z, { vol: 0.8, ref: 120 }); snd3('debris2', x, y, z, { vol: 0.5, ref: 60 });
  /* 0.5.3: no freeze frame here, it read as a stutter */ SCREEN.flash(Math.min(0.6, 0.12 + size * 0.1));
}
