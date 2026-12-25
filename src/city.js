// City Under Siege: a wide avenue in a burning downtown, in the rain. Streets, the skyline, four towers
// the landers try to burn down, wrecked cars, fires and smoke. The wet street mirrors the city: the eye never moves (the world rolls
// past the tank), so a picture taken from its mirror point under the road is an exact reflection, retaken a side at a time on the move.
import { THREE, R, S, RG, ROLL, EYE, tex, rnd, clamp, shake, LITE, TOUCH, every } from './core.js';
import { GL, groundY, fitModel, shadowy, concrete, BEACON, CONTACT, W, crushable } from './world.js';
import { FX, explosion, bigBlast } from './fx.js';
import { DOMES } from './arctic.js';
import { rubbleBurst } from './debris.js';
import { snd3 } from './audio.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _o = new THREE.Object3D();
const rs = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const RT = { value: 0 };
export const AVE = 17; /* half width of the avenue */
const CROSS = [[-76, -58], [-152, -132]];

// ---------- the street: asphalt, pavement, kerbs, paint and puddles, all drawn from the world position ----------
const CUBE = new THREE.WebGLCubeRenderTarget(LITE ? 128 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const US = { value: 0 }; /* how far the tank has rolled: the street is drawn from the world position */
let streetM = null;
export function streetMat() {
  if (streetM) return streetM;
  const t = (n, k) => tex('assets/tex/' + n + '_' + k + '.webp', { srgb: k === 'c', aniso: 16 }), U = { uRc: { value: t('road', 'c') }, uRn: { value: t('road', 'n') }, uPc: { value: t('pave', 'c') }, uPn: { value: t('pave', 'n') }, uCube: { value: CUBE.texture }, uRain: RT, uS: US };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, envMapIntensity: 0.25 }); streetM = m;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = `varying vec3 vWp; uniform sampler2D uRc, uRn, uPc, uPn; uniform samplerCube uCube; uniform float uRain, uS; float gWet, gRoad; vec2 gN;
float sh1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sh1(i), sh1(i+vec2(1,0)), f.x), mix(sh1(i+vec2(0,1)), sh1(i+vec2(1,1)), f.x), f.y); }
/* one ring spreading from a random spot in each cell: raindrops on standing water */
float drop(vec2 p, float t){ vec2 i = floor(p), f = fract(p) - .5; float h = sh1(i), k = fract(t + h * 7.); vec2 c = vec2(sh1(i + 3.), sh1(i + 9.)) * .5 - .25; float d = length(f - c); return sin((d - k * .42) * 42.) * smoothstep(.07, .0, abs(d - k * .42)) * (1. - k); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 p = vWp.xz - vec2(0., uS); float dist = length(vViewPosition), aa = max(fwidth(p.x), .02), az = max(fwidth(p.y), .02);
    float e = abs(p.x) - ${AVE}.; float c1 = max(p.y - (${CROSS[0][1]}.), ${CROSS[0][0]}. - p.y), c2 = max(p.y - (${CROSS[1][1]}.), ${CROSS[1][0]}. - p.y); float cr = min(c1, c2), d = min(e, cr); /* < 0 on the road */
    gRoad = 1. - smoothstep(-aa, aa, d); float big = sn(p * .045) * .6 + sn(p * .19) * .4, fine = sn(p * 1.7);
    vec3 a = texture2D(uRc, p * .11).rgb * .62 + texture2D(uRc, p * .023 + .4).rgb * .38, b = texture2D(uPc, p * .17).rgb; a *= .4; b = mix(b, vec3(dot(b, vec3(.33))), .75) * vec3(.3, .32, .36);
    vec3 col = mix(b, a, gRoad); float kerb = smoothstep(.55 + az, .5, abs(d - .3)); col = mix(col, vec3(.15), kerb * .8);
    float onA = step(e, -.3) * step(.5, cr), onC = step(cr, -.3) * step(.5, e), wear = smoothstep(.25, .6, fine * .5 + big * .5);
    float y1 = smoothstep(.12 + aa, .12, abs(abs(p.x) - .34)) * onA, ln = smoothstep(.13 + aa, .13, abs(abs(p.x) - 8.6)) * onA * step(fract(p.y / 9.), .45), ed = smoothstep(.11 + aa, .11, abs(abs(p.x) - 16.)) * onA;
    float zm = (${CROSS[0][0]}. + ${CROSS[0][1]}.) * .5, ln2 = smoothstep(.13 + az, .13, abs(p.y - zm)) * onC * step(fract(p.x / 9.), .45);
    float cw = max(step(abs(p.y - (${CROSS[0][1]}. + 3.6)), 1.9), step(abs(p.y - (${CROSS[0][0]}. - 3.6)), 1.9)) * step(e, -.6) * step(fract(p.x / 2.1), .5);
    col = mix(col, vec3(.36, .24, .04), y1 * (.35 + .5 * wear)); col = mix(col, vec3(.36), max(max(ln, ed), max(ln2, cw)) * (.3 + .5 * wear));
    /* cracks and burnt patches where the fighting has been */
    float burn = smoothstep(.62, .85, sn(p * .06 + 7.)); col *= 1. - .6 * burn;
    gWet = clamp(smoothstep(.42, .66, big + (fine - .5) * .1) * mix(.65, 1., gRoad) - kerb, 0., 1.); col *= mix(.72, .42, gWet); diffuseColor.rgb = col;
    vec2 n1 = mix(texture2D(uPn, p * .17).xy, texture2D(uRn, p * .11).xy, gRoad) * 2. - 1.; float near = smoothstep(120., 15., dist); gN = n1 * mix(.1, .012, gWet) * near;
    float r = (drop(p * .7, uRain * 1.3) + drop(p * .93 + 4.7, uRain * 1.1 + .5)) * gWet * smoothstep(75., 12., dist); gN += r * .035; }`)
      .replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', 'vec3 totalSpecular = min(reflectedLight.directSpecular * .12, vec3(.25)); totalDiffuse *= mix(vec3(.62, .7, .86), vec3(.3, .34, .42), gWet);')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.5, .2, .085), smoothstep(420., 1500., length(vViewPosition)));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(.62, .24, gWet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal + mat3(viewMatrix) * vec3(gN.x, 0., gN.y) * 3.);')
      .replace('#include <opaque_fragment>', `{ vec3 c = vec3(0., ${(-EYE).toFixed(2)}, 0.), q = normalize(vWp - c); float cosT = clamp(q.y, 0., 1.), F = .1 + .9 * pow(1. - cosT, 3.); vec3 acc = vec3(0.); float w = 0.;
    /* rough ground smears a reflection up and down, water keeps it sharp */
    float sp = mix(.16, .02, gWet), lod = mix(4.2, .6, gWet);
    for (int i = 0; i < 6; i++) { float k = (float(i) + .5 * sh1(vWp.xz * 31. + float(i))) / 6. * 2. - 1.; vec3 dd = q; dd.y = max(.002, dd.y + k * sp * (.4 + dd.y)); dd.xz += gN * 1.6; dd.y += abs(gN.x) * 1.2; float g = 1. - abs(k) * .6; acc += textureCubeLodEXT_(uCube, dd, lod) * g; w += g; }
    outgoingLight += acc / w * F * mix(.42, 1.35, gWet); }
#include <opaque_fragment>`).replace('void main() {', 'vec3 textureCubeLodEXT_(samplerCube s, vec3 d, float l){ return min(textureLod(s, d, l).rgb, vec3(3.)); }\nvoid main() {') };
  return m;
}
/* take the mirror picture: the sky and everything marked still, seen from under the road. side: one face only, while rolling */
let CC = null, turnI = 0, turnT = 0, RETAKE = [];
export function mirror(side = -1) {
  const hid = []; for (const o of [...S.children, ...RG.children]) if (o.visible && !o.isLight && o !== W.sky && !o.userData.still) { o.visible = false; hid.push(o) }
  const c = CC || (CC = new THREE.CubeCamera(0.5, 6000, CUBE)), tm = R.toneMapping, au = R.shadowMap.autoUpdate; c.position.set(0, -EYE, 0); R.toneMapping = THREE.NoToneMapping; R.shadowMap.autoUpdate = false; if (side < 0 || !c.children.length || c.coordinateSystem === null) c.update(R, S); else { c.updateMatrixWorld(); const rt = R.getRenderTarget(); R.setRenderTarget(CUBE, side); R.render(S, c.children[side]); R.setRenderTarget(rt) } R.toneMapping = tm; R.shadowMap.autoUpdate = au; for (const o of hid) o.visible = true;
}
const still = o => { o.userData.still = 1; RG.add(o); return o };

// ---------- buildings ----------
const lit = (m, k) => { m.emissiveMap = m.map; m.emissive = new THREE.Color(1, 0.72, 0.4).multiplyScalar(k) };
/* bakes copies of a model into one mesh per material, so a whole district is a handful of draws */
function district(list) {
  const by = new Map(), v = V3(), n = V3(), nm = new THREE.Matrix3();
  for (const [li, { src, M }] of list.entries()) { src.updateMatrixWorld(true); src.traverse(o => { if (!o.isMesh) return; const m = new THREE.Matrix4().multiplyMatrices(M, o.matrixWorld), g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index; let b = by.get(o.material); if (!b) by.set(o.material, b = { p: [], n: [], u: [], q: [], i: [], c: 0 }); nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(n.x, n.y, n.z); b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); b.q.push(li) }
    if (I) for (let i = 0; i < I.count; i++) b.i.push(I.getX(i) + b.c); else for (let i = 0; i < P.count; i++) b.i.push(i + b.c); b.c += P.count }) }
  const out = []; for (const [mat, b] of by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); { const c = b.n.length / 3, q = new Int8Array(c * 4); for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) q[i * 4 + j] = Math.round(b.n[i * 3 + j] * 127); g.setAttribute('normal', new THREE.BufferAttribute(q, 4, true)) } /* a third of the memory, no visible difference */ g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('bid', new THREE.Float32BufferAttribute(b.q, 1)); g.setIndex(b.i); const o = new THREE.Mesh(g, mat); o.receiveShadow = false; still(o); out.push(o) } return out;
}
const FIRES = [], SMOKE = [], BACK = [], PILES = [];
/* loading warm-up: the blocks behind the tank and the rubble heaps start hidden, so without this they first reached the card in play */
export function warmCity(on) { for (const o of [...BACK, ...PILES]) o.visible = on }
ROLL.hooks.push((dz, jump) => { US.value = ROLL.s; for (const f of FIRES) f[2] += dz; const b = ROLL.s < -4; for (const o of BACK) if (o.visible !== b) { o.visible = b; mirrorSoon = 0.02 } if (jump) mirrorSoon = 0.001; else if (Math.abs(dz) > 0.001) rolled = true });
let rolled = false;
export async function buildCity() {
  const L = async f => (await GL.loadAsync('assets/models/' + f + '.glb')).scene, [tower, b1, b2, shops, flats, sk1, sk2, c1, c2, c3, bar, bk, sam] = await Promise.all(['city_tower', 'city_block1', 'city_block2', 'city_shops', 'city_flats', 'city_sky1', 'city_sky2', 'city_car_sedan', 'city_car_suv', 'city_car_pickup', 'city_barrier', 'prop_sbunker', 'prop_sam'].map(L));
  const mats = new Set(), all = (o, f) => o.traverse(m => { if (m.isMesh && !mats.has(m.material)) { mats.add(m.material); f(m.material) } });
  /* pictures that never reach the card cost nothing: the far towers need only their walls, and phones and tablets skip relief maps on everything out in the street */
  for (const o of [sk1, sk2, ...(TOUCH ? [tower, b1, b2, shops, flats, c1, c2, c3, bar, bk, sam] : [])]) o.traverse(m => { if (m.isMesh) { m.material.normalMap = m.material.roughnessMap = m.material.metalnessMap = m.material.aoMap = null; m.material.metalness = Math.min(m.material.metalness, 0.3); m.material.roughness = Math.max(m.material.roughness, 0.7) } });
  for (const o of [b1, b2]) all(o, m => { m.envMapIntensity = 0.35; m.metalness = Math.min(m.metalness, 0.3); if (/FakeInterior/.test(m.name)) lit(m, 1.5); else if (/Glass/.test(m.name)) { m.opacity = 0.18; m.transparent = true; m.depthWrite = false } else m.color.multiplyScalar(0.62) });
  all(shops, m => { m.envMapIntensity = 0.35; if (!m.emissiveMap) lit(m, 0.05); m.color.multiplyScalar(0.7) }); all(flats, m => { m.envMapIntensity = 0.35; if (/glass/i.test(m.name)) { windows(m, 40) } else m.color.multiplyScalar(0.55) });
  for (const o of [sk1, sk2]) all(o, facade);

  // skyline: every tower of the two packs, set in blocks either side of the avenue, which runs on into the glow
  const T = [...sk1.children, ...sk2.children].filter(o => /^t\d+/.test(o.name) || o.isMesh || o.children.length), far = [];
  const wide = new Map(T.map(o => { const b = new THREE.Box3().setFromObject(o), q = b.getSize(V3()); return [o, Math.max(q.x, q.z) / q.y] }));
  const put = (src, h, x, z, r) => { const w = Math.min(1.5, 40 / (h * wide.get(src))), half = h * w * wide.get(src) / 2; if (Math.abs(x) - half < 27) x = Math.sign(x) * (27 + half); far.push({ src, M: new THREE.Matrix4().compose(V3(x, -0.5, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r, 0)), V3(h * w, h, h * w)) }) };
  let n = 0; for (let ring = 0; ring < 6; ring++) { const z0 = -232 - ring * 74; for (let k = -10; k <= 10; k++) { if (!k) continue; const i = n++, x = k * 47 + (rs(i) - 0.5) * 10, z = z0 - (rs(i * 3.1) - 0.5) * 20 + Math.abs(k) * 10; put(T[(i * 7 + ring * 3) % T.length], (30 + rs(i * 1.7) ** 1.6 * 62) * (1 + ring * 0.2), x, z, ((i * 5) % 4) * Math.PI / 2) } }
  for (const d of [-1, 1]) for (let i = 0; i < 9; i++) put(T[(i * 5 + (d > 0 ? 3 : 11)) % T.length], 38 + rs(i * 7.7 + d) * 46, d * (212 + (i % 3) * 48), -170 + Math.floor(i / 3) * 62, (i % 4) * Math.PI / 2);
  district(far);
  /* and the blocks behind the first crossing: seen only while the tank drives in */
  { far.length = 0; let q = 0; for (let k = 0; k < 6; k++) for (const s of [-1, 1]) for (let j = 0; j < (LITE ? 1 : 2); j++) { const i = q++; put(T[(i * 5 + 2) % T.length], 24 + rs(i * 4.7 + 5) * 34 + j * 14, s * (30 + j * 52), 8 + k * 37 + (rs(i) - 0.5) * 8, ((i * 3) % 4) * Math.PI / 2) } BACK.push(...district(far)); for (const o of BACK) o.visible = false }

  // the blocks round the crossing: brick, shops and flats, no taller than the gap under a mega ship
  const near = [], blk = (src, h, x, z, r) => { const o = fitModel(src.clone(true), { top: h, bottom: -0.2 }); const g = new THREE.Group(); g.add(o); g.position.set(x, 0, z); g.rotation.y = r; g.updateMatrixWorld(true); near.push({ src: g, M: new THREE.Matrix4() }); return g };
  for (const [src, h, x, z, r] of [[shops, 15, -46, -98, 0], [flats, 17, 45, -98, 0], [b2, 21, -30, -168, 0], [b1, 24, 33, -170, 0], [b1, 22, -58, -166, 0], [b2, 20, 58, -168, 0], [shops, 17, 92, -170, 0], [flats, 19, -92, -168, 0],
    [b1, 27, -150, -98, 0.7], [b2, 25, 148, -100, -0.7], [shops, 19, -142, -48, Math.PI / 2], [b1, 27, 146, -52, -Math.PI / 2], [b2, 25, -146, -14, Math.PI / 2], [shops, 19, 142, -14, -Math.PI / 2], [flats, 20, -170, -72, 1.1], [flats, 20, 172, -78, -1.1]]) blk(src, h, x, z, r);
  for (const o of district(near)) { o.receiveShadow = true; o.castShadow = !o.material.transparent }

  // four towers to defend
  const box = new THREE.Box3().setFromObject(tower), sz = box.getSize(V3()), mid = box.getCenter(V3()), rub = new THREE.MeshStandardMaterial({ map: concrete().map, normalMap: concrete().normalMap, color: 0xa39a94, roughness: 1 }), rubG = rubble(), burnt = (m, a, b) => (burnable(m, a, b), m), lobby = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.3, metalness: 0.4, emissive: new THREE.Color(0.32, 0.19, 0.09) });
  [[-80, -96, 52], [-118, -74, 46], [80, -96, 52], [118, -76, 46]].forEach(([x, z, h], i) => {
    const heat = { value: 0 }, k = h / sz.y, o = new THREE.Group(), s = new THREE.Group(), m = tower.clone(true), memo = new Map(); m.position.set(-mid.x, -box.min.y, -mid.z); s.add(m); s.scale.set(k * 1.35, k, k); s.rotation.y = (x < 0 ? 0.35 : -0.35) + Math.PI / 2;
    m.traverse(q => { if (!q.isMesh) return; let c = memo.get(q.material); if (!c) { c = q.material.clone(); c.envMapIntensity = 0.5; if (/Windows|Glass/.test(c.name)) windows(c, i); else if (/Emm|Bill/.test(c.name)) { c.emissiveMap = c.map; c.emissive = new THREE.Color(1, 0.8, 0.6) } else c.color.multiplyScalar(0.62); burnable(c, heat, h); memo.set(q.material, c) } q.material = c; q.castShadow = !c.transparent; q.receiveShadow = false });
    { const lb = new THREE.Mesh(new THREE.BoxGeometry(sz.x * 0.94, sz.y * 0.075, sz.z * 0.94), burnt(lobby.clone(), heat, h)); lb.position.y = sz.y * 0.0375; lb.castShadow = true; s.add(lb) }
    o.add(s); o.position.set(x, 0, z); still(o); const pile = new THREE.Mesh(rubG, rub); pile.scale.set(15, 12, 12); pile.rotation.y = i * 1.4; pile.position.set(x, 0, z); pile.visible = false; PILES.push(pile); pile.castShadow = pile.receiveShadow = true; still(pile);
    BEACON.push([x, h + 1.5, z]); CONTACT.push([x, z, 12]); const d = { o, s, heat, x, z, r: 9, y: 0, top: h, mid: h * 0.5, hover: h * 0.74, hp: 1, st: 'graze', by: null, t: i, deb: 'scrap', k: 2.4, hz: 32, ft: -1 };
    d.onLose = () => { d.ft = 0; d.tilt = rnd(-1, 1); snd3('collapse', x, h * 0.5, d.z, { vol: 1, ref: 160 }); bigBlast(x, h * 0.8, d.z + 6, 2.4) }; d.onStep = dt => fall(d, pile, dt); d.onReset = () => { d.ft = -1; s.visible = true; s.position.y = 0; s.rotation.z = s.rotation.x = 0; pile.visible = false; mirrorSoon = 0.1 }; DOMES.push(d);
  });

  // cars left on the road, some burning; police barriers; two strongpoints
  const inst = (src, len, spots) => { const ims = []; src.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(src), q = b.getSize(V3()), c = b.getCenter(V3()), k = len / Math.max(q.x, q.z); src.traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, spots.length), base = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z)).multiply(o.matrixWorld); o.material.envMapIntensity = 0.6;
    spots.forEach(([x, z, r, tip = 0, col], i) => { _o.position.set(x, groundY(x, z) + (tip ? 1.1 : 0), z); _o.rotation.set(0, r, tip); _o.scale.setScalar(1); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix.clone().multiply(base)); if (col !== undefined) im.setColorAt(i, new THREE.Color(col)) }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; still(im); ims.push(im) }); spots.forEach(([x, z], i) => { CONTACT.push([x, z, len * 0.46]); crushable(ims, i, x, z, len > 6) }) };
  const DK = 0x1a1614; inst(c1, 7, [[-12.5, -48, 0.25, 0, 0x9aa0a8], [11, -70, 2.2, 0, DK], [-26, -67, 1.5, 0, 0x6d2320], [54, -69, 1.75, 0, 0x8d9096], [-5, -104, 3.3, 0, 0x27405f], [12, -122, 0.1, 0, 0x8a8a86]]);
  inst(c2, 7.4, [[13, -46, 2.9, 0, 0x30363f], [-11, -84, -0.3, Math.PI, DK], [36, -63, 1.4, 0, 0x7d7f84], [-60, -70, 1.2, 0, 0x2b3a34], [4, -142, 1.1, 0, 0x55585e]]);
  inst(c3, 7.8, [[-34, -47, 0.8, 0, 0x5a2a1c], [32, -50, -0.5, 0, DK], [-13, -132, 0.3, 0, 0x444a50], [78, -66, 1.6, 0, 0x6e6b62]]);
  all(bar, m => m.color.multiplyScalar(0.55)); inst(bar, 4.6, [[-15, -34, 0.1], [-10.2, -33.6, -0.06], [10, -34, 0.05], [14.8, -34.4, -0.14], [-24, -40, 0.5], [25, -41, -0.5], [-6, -57, 0.3], [6, -56.5, -0.2], [-52, -54, 0.1], [-57, -54.4, -0.1], [52, -54, 0], [57, -54.3, 0.15]].map(([x, z, r]) => [x, z, r + Math.PI / 2]));
  const prop = (src, h, x, z, r) => { const o = fitModel(src.clone(true), { top: h, bottom: -0.15 }); o.position.set(x, groundY(x, z), z); o.rotation.y = r; shadowy(o); still(o); CONTACT.push([x, z, h * 0.85]) }; prop(bk, 6.5, -44, -82, 0.5); prop(bk, 6.5, 44, -82, -0.5); prop(sam, 7, -66, -50, -2.6); prop(sam, 7, 68, -50, 2.6);

  // what burns: car wrecks, roofs, and windows high in the skyline
  FIRES.push([11, 1.8, -70, 1.5], [-11, 2, -84, 1.7], [32, 2, -50, 1.4], [-46, 15.5, -98, 2.4], [58, 20, -166, 3], [-92, 19, -166, 3], [-148, 26, -96, 3], [146, 27, -52, 2.8], [-6, 0.6, -176, 3.4], [20, 1, -230, 5]);
  SMOKE.push([-120, -330, 260, 95], [70, -300, 230, 80], [210, -380, 300, 110], [-260, -250, 240, 90], [8, -520, 330, 120]); smoke();
}
/* the far towers: their own walls, with sharp lit windows worked out from the position. Far off, the grid melts into an even glow */
function facade(m) {
  m.envMapIntensity = 0.3; m.emissive = new THREE.Color(0, 0, 0); m.emissiveMap = null; m.color.setRGB(0.27, 0.27, 0.31); m.roughness = 0.6;
  m.onBeforeCompile = sh => { sh.vertexShader = 'attribute float bid; varying float vB; varying vec3 vFp, vFn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vB = bid; vFp = position; vFn = normal;');
    sh.fragmentShader = `varying float vB; varying vec3 vFp, vFn; float fh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\n` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float id = floor(vB + .5), r1 = fh(vec3(id, 3., 7.)), r2 = fh(vec3(id, 11., 5.)); vec2 cell = vec2(mix(1.5, 2.3, r1), mix(2.3, 2.9, r2)); vec2 q = vec2(abs(vFn.x) > abs(vFn.z) ? vFp.z : vFp.x, vFp.y) / cell; vec2 c = floor(q), f = fract(q); float side = abs(vFn.x) > abs(vFn.z) ? sign(vFn.x) : 2. * sign(vFn.z), w = max(fwidth(q.x), fwidth(q.y));
    float win = smoothstep(.14 - w, .14 + w, f.x) * smoothstep(.86 + w, .86 - w, f.x) * smoothstep(.22 - w, .22 + w, f.y) * smoothstep(.8 + w, .8 - w, f.y); float busy = mix(.2, .44, r2), row = step(.86, fh(vec3(c.y, id, 2.))) * .5; float h = fh(vec3(c.x + side * 31., c.y, id)), on = step(1. - busy - row, h);
    float blur = smoothstep(.35, 1.1, w); on = mix(on * win, (busy + row) * .42, blur); vec3 tone = mix(vec3(1., .64, .32), vec3(.62, .8, 1.), step(.62, r1)); tone = mix(tone, vec3(1., .9, .75), step(.9, fh(vec3(c, id + 9.))) * (1. - blur));
    diffuseColor.rgb *= .1 / max(.1, dot(diffuseColor.rgb, vec3(.33))); totalEmissiveRadiance += on * tone * (.22 + .75 * mix(fract(h * 23.), .5, blur)) * step(abs(vFn.y), .5) * smoothstep(0., 6., vFp.y); }`) }; m.customProgramCacheKey = () => 'facade';
}
/* window grid: some rooms lit, most dark, so a tower reads as a real building at night */
function windows(m, i) {
  m.transparent = false; m.opacity = 1; m.depthWrite = true; m.color.setRGB(0.05, 0.06, 0.08); m.roughness = 0.25; m.metalness = 0.4; const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.vertexShader = 'varying vec3 vWl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWl = position;\n').replace('#include <project_vertex>', '#include <project_vertex>\n  vWl = (modelMatrix * vec4(position, 1.)).xyz - modelMatrix[3].xyz;');
    sh.fragmentShader = 'varying vec3 vWl; float wh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  { vec3 c = floor(vWl / vec3(2.2, 1.78, 2.2) + .01) + ' + (i * 17) + '.; float h = wh(c), f = wh(c.yyy); float on = step(.66, h) * step(.2, f); totalEmissiveRadiance += on * mix(vec3(1., .62, .28), vec3(.7, .85, 1.), step(.93, h)) * (.25 + .6 * fract(h * 17.)); }') }; m.customProgramCacheKey = () => 'win' + i;
}
/* fire eats down from the roof as the lander's beam works */
function burnable(m, heat, h) { const prev = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uHeat = heat; sh.uniforms.uFt = RT; sh.vertexShader = 'varying float vHy; varying vec3 vBw;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vBw = (modelMatrix * vec4(transformed, 1.)).xyz - modelMatrix[3].xyz; vHy = vBw.y;');
    sh.fragmentShader = 'varying float vHy; varying vec3 vBw; uniform float uHeat, uFt;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{ float y = vHy / ${h.toFixed(1)}, line = 1.02 - uHeat * .75, b = smoothstep(line - .05, line + .04, y) * step(.01, uHeat); vec3 q = vBw / vec3(2.2, 1.78, 2.2); float n = fract(sin(dot(floor(q), vec3(12.9, 78.2, 37.7))) * 43758.5), fl = .65 + .35 * sin(uFt * (7. + n * 9.) + n * 40.), fy = fract(q.y); outgoingLight *= 1. - b * .86; outgoingLight += vec3(1.9, .52, .09) * step(.62, n) * fl * b * smoothstep(1., .1, fy) * 1.1 + vec3(2.2, .6, .1) * smoothstep(.022, 0., abs(y - line + .012 * sin(q.x * 3. + uFt * 5.))) * step(.01, uHeat) * fl; }\n#include <opaque_fragment>`) }; m.customProgramCacheKey = () => key + 'burn' + h }
/* a heap of broken slabs, merged */
function rubble() {
  const p = [], nn = [], u = [], v = V3(), q = V3(), m = new THREE.Matrix4(), b = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), P = b.attributes.position, N = b.attributes.normal, U = b.attributes.uv;
  for (let i = 0; i < 90; i++) { const a = rs(i) * 6.28, r = Math.sqrt(rs(i * 2.3)), h = (1 - r) * 0.9, qn = new THREE.Quaternion().setFromEuler(new THREE.Euler(rs(i * 3) * 1.6 - 0.8, rs(i * 5) * 6.28, rs(i * 7) * 1.6 - 0.8)); m.compose(V3(Math.cos(a) * r, h * rs(i * 11), Math.sin(a) * r), qn, V3(0.12 + rs(i * 13) * 0.34, 0.06 + rs(i * 17) * 0.22, 0.12 + rs(i * 19) * 0.3)); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(m); q.fromBufferAttribute(N, k).applyQuaternion(qn); p.push(v.x, v.y, v.z); nn.push(q.x, q.y, q.z); u.push(U.getX(k), U.getY(k)) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
/* a lost tower comes straight down into its own dust in about four seconds, and takes whatever is under it */
export const CITY = { crush: () => { } };
function fall(d, pile, dt) {
  if (d.ft < 0 || d.ft > 6) return; const a = d.ft, x = d.x, z = d.z, h = d.top; d.ft += dt; const t = d.ft, y = t < 0.7 ? 0 : 0.5 * 9.5 * (t - 0.7) ** 2, on = y < h * 1.05; d.s.position.y = -y; d.s.rotation.z = d.tilt * 0.05 * Math.min(1, y / 30); d.s.rotation.x = 0.04 * Math.min(1, y / 30); if (!on) d.s.visible = false;
  for (const k of [0.25, 0.7, 1.1, 1.6, 2.2, 2.8]) if (a < k && t >= k) { explosion(x + rnd(-6, 6), Math.max(3, (h - y) * rnd(0.3, 0.9)), z + 8, rnd(1.2, 1.9), { debris: false, loud: k < 1 }); shake(0.12) }
  if (on && every(0.9)) { const s = rnd(0, 6.28); FX.puff.add({ x: x + Math.cos(s) * 9, y: rnd(1, 6), z: z + Math.abs(Math.sin(s)) * 9, vx: Math.cos(s) * rnd(9, 20), vy: rnd(2, 13), vz: Math.abs(Math.sin(s)) * rnd(6, 16), life: rnd(2.6, 4.6), s0: 7, s1: rnd(16, 30), c: Math.random() < 0.4 ? [0.2, 0.125, 0.09] : [0.13, 0.115, 0.115], a0: 0.6, a1: 0, drag: 1.1, vr: rnd(-0.3, 0.3) }) }
  if (a < 2.4 && t >= 2.4) CITY.crush(x, z); if (a < 3.6 && t >= 3.6) { pile.visible = true; rubbleBurst(x, 3, z, 34, { r0: 6, sp: [5, 18], up: [8, 20], size: [0.5, 2.4] }); shake(0.45); W.shadowDirty = true; mirrorSoon = 0.5 }
}
let mirrorSoon = 0.05;

// ---------- tall smoke over the districts that burn ----------
function smoke() {
  const m = new THREE.ShaderMaterial({ uniforms: { t: RT }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 v; varying float s; void main(){ v = uv; s = instanceMatrix[3].x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; varying float s; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ return n(p) * .5 + n(p * 2.1 + 3.) * .27 + n(p * 4.3 + 9.) * .15 + n(p * 9.) * .08; }
void main(){ float lean = v.y * v.y * .22, w = mix(.07, .3, pow(v.y, .7)), x = v.x - .36 - lean; vec2 q = vec2(x * 5. + s, v.y * 5. - t * .11); float b = fb(q + fb(q * 1.3 + t * .03) * .8), e = 1. - smoothstep(w * .35, w, abs(x + (b - .5) * .16)); float a = e * smoothstep(.28, .62, b + e * .25) * smoothstep(1., .55, v.y) * smoothstep(0., .03, v.y);
  float g = exp(-v.y * 6.5); vec3 c = mix(vec3(.028, .026, .03), vec3(.07, .055, .052), b) + vec3(.95, .3, .06) * g * (.35 + b); gl_FragColor = vec4(c, a * .88); }` });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), m, SMOKE.length); SMOKE.forEach(([x, z, h, w], i) => { _o.position.set(x, 6, z); _o.rotation.set(0, Math.atan2(-x, -z), 0); _o.scale.set(w * 2.6, h, 1); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix) }); im.frustumCulled = false; im.renderOrder = -0.2; still(im);
}

// ---------- rain: streaks in one draw, wrapped in a box in front of the slit ----------
export function buildRain() {
  const n = LITE ? 700 : 2200, B = V3(90, 44, 64), p = new Float32Array(n * 6), k = new Float32Array(n * 2), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = [Math.random() * B.x, Math.random() * B.y, Math.random() * B.z], r = Math.random(); p.set(q, i * 6); p.set(q, i * 6 + 3); k[i * 2] = k[i * 2 + 1] = r; e[i * 2 + 1] = 1 }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { t: RT, B: { value: B } }, transparent: true, depthWrite: false, fog: false, vertexShader: 'attribute float k, e; uniform float t; uniform vec3 B; varying float a; void main(){ vec3 v = vec3(5., -46. - 16. * k, 3.); vec3 q = mod(position + v * t, B) + vec3(-B.x * .5, -3., -B.z - 6.5); q -= v * e * .022; vec4 c = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * c; float d = -c.z; a = (.1 + .2 * k) * (1. - e * .8) * smoothstep(5., 12., d) * smoothstep(70., 35., d); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.72, .78, .88, a); }' });
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = 5; S.add(o); let far = 1;
  W.stepSnow = dt => { RT.value += dt; /* 0.14.2: one side at a time, 25 times a second while rolling, the road ahead every other time. A full retake is spread over six steps */ if (mirrorSoon > 0 && DOMES.length && (mirrorSoon -= dt) <= 0) { if (CC) RETAKE = [5, 0, 1, 2, 3, 4]; else mirror() } turnT += dt; if (RETAKE.length) mirror(RETAKE.shift()); else if (rolled && !LITE && DOMES.length && turnT > 0.04) { turnT = 0; mirror([5, 0, 5, 1, 5, 2][turnI++ % 6]) } if (rolled && Math.abs(ROLL.v) < 0.05) { rolled = false; mirrorSoon = 0.02 }
    for (const [x, y, z, s] of FIRES) { if (every(0.22)) FX.fire.add({ x: x + rnd(-s, s) * 0.7, y: y + rnd(0, s * 0.4), z: z + rnd(-0.6, 0.6), vx: rnd(-0.6, 1.2), vy: rnd(2.5, 5) * Math.sqrt(s), vz: 0, life: rnd(0.5, 0.9), s0: s * 1.5, s1: s * 0.5, c: [1, 0.5, 0.18], a0: 0.85, a1: 0 }); if (every(0.05)) FX.smoke.add({ x, y: y + s * 2, z, vx: rnd(1, 3), vy: rnd(4, 7), vz: 0, life: rnd(2, 3.4), s0: s * 1.4, s1: s * 5, c: [1.1, 0.8, 0.72], a0: 0.32, a1: 0, drag: 0.4 }); FX.glow.add({ x, y: y + s * 0.8, z: z + 0.8, life: 0.02, s0: s * 6, s1: s * 6, c: [1, 0.42, 0.12], a0: 0.13 + 0.03 * Math.sin(RT.value * 9 + x), a1: 0.13 }) }
    /* the battle goes on in other districts */
    if ((far -= dt) <= 0) { far = rnd(0.7, 2.6); const x = rnd(-420, 420); FX.glow.add({ x, y: rnd(10, 60), z: rnd(-620, -420), life: rnd(0.18, 0.4), s0: rnd(50, 110), s1: rnd(90, 150), c: Math.random() < 0.8 ? [1, 0.45, 0.14] : [0.5, 0.75, 1], a0: 0.55, a1: 0 }) } };
}
