// Arctic Radar Station: snow on everything that faces up, geodesic radar domes the landers try to burn down, the aurora and the falling snow.
import { THREE, R, S, RG, ROLL, EYE, tex, rnd, clamp, shake, LITE, every } from './core.js';
import { GL, groundY, fitModel, shadowy, BEACON, CONTACT, DISH, W } from './world.js';
import { FX, explosion, bigBlast, heavy } from './fx.js';
import { register, burst } from './debris.js';
import { snd3 } from './audio.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* ---------- snow settles on upward faces of any lit material; chains with a patch the material already has ---------- */
export function snowCap(m, amt = 0.5) {
  if (!m || m.userData.snow || !m.isMeshStandardMaterial) return m; m.userData.snow = 1; const prev = m.onBeforeCompile, pk = prev.toString();
  m.onBeforeCompile = (sh, r) => { prev(sh, r);
    sh.vertexShader = 'varying vec3 vSn; varying vec3 vSp;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  { vec3 q = objectNormal;\n#ifdef USE_INSTANCING\n q = mat3(instanceMatrix) * q;\n#endif\n vSn = mat3(modelMatrix) * q; }').replace('#include <project_vertex>', '#include <project_vertex>\n  { vec4 q = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vSp = (modelMatrix * q).xyz; }');
    sh.fragmentShader = 'varying vec3 vSn; varying vec3 vSp; float snK = 0.;\nfloat snh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}\nfloat snn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(snh(i),snh(i+vec2(1,0)),f.x),mix(snh(i+vec2(0,1)),snh(i+vec2(1,1)),f.x),f.y);}\n'
      + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float n = snn(vSp.xz * .7 + vSp.y * .4) * .6 + snn(vSp.xz * 2.9 + vSp.y * 1.3) * .4; snK = smoothstep(${(0.72 - amt * 0.5).toFixed(3)}, ${(0.95 - amt * 0.5).toFixed(3)}, normalize(vSn).y + (n - .5) * .55); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .68, .8), snK * .94); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .82, snK);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= 1. - snK;') };
  m.customProgramCacheKey = () => 'snow' + amt + pk; m.needsUpdate = true; return m;
}
export const snowOn = (o, amt) => o.traverse(m => { if (m.isMesh) [].concat(m.material).forEach(q => snowCap(q, amt)) });

/* ---------- the radar domes ---------- */
export const DOMES = []; ROLL.hooks.push(dz => { for (const d of DOMES) d.z += dz });
const SPOTS = [[-66, -92, 13], [-33, -112, 10], [35, -108, 11], [68, -88, 13]];
let frameGeo = null;
/* struts of the dome's own frame: what is left standing when the skin burns off */
function struts() {
  const g = new THREE.IcosahedronGeometry(0.985, 2), P = g.attributes.position, seen = new Set(), pos = [], a = V3(), b = V3(), m = new THREE.Matrix4(), box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), v = V3(), nor = [], n = V3();
  for (let i = 0; i < P.count; i += 3) for (let k = 0; k < 3; k++) { a.fromBufferAttribute(P, i + k); b.fromBufferAttribute(P, i + (k + 1) % 3); const key = [a, b].map(q => q.toArray().map(x => Math.round(x * 50)).join()).sort().join('|'); if (seen.has(key)) continue; seen.add(key); if ((a.y + b.y) / 2 < -0.6) continue;
    const mid = a.clone().add(b).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), b.clone().sub(a).normalize()); m.compose(mid, q, V3(0.022, 0.022, a.distanceTo(b)));
    for (let j = 0; j < box.attributes.position.count; j++) { v.fromBufferAttribute(box.attributes.position, j).applyMatrix4(m); pos.push(v.x, v.y, v.z); n.fromBufferAttribute(box.attributes.normal, j).applyQuaternion(q); nor.push(n.x, n.y, n.z) } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o;
}
function buildDomes() {
  const g = new THREE.IcosahedronGeometry(1, 3), n = g.attributes.position.count, bc = new Float32Array(n * 3), col = new Float32Array(n * 3); g.computeVertexNormals();
  for (let i = 0; i < n; i += 3) { const t = 0.86 + Math.random() * 0.14; for (let k = 0; k < 3; k++) { bc[(i + k) * 3 + k] = 1; col.fill(t, (i + k) * 3, (i + k) * 3 + 3) } }
  g.setAttribute('bc', new THREE.BufferAttribute(bc, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); frameGeo = struts();
  const conc = new THREE.MeshStandardMaterial({ map: tex('assets/tex/conc_c.webp'), normalMap: tex('assets/tex/conc_n.webp', { srgb: false }), color: 0x9aa2ac }); for (const k of ['map', 'normalMap']) conc[k].repeat.set(10, 1); snowCap(conc, 0.5);
  const steel = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.6, metalness: 0.7 }), drum = new THREE.CylinderGeometry(0.86, 0.92, 1, 40);
  /* a low ring of drifted snow round each foundation */
  const bankGeo = new THREE.SphereGeometry(1, 40, 10, 0, 6.2832, 0, Math.PI / 2), bankMat = snowCap(new THREE.MeshStandardMaterial({ color: 0x9aa9c0, roughness: 0.95 }), 1.6); { const P = bankGeo.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 + 0.09 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7); P.setXYZ(i, P.getX(i) * k, P.getY(i) * (0.8 + 0.3 * Math.sin(a * 2 + 1)), P.getZ(i) * k) } bankGeo.computeVertexNormals() }
  SPOTS.forEach(([x, z, r], i) => {
    const heat = { value: 0 }, skin = new THREE.MeshStandardMaterial({ envMapIntensity: 0.6, color: 0x8f9aa8, roughness: 0.55, metalness: 0, vertexColors: true, flatShading: true });
    /* fabric panels between dark seams, lit from inside; uHeat burns a hole's glow through them */
    skin.onBeforeCompile = sh => { sh.uniforms.uHeat = heat; sh.vertexShader = 'attribute vec3 bc; varying vec3 vBc; varying vec3 vDp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBc = bc; vDp = position;');
      sh.fragmentShader = 'varying vec3 vBc; varying vec3 vDp; uniform float uHeat; float seam;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float d = min(vBc.x, min(vBc.y, vBc.z)), w = fwidth(d); seam = 1. - smoothstep(.02, .02 + w * 1.6, d); diffuseColor.rgb *= 1. - seam * .62; diffuseColor.rgb *= mix(1., .16, smoothstep(.35, 1., uHeat) * smoothstep(-.4, .7, vDp.y)); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float in1 = smoothstep(.75, -.75, vDp.y); totalEmissiveRadiance += vec3(1., .62, .28) * (.05 + .3 * in1) * (1. - seam * .8) * (1. - uHeat); totalEmissiveRadiance += vec3(2.4, .55, .1) * uHeat * smoothstep(.1, .95, vDp.y + uHeat * .5) * (.4 + .6 * seam); }`) };
    const o = new THREE.Group(), s = new THREE.Mesh(g, skin), fr = new THREE.Mesh(frameGeo, steel), base = new THREE.Mesh(drum, conc), y = Math.max(0, groundY(x, z)), h = r * 0.35;
    s.scale.setScalar(r); fr.scale.setScalar(r * 0.95); s.rotation.y = fr.rotation.y = i * 1.3; s.position.y = fr.position.y = h + r * 0.72; base.scale.set(r, h + 1, r); base.position.y = (h + 1) / 2 - 1; s.castShadow = base.castShadow = true; base.receiveShadow = true;
    const bank = new THREE.Mesh(bankGeo, bankMat); bank.scale.set(r * 1.5, r * 0.22, r * 1.5); bank.rotation.y = i * 2.1; bank.position.y = -0.1; bank.receiveShadow = true; o.add(s, fr, base, bank); o.position.set(x, y, z); RG.add(o); BEACON.push([x, y + h + r * 1.74, z]);
    if (!i) { const rg = new THREE.Group(), q = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: conc.map, normalMap: conc.normalMap, color: 0x7d8792, roughness: 0.7 })); rg.add(q); register('radome', rg, 64, 2) }
    CONTACT.push([x, z, r * 1.15]); DOMES.push({ deb: 'radome', k: r, hz: r + 20, o, s, heat, x, z, r, y, top: y + h + r * 1.72, mid: y + h + r * 0.8, hp: 1, st: 'graze', by: null, t: i });
  });
}
export function resetDomes() { for (const d of DOMES) { d.hp = 1; d.st = 'graze'; d.by = null; d.s.visible = true; d.heat.value = 0; d.smk = 0; d.lit = false; d.flare = 0; if (d.onReset) d.onReset() } }
/* a lander burns this dome: called every frame its beam is on */
export function burnDome(d, from, dt, t) {
  d.hp -= dt / 7; const p = V3(d.x + Math.sin(t * 1.3) * d.r * 0.3, d.top - d.r * 0.25, d.z + d.r * 0.5);
  heavy({ A: from, B: p, w0: 1.6, w1: 2.6, col: [1, 0.22, 0.06], k: 0.75 + 0.15 * Math.sin(t * 34), s: 1.1 }); FX.glow.add({ x: p.x, y: p.y, z: p.z, life: 0.02, s0: 8, s1: 8, c: [1, 0.45, 0.15], a0: 0.9, a1: 0.9 });
  if (every(0.4)) FX.lines.add({ p: [p.x, p.y, p.z], v: [rnd(-9, 9), rnd(4, 14), rnd(2, 12)], len: 0.25, grav: 16, life: rnd(0.4, 0.8), w: 0.12, c: [1, 0.6, 0.25] });
  if (d.hp <= 0 && d.onLose) { d.st = 'gone'; d.smk = 40; d.onLose(); return true }
  if (d.hp <= 0) { d.st = 'gone'; d.s.visible = false; d.smk = 26; const c = V3(d.x, d.mid, d.z); burst(d.deb, new THREE.Matrix4().compose(c, d.s.quaternion, V3(d.k, d.k, d.k)), { speed: 22, up: 13, life: 6, fire: 0.6 }); bigBlast(c.x, c.y, c.z, 2.6); shake(0.35); return true }
  return false;
}
export function stepDomes(dt, onCow) {
  for (const d of DOMES) { d.t += dt; if (d.onStep) d.onStep(dt);
    if (d.st === 'gone') { if (d.smk > 0) { d.smk -= dt; if (every(0.35)) FX.smoke.add({ x: d.x + rnd(-3, 3), y: d.y + d.r * 0.5, z: d.z + rnd(-3, 3), vx: rnd(1, 3), vy: rnd(4, 7), vz: 0, life: rnd(2.5, 4), s0: 4, s1: 13, c: [1.3, 0.95, 0.9], a0: 0.5, a1: 0, drag: 0.4 }); if (every(0.3)) FX.fire.add({ x: d.x + rnd(-4, 4), y: d.y + d.r * 0.4, z: d.z + rnd(-3, 3), vx: 0, vy: 3, vz: 0, life: 0.5, s0: 4, s1: 2, c: [1, 0.55, 0.22], a0: 0.9, a1: 0 }) } continue }
    if (d.st === 'up') { const s = d.by; if (!s || !s.alive || s.dying || s.gone) { d.st = 'graze'; d.by = null; d.hp = Math.max(d.hp, 0.55); onCow && onCow(d, true) } }
    const want = d.st === 'up' ? clamp(1 - d.hp, 0, 1) : (1 - d.hp) * 0.35; d.heat.value += (want - d.heat.value) * Math.min(1, dt * 4) }
}

/* ---------- the station around them ---------- */
export async function buildArctic() {
  buildDomes(); const L = async f => (await GL.loadAsync('assets/models/prop_' + f + '.glb')).scene, [silo, bk, sam, dish, pole, wt] = await Promise.all(['silo', 'sbunker', 'sam', 'dish', 'telegraph_pole', 'water_tower'].map(L));
  for (const [o, a] of [[silo, 0.55], [bk, 0.6], [sam, 0.45], [dish, 0.4], [pole, 0.3], [wt, 0.5]]) { o.traverse(m => { if (m.isMesh && m.material.color) m.material.color.multiply(new THREE.Color(0.72, 0.8, 0.95)) }); snowOn(o, a) }
  const put = (src, h, x, z, r, cast = true) => { const g = Math.max(0, groundY(x, z)), o = fitModel(src.clone(true), { top: g + h, bottom: g - 0.15 }); o.position.set(x, 0, z); o.rotation.y = r; shadowy(o, cast); RG.add(o); CONTACT.push([x, z, h * (src === silo ? 0.42 : src === bk || src === sam ? 0.85 : src === pole ? 0.12 : 0.2)]); if (src === dish) DISH.push(o); return o };
  put(dish, 30, 3, -128, 0.15); BEACON.push([3, 31, -128]); put(dish, 22, 98, -118, -0.5); BEACON.push([98, 23, -118]); put(dish, 22, -104, -116, 0.6);
  for (const [x, z, h, r] of [[-94, -84, 15, 0], [-104, -76, 13, 1.7], [100, -78, 15, 3]]) { put(silo, h, x, z, r); BEACON.push([x, h + 1, z]) }
  put(bk, 7.5, -46, -78, 0.6); put(bk, 7, 47, -76, -0.5); put(bk, 6.5, 14, -90, -0.1); put(sam, 7.5, -22, -66, -2.7); put(sam, 7.5, 27, -62, 2.6); put(wt, 20, 116, -96, 0.3);
  for (let i = 0; i < 9; i++) put(pole, 11, -150 + i * 38, -146 - (i % 2) * 2, 0.02, false);
}

/* ---------- aurora: tall curtains far behind the station, drawn as light ---------- */
const AT = { value: 0 };
export function buildAurora() {
  const mk = (r, a0, a1, y0, h, seed, gain) => { const n = 160, p = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const k = i / n, a = a0 + (a1 - a0) * k, q = r * (1 + 0.1 * Math.sin(k * 9 + seed) + 0.04 * Math.sin(k * 23 + seed * 2)), x = Math.sin(a) * q, z = -Math.cos(a) * q, yb = y0 * (1 + 0.22 * Math.sin(k * 5 + seed)); p.push(x, yb, z, x * 0.96, yb + h, z * 0.96); u.push(k, 0, k, 1); if (i < n) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ uniforms: { t: AT, sd: { value: seed }, gn: { value: gain } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float t, sd, gn; float h(float p){return fract(sin(p*127.1+sd)*43758.5);} float n(float p){float i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){ float x = v.x + .012 * sin(v.x * 40. + t * .3); float fold = n(x * 9. + t * .07) * .65 + n(x * 23. - t * .11) * .35; float ray = .55 + .45 * n(x * 190. + t * .5) * n(x * 70. - t * .23) * 1.7;
  float hgt = .35 + .65 * n(x * 13. + t * .09); float up = v.y / hgt; float body = smoothstep(0., .07, v.y) * exp(-up * 2.7); float a = pow(smoothstep(.28, .85, fold), 1.4) * ray * body * smoothstep(0., .12, v.x) * smoothstep(1., .88, v.x);
  vec3 c = mix(vec3(.1, 1., .48), vec3(.1, .62, .8), smoothstep(.1, .55, up)); c = mix(c, vec3(.62, .16, .85), smoothstep(.5, 1.3, up)); gl_FragColor = vec4(c * a * gn, 1.); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -0.5; o.position.y = EYE; S.add(o) };
  mk(3300, -1.35, 1.2, 620, 1500, 1.7, 1.15); mk(3000, -0.9, 1.45, 1050, 1500, 5.2, 0.75); mk(3500, -1.5, 0.5, 380, 900, 9.1, 0.6);
}

/* ---------- falling snow: one draw, wrapped in a box in front of the slit ---------- */
export function buildSnow() {
  const n = LITE ? 900 : 2600, p = new Float32Array(n * 3), k = new Float32Array(n), B = V3(110, 46, 74); for (let i = 0; i < n; i++) { p.set([Math.random() * B.x, Math.random() * B.y, Math.random() * B.z], i * 3); k[i] = Math.random() }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const wind = { value: V3() }, px = { value: 1 }, m = new THREE.ShaderMaterial({ uniforms: { w: wind, px, B: { value: B } }, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'attribute float k; uniform vec3 w, B; uniform float px; varying float a; void main(){ vec3 q = position + w * (.7 + .6 * k); q.x += sin(w.y * .5 + k * 40.) * .8; q = mod(q, B); q += vec3(-B.x * .5, -4., -B.z - 6.5); vec4 e = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * e; float d = -e.z; gl_PointSize = clamp(px * (.05 + .07 * k) / max(d, 1.), 1.2, px * .011); a = (.35 + .5 * k) * smoothstep(4., 11., d) * smoothstep(80., 45., d); }',
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(.82, .89, 1., a * smoothstep(.5, .12, d)); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; S.add(o); let t = 0; const sz = new THREE.Vector2();
  /* gusts: the wind swells and the air thickens a little, then clears */
  W.stepSnow = dt => { t += dt; AT.value = t; const gust = Math.max(0, Math.sin(t * 0.19) * Math.sin(t * 0.083 + 1)); wind.value.x += dt * (5 + 17 * gust); wind.value.y -= dt * (3.2 + 1.5 * gust); wind.value.z += dt * 2.2; S.fog.density = 0.0021 + 0.0016 * gust; px.value = innerHeight * 1.07 * R.getPixelRatio() };
  W.stepSnow(0);
}
