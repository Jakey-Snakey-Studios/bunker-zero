// Set dressing and light shared by every stage: floodlight masts with pools of light, searchlights that hunt fliers, contact
// shadows under buildings, scattered rock, the red fuel drums you can blow up, and the coast's shore guns that fight beside you.
import { THREE, S, RG, ROLL, EYE, rnd, damp, clamp, shake, glowTex, HALO, LITE, every } from './core.js';
import { GL, groundY, fitModel, shadowy, CONTACT, W } from './world.js';
import { FX, bigBlast, bolt, impact, flash, flakBurst, later } from './fx.js';
import { E, damage, blastRadius } from './enemies.js';
import { snowOn, DOMES } from './arctic.js';
import { registerRock, rubbleBurst } from './debris.js';
import { snd3 } from './audio.js';
import { createLight } from '../../lib/jss-light.js';
import { UFO, ICE, CITY, GRAVE, NIGHT, DRY } from './stage.js';
import { LANT } from './grave.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _a = V3(), _b = V3(), _c = V3(), _o = new THREE.Object3D(), gy = (x, z) => Math.max(DRY ? 0 : -9, groundY(x, z));
const rs = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
/* colour of the lamps: sodium amber on the coast and in the desert, warm white against the blue snow */
const LAMP = ICE ? [1, 0.74, 0.42] : UFO ? [1, 0.6, 0.26] : [1, 0.55, 0.24];
const MASTS = CITY ? [[-21, -50], [21, -50], [-21, -84], [21, -84], [-66, -80], [66, -80], [-100, -54], [100, -54], [-21, -124], [21, -124]] : DRY ? [[-46, -64], [48, -62], [-17, -56], [20, -54], [-86, -70], [88, -66], [-4, -92], [-74, -112], [60, -116]] : [[-37, -30], [34, -30], [-70, -30], [70, -33]];
const LIGHTS = CITY ? [[-44, 8, -82], [44, 8, -82]] : DRY ? [[-46, 9, -76], [47, 8.5, -74]] : [[-52, 8, -36], [50, 8, -38]];

const inst = (g, m, n, order) => { const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; if (order) im.renderOrder = order; RG.add(im); return im };
const put = (im, i, x, y, z, sx, sy = sx, sz = sx, ry = 0) => { _o.position.set(x, y, z); _o.rotation.set(0, ry, 0); _o.scale.set(sx, sy, sz); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix) };
const glowMat = (c, op) => new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(...c).multiplyScalar(op), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, fog: false });
const coneMat = (c, gain) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(...c) }, g: { value: gain } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: 'varying float vL; varying vec3 vN, vV; void main(){ vL = uv.y; mat4 m = modelViewMatrix;\n#ifdef USE_INSTANCING\n m = m * instanceMatrix;\n#endif\n vec4 p = m * vec4(position, 1.); vN = normalize(mat3(m) * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying float vL; varying vec3 vN, vV; uniform vec3 c; uniform float g; void main(){ float e = abs(dot(vN, vV)) / max(1e-3, length(vN) * length(vV)); gl_FragColor = vec4(c * g * pow(clamp(vL, 0.001, 1.), 1.7) * e * e, 1.); }' });

/* the shared studio lighting: lamp light that lies on the ground, star-shaped lamp glare, and beams with soft sides and drifting dust. ?light=0 shows the old discs and cones */
const LT = createLight({ S, base: 'assets/light/', lite: LITE, use: ['soft', 'star'], flashes: 0 }), AIR = { value: 0 };
const poolMat = (c, op) => { if (!LT.on) return glowMat(c, op); const m = new THREE.MeshBasicMaterial({ map: LT.tex('soft'), color: new THREE.Color(...c).multiplyScalar(op * 42), transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, fog: false, toneMapped: false }); return m };
/* a pool of colored light on level ground, dark until lit(k) */
export function groundPool(c, op, w, d) { const m = poolMat(c, op), c0 = m.color.clone(), o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); o.frustumCulled = false; o.renderOrder = 1; o.visible = false; S.add(o); return { o, lit(k, x = 0, y = 0.5, z = 0) { BEAT.n = 2; o.visible = k > 0.01; m.color.copy(c0).multiplyScalar(k); o.position.set(x, y, z) } } }
const haloMat = (c, op) => { const m = glowMat(c, op); if (LT.on) m.map = LT.tex('star'); return m };
const beamMat = (c, gain) => { const m = coneMat(c, gain); if (!LT.on) return m; m.uniforms.t = AIR;
  m.vertexShader = m.vertexShader.replace('varying float vL;', 'varying float vL; varying vec3 vW;').replace(' vec4 p = m *', ' mat4 w = modelMatrix;\n#ifdef USE_INSTANCING\n w = w * instanceMatrix;\n#endif\n vW = (w * vec4(position, 1.)).xyz; vec4 p = m *');
  m.fragmentShader = `varying float vL; varying vec3 vN, vV, vW; uniform vec3 c; uniform float g, t;
    float h(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main(){ float e = clamp(abs(dot(vN, vV)) / max(1e-3, length(vN) * length(vV)), 0., 1.);
      vec3 q = vW * .16 + vec3(t * .25, t * .06, t * .1); float d = .55 + .9 * (n(q) * .65 + n(q * 2.7) * .35);
      gl_FragColor = vec4(c * g * pow(clamp(vL, .001, 1.), 2.1) * pow(e, 2.6) * d, 1.); }`; return m };

const BEAMS = [];
function buildLights() {
  const n = MASTS.length, steel = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.6, metalness: 0.6 }), H = 10.5;
  const mast = inst(new THREE.CylinderGeometry(0.13, 0.22, H, 8).translate(0, H / 2, 0), steel, n), bar = inst(new THREE.BoxGeometry(2.6, 0.5, 0.5).translate(0, H, 0.1), steel, n), face = inst(new THREE.BoxGeometry(2.3, 0.34, 0.1).translate(0, H, 0.38), new THREE.MeshBasicMaterial({ color: new THREE.Color(...LAMP).multiplyScalar(2.2), toneMapped: false }), n);
  /* the pools drape over the ground, so slopes never cut them off */
  let poolUV;
  const pp = [], pu = [], pi = []; for (const [x, z] of MASTS) { const b = pp.length / 3; for (let j = 0; j <= 14; j++) for (let i = 0; i <= 18; i++) { const u = i / 18, v = j / 14, px = x + (u - 0.5) * 34, pz = z + 4 + (v - 0.5) * 26; pp.push(px, gy(px, pz) + 0.28, pz); pu.push(u, v); if (i < 18 && j < 14) { const a = b + j * 19 + i; pi.push(a, a + 19, a + 1, a + 1, a + 19, a + 20) } } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); g.setIndex(pi); poolUV = g.attributes.uv; const o = new THREE.Mesh(g, poolMat(LAMP, CITY ? 0.3 : ICE ? 0.5 : NIGHT ? 0.62 : 0.34)); o.frustumCulled = false; o.renderOrder = 1; RG.add(o) }
  const cone = inst(new THREE.CylinderGeometry(0.08, 0.5, 1, 24, 1, true).translate(0, -0.5, 0), beamMat(LAMP, NIGHT ? 0.2 : 0.12), n, 3), halo = inst(new THREE.PlaneGeometry(1, 1), haloMat(LAMP, 0.7), n, 3);
  MASTS.forEach(([x, z], i) => { const y = gy(x, z); for (const m of [mast, bar, face]) put(m, i, x, y, z, 1); put(cone, i, x, y + H, z + 1.2, 17, H, 14); put(halo, i, x, y + H, z + 0.7, 5.5); CONTACT.push([x, z, 1.6]) });
  if (GRAVE) { /* heights are taken once, while the ground is where the masts were planted. A dark lamp's pool reads only the black corner of its picture */ const Y = MASTS.map(([x, z]) => gy(x, z)), uv0 = poolUV.array.slice(), PV = 19 * 15;
    LANT.list = MASTS.map(([x, z], i) => ({ i, x, z, lit: true, t: 0 })); LANT.show = (i, on) => { const [x, z] = MASTS[i], y = Y[i], k = on ? 1 : 0; for (let q = i * PV * 2; q < (i + 1) * PV * 2; q++) poolUV.array[q] = uv0[q] * k; poolUV.needsUpdate = true; put(cone, i, x, y + H, z + 1.2, 17 * k, H * k, 14 * k); put(halo, i, x, y + H, z + 0.7, 5.5 * k); put(face, i, x, y, z, k); for (const m of [cone, halo, face]) m.instanceMatrix.needsUpdate = true } }
  /* searchlights on the blockhouses either side: they hunt the nearest flier, and sweep the sky when there is none */
  const g = new THREE.CylinderGeometry(0.012, 0.055, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), m = beamMat(CITY || ICE ? [0.8, 0.9, 1] : UFO ? [0.75, 0.95, 1] : [1, 0.86, 0.66], CITY ? 0.1 : ICE ? 0.26 : UFO ? 0.17 : 0.15);
  LIGHTS.forEach(([x, y, z], i) => { const o = new THREE.Mesh(g, m); o.position.set(x, Math.max(gy(x, z), 0) + y, z); o.scale.setScalar(300); o.frustumCulled = false; o.renderOrder = 3; S.add(o); BEAMS.push({ o, dir: V3(i ? -0.3 : 0.3, 0.5, -1).normalize(), t: i * 3, tgt: null, tt: 0 }) });
}
function stepLights(dt) { AIR.value += dt;
  for (const b of BEAMS) { b.t += dt; b.tt -= dt; const p = b.o.position;
    if (b.tt <= 0 || (b.tgt && (!b.tgt.alive || b.tgt.gone))) { b.tt = rnd(1.5, 3); let best = null, bd = 1e9; for (const e of E.list) { if (!e.alive || e.dying || e.kind === 'raider' || e.kind === 'striker' || e.pos.z > -25 || BEAMS.some(q => q !== b && q.tgt === e)) continue; const d = e.pos.distanceTo(p); if (d < bd) { bd = d; best = e } } b.tgt = best }
    if (b.tgt) _a.copy(b.tgt.pos).sub(p).normalize(); else _a.set(Math.sin(b.t * 0.5) * 0.7, 0.55 + 0.2 * Math.sin(b.t * 0.33), -1).normalize();
    b.dir.lerp(_a, 1 - Math.exp(-2.6 * dt)).normalize(); b.o.lookAt(_b.copy(p).add(b.dir)); FX.lamp.add({ x: p.x, y: p.y, z: p.z, life: 0.02, s0: (CITY ? 2.6 : 4) * HALO, s1: (CITY ? 2.6 : 4) * HALO, c: [0.9, 0.95, 1], a0: CITY ? 0.55 : 0.8, a1: CITY ? 0.55 : 0.8 }) }
}
/* soft dark patch where something heavy meets the ground */
export function buildContacts() {
  const m = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: ICE ? 0.5 : 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), im = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, CONTACT.length, 1);
  CONTACT.forEach(([x, z, r], i) => put(im, i, x, gy(x, z) + 0.12, z, r * 2.9));
}
function buildRocks(src) {
  const n = LITE ? 36 : 64, spots = []; for (let i = 0; spots.length < n && i < 400; i++) { const x = rs(i * 3.7) * 420 - 210, z = i % 3 === 2 ? 14 + rs(i * 5.3 + 2) * 170 : -72 - rs(i * 5.3 + 2) * 210; if (Math.abs(x) < (z > 0 ? 24 : z > -128 ? 118 : 20) && (z > 0 || z <= -128 || rs(i) < 0.72)) continue; if (DOMES.some(d => Math.hypot(d.x - x, d.z - z) < d.r * 2)) continue; spots.push([x, z, 0.7 + rs(i * 9.1) ** 2 * 3.4, rs(i * 2.3) * 6.28]) }
  if (!DRY || CITY) spots.length = 0; if (!spots.length) return; src.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(src), c = box.getCenter(V3());
  src.traverse(o => { if (!o.isMesh) return; const g = o.geometry, im = inst(g, o.material, spots.length), base = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y - 0.25, -c.z).multiply(o.matrixWorld); im.receiveShadow = true; o.material.envMapIntensity = 0.5; if (UFO) o.material.color.setRGB(1.1, 0.74, 0.58); if (ICE) o.material.color.setRGB(0.55, 0.64, 0.8);
    spots.forEach(([x, z, s, r], i) => { _o.position.set(x, gy(x, z), z); _o.rotation.set(0, r, 0); _o.scale.set(s, s * 1.5, s); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix.clone().multiply(base)) }) }); if (ICE) snowOn(src, 0.6);
}

/* ---------- giant unexploded bombs, nose down in the ground right on the troops' path. A short burst sets one off; later another one falls and fails to go off ---------- */
const STACKS = [[-19, -30], [21, -31], [1, -38], [-45, -41], [45, -43], [-29, -60], [9, -64]].map(([x, z], i) => ({ x, z, hp: 5, st: 'on', t: 0, y: 0, i, hot: 0, v: 0, ax: V3((rs(i * 7.1) - 0.5) * 0.62, 1, 0.1 + rs(i * 3.3) * 0.34).normalize(), r: (rs(i * 5.9) - 0.5) * 0.9 })), DR = { im: [], base: [], rim: [] };
const LEN = 11, SUNK = 2.6, HP = 5, _qb = new THREE.Quaternion(), _qr = new THREE.Quaternion(), YUP = V3(0, 1, 0);
export const UXO = { src: null };
function buildDrums(src, rock) {
  UXO.src = src;
  src.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(src), k = LEN / (box.max.y - box.min.y), c = box.getCenter(V3());
  src.traverse(o => { if (!o.isMesh) return; const im = inst(o.geometry, o.material, STACKS.length); im.castShadow = im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.material.envMapIntensity = 1; o.material.side = THREE.DoubleSide; o.material.emissiveMap = o.material.map; o.material.emissive = new THREE.Color(1, 1, 1).multiplyScalar(NIGHT ? 0.42 : 0.2); DR.im.push(im); DR.base.push(new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z)).multiply(o.matrixWorld)) });
  /* the ground it threw up when it hit: a broken ring of the stage's own rock */
  rock.updateMatrixWorld(true); const rb = new THREE.Box3().setFromObject(rock), rc = rb.getCenter(V3()), rk = 1 / Math.max(rb.max.x - rb.min.x, rb.max.z - rb.min.z), N = LITE ? 9 : 15;
  rock.traverse(o => { if (!o.isMesh) return; const m = o.material.clone(); m.envMapIntensity = 0.5; m.color.setRGB(...(ICE ? [0.62, 0.72, 0.88] : CITY ? [0.42, 0.4, 0.4] : UFO ? [0.95, 0.6, 0.46] : [0.8, 0.7, 0.6])); let g = o.geometry; if (FAR) { g = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); g.setIndex(new THREE.BufferAttribute(FAR, 1)) } const im = inst(g, m, STACKS.length * N), base = new THREE.Matrix4().makeTranslation(-rc.x, -rc.y, -rc.z).multiply(o.matrixWorld); im.userData.full = o.geometry; im.receiveShadow = true; let q = 0;
    for (const s of STACKS) for (let i = 0; i < N; i++) { const h = s.i * 31 + i * 7.7, a = i / N * 6.28 + rs(h) * 0.5, d = 1.7 + rs(h + 1) * 1.1, z = (1.1 + rs(h + 2) * 1.5) * rk, x = s.x + Math.cos(a) * d, w = s.z + Math.sin(a) * d; _o.position.set(x, gy(x, w) + 0.1, w); _o.rotation.set(rs(h + 3) * 6, rs(h + 4) * 6, rs(h + 5) * 6); _o.scale.set(z, z * 0.75, z); _o.updateMatrix(); im.setMatrixAt(q++, _o.matrix.clone().multiply(base)) } });
  layDrums(); for (const s of STACKS) CONTACT.push([s.x, s.z, 2.6]);
}
function layDrums() { let q = 0; for (const s of STACKS) { const on = s.st !== 'off'; _qb.setFromUnitVectors(YUP, s.ax); _qr.setFromAxisAngle(YUP, s.r); _o.quaternion.copy(_qb).multiply(_qr); _o.position.set(s.x, gy(s.x, s.z) + s.y, s.z - ROLL.s).addScaledVector(s.ax, -SUNK); _o.scale.setScalar(on ? 1 : 0); _o.updateMatrix(); DR.im.forEach((im, j) => im.setMatrixAt(q, _o.matrix.clone().multiply(DR.base[j]))); q++ } for (const im of DR.im) im.instanceMatrix.needsUpdate = true }
/* the ground slides under the tank: bombs, searchlights and lights keep their spots on it. A live bomb under the bow goes off against the hull */
export const RAM = { bomb: () => { } };
ROLL.hooks.push((dz, jump) => { for (const s of STACKS) { s.z += dz; if (!jump && s.st === 'on' && s.z > -19.5 && s.z < 4 && Math.abs(s.x) < 14.6) { hurtDrum(s, 99); RAM.bomb(s) } } for (const b of BEAMS) b.o.position.z += dz; if (jump) resetDrums() });
/* a cut that lands the tank on top of a bomb: that one is long gone */
export function clearUnder() { for (const s of STACKS) if (s.z > -19.5 && s.z < 4 && Math.abs(s.x) < 14.6) s.st = 'off'; if (DR.im.length) layDrums() }
export function resetDrums() { for (const s of STACKS) { s.st = 'on'; s.hp = HP; s.y = 0; s.hot = 0 } if (DR.im.length) layDrums() }
export function hitDrum(o, d) { let best = null; for (const s of STACKS) { if (s.st !== 'on') continue; for (let i = 0; i < 5; i++) { const r2 = i > 3 ? 4.8 : 4; _a.set(s.x, gy(s.x, s.z), s.z).addScaledVector(s.ax, 0.8 + i * 1.75).sub(o); const t = _a.dot(d); if (t < 0) continue; const m = _a.lengthSq() - t * t; if (m < r2) { const h = t - Math.sqrt(r2 - m) * 0.7; if (!best || h < best.t) best = { t: h, s } } } } return best }
export function hurtDrum(s, n = 1) { if (s.st !== 'on') return false; s.hp -= n; s.hot = 1; if (s.hp > 0) return false;
  s.st = 'off'; s.t = 22; const y = gy(s.x, s.z); bigBlast(s.x, y + 3, s.z, 3.1); FX.scorch.add(s.x, s.z, 13); shake(0.65); snd3('strikeslam', s.x, y, s.z, { vol: 0.8, rate: 0.85, ref: 90 }); rubbleBurst(s.x, y + 1, s.z, 12, { r0: 2, size: [0.5, 1.7], up: [12, 32], sp: [6, 20] }); layDrums(); W.shadowDirty = true;
  blastRadius(V3(s.x, y + 3, s.z), 25, 30); for (const o of STACKS) if (o !== s && o.st === 'on' && Math.hypot(o.x - s.x, o.z - s.z) < 25) later(0.32, () => hurtDrum(o, 9)); return true }
function stepDrums(dt) { let lay = false; for (const s of STACKS) { const y0 = gy(s.x, s.z);
    if (s.st === 'off') { s.t -= dt; if (s.t <= 0 && s.z < -24) { s.st = 'fall'; s.y = 170; s.v = 60; s.hp = HP; lay = true; snd3('strikewhistle', s.x, 60, s.z, { vol: 0.5, rate: 0.9, ref: 60 }) } }
    else if (s.st === 'fall') { s.v += 45 * dt; s.y = Math.max(0, s.y - s.v * dt); lay = true; if (s.y <= 0) { s.st = 'on'; W.shadowDirty = true; shake(0.16); snd3('trooperland', s.x, 2, s.z, { vol: 0.9, rate: 0.5, ref: 60 }); snd3('hullclang', s.x, 2, s.z, { vol: 0.5, rate: 0.55, ref: 60 }); rubbleBurst(s.x, y0 + 0.5, s.z, 7, { r0: 1.6, size: [0.4, 1.1], up: [7, 17], sp: [4, 11], life: [2.5, 4] }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; FX.puff.add({ x: s.x + Math.cos(a) * 2, y: y0 + 0.5, z: s.z + Math.sin(a) * 2, vx: Math.cos(a) * 9, vy: rnd(1, 6), vz: Math.sin(a) * 9, life: 1.5, s0: 2, s1: 7, c: ICE ? [0.84, 0.91, 1.02] : [0.55, 0.45, 0.38], a0: 0.6, a1: 0, drag: 2.4 }) } } }
    else { if (s.hot > 0) { s.hot -= dt * 1.5; if (every(0.8)) FX.glow.add({ x: s.x + s.ax.x * 4, y: y0 + 4, z: s.z + 1.6, life: 0.1, s0: 9 * s.hot, s1: 6, c: [1, 0.4, 0.1], a0: 0.8 * s.hot, a1: 0 }) }
      /* the fuze is still live: a red blink on the tail marks it as a target */
      s.bl = (s.bl ?? s.i * 0.37) + dt; if (s.bl % 1.3 < 0.28) { _a.set(s.x, y0, s.z).addScaledVector(s.ax, LEN - SUNK + 0.3); FX.glow.add({ x: _a.x, y: _a.y, z: _a.z, life: 0.02, s0: 2.6, s1: 2.6, c: [1, 0.12, 0.05], a0: 0.9, a1: 0.9 }) } } } if (lay) layDrums() }

/* ---------- the coast's shore guns: they soften up fliers; landers try to burn them ---------- */
const GUNS = []; export const BEAT = { pool: null, n: 0 };
export async function buildShore() {
  const L = async f => (await GL.loadAsync('assets/models/' + f + '.glb')).scene, [bk, gun, silo, sam] = await Promise.all(['prop_sbunker', 'cannon', 'prop_silo', 'prop_sam'].map(L));
  const place = (src, h, x, z, r) => { const g = groundY(x, z), o = fitModel(src.clone(true), { top: g + h, bottom: g - 0.5 }); o.position.set(x, 0, z); o.rotation.y = r; shadowy(o); RG.add(o); CONTACT.push([x, z, h * 0.95]); return o };
  const gb = new THREE.Box3().setFromObject(gun), gs = 12 / (gb.max.z - gb.min.z);
  for (const [x, z, h, r] of [[-52, -36, 6, 0.5], [50, -38, 6, -0.4], [-92, -34, 6.5, 0.8], [90, -36, 6.5, -0.8]]) { place(bk, h, x, z, r); const g = groundY(x, z), s = new THREE.Group(), m = gun.clone(true); m.scale.setScalar(gs); s.add(m); s.position.set(x, g + h - 0.5, z); shadowy(s); RG.add(s);
    DOMES.push({ o: s, s, heat: { value: 0 }, x, z, r: 4.5, y: g, top: g + h + 6, mid: g + h, hp: 1, st: 'graze', by: null, t: 0, deb: 'scrap', hz: 34, k: 2.2 }); GUNS.push({ d: DOMES[DOMES.length - 1], head: m.getObjectByName('Head'), cd: rnd(1, 3), tgt: null }) }
  place(sam, 6.5, -24, -30, -2.6); place(sam, 6.5, 74, -30, 2.7); place(silo, 11, -76, -26, 0.4); place(silo, 11, 106, -28, 2);
}
/* a gun you saved keeps a lamp lit until you leave the area; a lost one stays dark */
function gunLamp(d, dt) { d.flare = Math.max(0, (d.flare || 0) - dt / 1.1); if (!d.lit && !d.flare) return; const k = d.flare, s = (5 + 7 * k) * HALO, a = Math.min(1, (d.lit ? 0.9 : 0) + k); /* on the roof edge, in front of the gun */ FX.lamp.add({ x: d.x, y: d.mid + 0.9, z: d.z + 4.5, r: 0, life: 0.02, s0: s, s1: s, c: [1, 0.93, 0.78], a0: a, a1: a }) }
/* the stage is won: every gun still standing flashes its lamp in turn, left to right, and fires one over the water */
export function salute(ok) { GUNS.filter(g => g.d.st !== 'gone').sort((a, b) => a.d.x - b.d.x).forEach((g, i) => later(0.7 + i * 0.45, () => { const d = g.d; if (!ok() || d.st === 'gone') return; d.lit = true; d.flare = 1; const y = d.top - 2, X = d.x * 0.5, Y = 66 + 9 * (i % 2), Z = -230, L = Math.hypot(X - d.x, Y - y, Z - d.z); bolt(d.x, y, d.z - 4, X, Y, Z, [0.35, 0.95, 1], 3, 420);
  /* and it goes off high over the water: a flash and dark smoke, which show against a sunset where white light does not */ later(L / 420, () => { if (!ok()) return; flakBurst(X, Y, Z, 2.6, 12); snd3('blast2', X, Y, Z, { vol: 0.4, rate: 0.45, ref: 120 }) });
  FX.glow.add({ x: d.x, y, z: d.z - 4, life: 0.14, s0: 8, s1: 3, c: [0.4, 0.95, 1], a0: 1, a1: 0 }); snd3('blast2', d.x, y, d.z, { vol: 0.55, rate: 0.6, ref: 60 }) })) }
function stepGuns(dt) { for (const g of GUNS) { if (g.d.st === 'gone') continue; gunLamp(g.d, dt); g.cd -= dt; const p = _c.copy(g.d.s.position); p.z += ROLL.s;
    if (!g.tgt || !g.tgt.alive || g.tgt.dying || g.tgt.gone || g.tgt.state === 'pass') { g.tgt = null; let bd = 170; for (const e of E.list) { if (!e.alive || e.dying || e.kind === 'raider' || e.kind === 'striker' || e.state === 'pass' || e.pos.z > -24) continue; const d = e.pos.distanceTo(p); if (d < bd) { bd = d; g.tgt = e } } if (!g.tgt) continue }
    _a.copy(g.tgt.pos).sub(p); const yaw = Math.atan2(-_a.x, -_a.z), dy = Math.atan2(Math.sin(yaw - g.d.s.rotation.y), Math.cos(yaw - g.d.s.rotation.y)); g.d.s.rotation.y += dy * (1 - Math.exp(-5 * dt)); if (g.head) g.head.rotation.x = damp(g.head.rotation.x, clamp(-Math.atan2(_a.y - 3, Math.hypot(_a.x, _a.z)), -0.6, 0.7), 5, dt);
    if (g.cd <= 0 && Math.abs(dy) < 0.2 && E.fireOK) { g.cd = rnd(1.3, 2.1); g.d.s.updateMatrixWorld(true); const m = g.head ? _b.set(2.07, -51, 5.2).applyMatrix4(g.head.matrixWorld) : _b.copy(p), t = g.tgt.pos; bolt(m.x, m.y, m.z, t.x, t.y, t.z, [0.35, 0.95, 1], 1.5, 520); FX.glow.add({ x: m.x, y: m.y, z: m.z, life: 0.1, s0: 5, s1: 2, c: [0.4, 0.95, 1], a0: 1, a1: 0 }); snd3('blast2', m.x, m.y, m.z, { vol: 0.35, rate: 0.7, ref: 40 });
      const e = g.tgt; later(p.distanceTo(t) / 520, () => { if (!e.alive || e.dying || e.gone) return; impact(e.pos.x, e.pos.y, e.pos.z, 0.6); if (e.hp > 1.6) damage(e, 1.5, 'ally') /* they soften targets; the kill is always yours */ }) } } }
/* standing radars help the specials charge: 4 up = 20% faster, all lost = 20% slower */
export const boost = () => ICE ? 0.8 + 0.1 * DOMES.filter(d => d.st !== 'gone').length : 1;

/* 0.15.4: a quarter of the triangles for the 105 small rocks round the bombs (tools/rock_far.mjs) */
let FAR = null;
export async function buildSet() { try { const r = await fetch('assets/models/rock_far.bin'); if (r.ok) FAR = new Uint16Array(await r.arrayBuffer()) } catch (e) {} const [rock, drum] = (await Promise.all(['rock_lo', 'uxo'].map(f => GL.loadAsync('assets/models/' + f + '.glb')))).map(g => g.scene); registerRock(rock, ICE ? [0.8, 1.02, 1.3] : CITY ? [0.62, 0.6, 0.6] : UFO ? [1.1, 0.74, 0.58] : [0.9, 0.82, 0.74]); buildRocks(rock); buildDrums(drum, rock); buildLights(); if (UFO) BEAT.pool = groundPool([1, 0.07, 0.04], 1.6, 150, 130) }
export function stepSet(dt) { if (BEAT.n && !--BEAT.n) BEAT.pool.o.visible = false; /* nobody lit it this frame: a restart must not leave it glowing */ stepLights(dt); stepDrums(dt); stepGuns(dt) }
