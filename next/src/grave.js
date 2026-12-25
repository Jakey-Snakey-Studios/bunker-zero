// The graveyard: scanned tombstones in rows up a hillside, an iron fence with a gate the tank drives through, bare trees, a ruined cottage,
// low drifting mist, and the dead who climb out of the ground, run at the tank and tear at its shield.
import { THREE, S, RG, ROLL, rnd, clamp, damp, shake, LITE, every } from './core.js';
import { GL, W, groundY, fitModel, shadowy, CONTACT, crushable, cliffTop, RUNOVER } from './world.js';
import { FX } from './fx.js';
import { snd3 } from './audio.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rs = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const _o = new THREE.Object3D(), _b = new THREE.Box3(), _w = V3();
const gy = (x, z) => Math.max(0, groundY(x, z));
/* one InstancedMesh per piece: list = [x, z, height, turn, lean]. The piece stands on its own foot, whatever the pack's origin was */
function scatter(src, list, mat, sink = 0.12, road = false) {
  src.updateWorldMatrix(true, false); _b.setFromObject(src); const h = _b.max.y - _b.min.y, cx = (_b.min.x + _b.max.x) / 2, cz = (_b.min.z + _b.max.z) / 2, base = new THREE.Matrix4().makeTranslation(-cx, -_b.min.y, -cz).multiply(src.matrixWorld);
  const im = new THREE.InstancedMesh(src.geometry, mat || src.material, list.length); im.castShadow = im.receiveShadow = true;
  list.forEach(([x, z, H, r, lean = 0], i) => { const k = H / h; _o.position.set(x, gy(x, z) - sink * H, z); _o.rotation.set(lean, r, lean * 0.7); _o.scale.setScalar(k); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix.clone().multiply(base)); if (road) crushable([im], i, x, z) });
  im.computeBoundingSphere(); RG.add(im); return im;
}
const meshes = o => { const l = []; o.updateWorldMatrix(true, true); o.traverse(m => { if (m.isMesh) l.push(m) }); return l };

/* ---------- mist: broad flat sheets of drifting noise close to the ground, thin where you look down, thick where you look across ---------- */
const MIST = { value: 0 }, MZ = { value: 0 };
function buildMist() {
  const n = new THREE.TextureLoader().load('assets/light/noise.png'); n.wrapS = n.wrapT = THREE.RepeatWrapping;
  for (const [y, op, s] of LITE ? [[1.6, 0.5, 1]] : [[0.7, 0.42, 1], [2.1, 0.34, 1.7], [3.9, 0.2, 2.6]]) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { n: { value: n }, t: MIST, z: MZ, op: { value: op }, s: { value: s } },
      vertexShader: 'varying vec3 vP; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vec4 e = viewMatrix * w; vD = -e.z; gl_Position = projectionMatrix * e; }',
      fragmentShader: `uniform sampler2D n; uniform float t, z, op, s; varying vec3 vP; varying float vD;
void main(){ vec2 p = vec2(vP.x, vP.z - z) * .0058 * s; float a = texture2D(n, p + vec2(t * .0021, t * .0008)).r, b = texture2D(n, p * 2.3 - vec2(t * .0032, -t * .001) + .37).r, c = texture2D(n, p * .41 + .7).r;
  float d = smoothstep(.34, .72, a * .45 + b * .25 + c * .3); d *= smoothstep(16., 52., vD) * smoothstep(420., 170., vD) * (1. - smoothstep(110., 210., abs(vP.x)));
  gl_FragColor = vec4(vec3(.34, .43, .47), d * op); }` });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(460, 420).rotateX(-Math.PI / 2), m); o.position.set(0, y, -205); o.frustumCulled = false; o.renderOrder = 3; S.add(o);
  }
  const st = W.stepSnow; W.stepSnow = dt => { st && st(dt); MIST.value += dt; MZ.value = ROLL.s };
}

/* open graves: where the dead come up. Kept as spots on the hill, moving with it */
export const HOLES = []; ROLL.hooks.push(dz => { for (const h of HOLES) h.z += dz });

export async function buildGrave() {
  const L = async f => (await GL.loadAsync('assets/models/grave_' + f + '.glb')).scene, [s1, s2, fence, tree, cot, cof] = await Promise.all(['stones1', 'stones2', 'fence', 'tree', 'cottage', 'coffins'].map(L));
  const stones = [...meshes(s1), ...meshes(s2)], mats = new Map(), cold = m => { let c = mats.get(m); if (!c) { c = m.clone(); c.color.multiply(new THREE.Color(0.62, 0.66, 0.7)); c.envMapIntensity = 0.45; c.roughness = Math.max(0.8, c.roughness); mats.set(m, c) } return c };
  /* rows either side of the road, tighter near it, all the way past the tank for the drive between areas. Tall monuments stand further back */
  const by = stones.map(() => []), tall = [], low = []; stones.forEach((m, i) => { _b.setFromObject(m); const q = _b.getSize(V3()); (q.y > 1.55 * Math.max(q.x, q.z) || q.y > 7 ? tall : low).push(i) });
  let n = 0; for (let z = -168; z < 170; z += 11.5) for (const s of [-1, 1]) for (let c = 0; c < 8; c++) { n++; if (rs(n) < 0.2) continue; const x = s * (20 + c * 11.5 + (rs(n * 1.7) - 0.5) * 3.4), zz = z + (rs(n * 2.3) - 0.5) * 3.6; if (zz > -20 && zz < 12) continue;
    const big = c > 2 && rs(n * 3.1) < 0.16 && tall.length, a = big ? tall : low.length ? low : tall, k = a[(rs(n * 4.7) * a.length) | 0]; by[k].push([x, zz, big ? 7 + rs(n * 5.3) * 5 : 2.7 + rs(n * 6.1) * 1.7, (rs(n * 7.9) - 0.5) * 0.35, rs(n * 8.3) < 0.3 ? (rs(n * 9.1) - 0.5) * 0.42 : 0]) }
  /* a few stand on the road itself: the tracks flatten them */
  for (const [i, x, z] of [[0, -6, -58], [1, 8, -70], [2, -11, -88], [3, 5, -104], [4, 12, -46], [5, -3, -126]]) { const l = low.length ? low : tall; by[l[(i * 3) % l.length]].push([x, z, 3, rs(i) - 0.5, (rs(i + 9) - 0.5) * 0.3]) }
  stones.forEach((m, i) => { if (by[i].length) scatter(m, by[i], cold(m.material), 0.1, true) });

  /* the fence: straight runs either side of a gate the road passes through, some panels broken */
  const F = {}; for (const m of meshes(fence)) { const k = m.name + ' ' + (m.parent && m.parent.name), t = /column/.test(k) ? 'post' : /gate_R/.test(k) ? 'gR' : /gate_L/.test(k) ? 'gL' : /broken_L/.test(k) ? 'bL' : /broken_R/.test(k) ? 'bR' : /2/.test(k) ? 'p2' : 'p1'; F[t] = F[t] || m }
  const iron = m => { const c = cold(m.material); c.envMapIntensity = 0.7; return c }, H = 6.2, run = { p1: [], p2: [], bL: [], post: [] };
  for (const z0 of [-136, 58]) for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const x = s * (17 + i * 9.4), k = rs(i * 3.7 + s + z0); run.post.push([x, z0, H * 1.35, 0]); if (k < 0.1) continue; (k < 0.24 && F.bL ? run.bL : k < 0.5 && F.p2 ? run.p2 : run.p1).push([x + s * 4.7, z0, H, 0, (rs(i + z0) - 0.5) * 0.1]) }
  for (const k in run) if (F[k] && run[k].length) scatter(F[k], run[k], iron(F[k]), 0.04);
  for (const [k, x, r] of [['gL', -13.5, 1.15], ['gR', 13.5, -1.15]]) if (F[k]) scatter(F[k], [[x, -133, H * 1.25, r], [x, 61, H * 1.25, r]], iron(F[k]), 0.02);

  /* bare trees, the cottage, coffins hauled out of open graves */
  { const T = meshes(tree)[0], m = cold(T.material); m.side = THREE.DoubleSide; m.alphaTest = 0.4; m.color.setRGB(0.5, 0.52, 0.55); const l = [[-40, -62, 23], [47, -78, 27], [-78, -96, 30], [86, -104, 31], [-30, -122, 24], [34, -148, 26], [-112, -70, 26], [116, -62, 24], [-60, -152, 30], [70, -160, 28], [-52, 42, 26], [56, 74, 28], [-74, 108, 30], [38, 128, 24]]; scatter(T, l.map(([x, z, h], i) => [x, z, h, i * 2.4, 0]), m, 0.03); for (const [x, z, h] of l) CONTACT.push([x, z, h * 0.16]) }
  { const src = meshes(cot)[0].material, m = new THREE.MeshStandardMaterial({ map: src.map, roughness: 0.95, color: new THREE.Color(0.5, 0.54, 0.6) }); cot.traverse(o => { if (o.isMesh) o.material = m }); const g = gy(-66, -104), o = fitModel(cot, { top: g + 15, bottom: g - 0.4 }); o.position.set(-66, 0, -104); o.rotation.y = 0.7; shadowy(o); m.envMapIntensity = 0.4; RG.add(o); CONTACT.push([-66, -104, 13]) }
  for (const [i, c] of meshes(cof).entries()) scatter(c, [[-15 - i * 33, -52 - i * 12, 1.5, 0.5 + i, 0.2], [23 + i * 9, -76, 1.5, 2.1 - i, -0.16], [-27, -92 + i * 7, 1.5, 1.2 + i * 2, 0.24]], cold(c.material), 0.1);
  for (let i = 0; i < 26; i++) { const s = i & 1 ? 1 : -1; HOLES.push({ x: s * (3 + rs(i * 2.1) * 34), z: -40 - rs(i * 5.7) * 58 }) }
  buildMist();
}

/* ---------- the dead ---------- */
/* filled in by enemies.js, so the two files do not need each other to load */
export const Z = { pose: null, damage: null, hit: null, tear: null, inView: null, list: () => [] };
export function dig(e, near) {
  e.state = near ? 'dig' : 'run'; e.digT = 0; e.sp = rnd(8.5, 13); e.lane = e.pos.x > 0 ? 1 : -1; e.wv = rnd(0, 6.28); e.moan = rnd(0.5, 4);
  if (near) { e.pos.y = gy(e.pos.x, e.pos.z) - 5; snd3('debris2', e.pos.x, 2, e.pos.z, { vol: 0.45, rate: rnd(0.7, 0.95), ref: 40 }) }
}
const dirt = (x, y, z, n, up) => { for (let i = 0; i < n; i++) FX.puff.add({ x: x + rnd(-1.4, 1.4), y: y + 0.3, z: z + rnd(-1.2, 1.2), vx: rnd(-3, 3), vy: rnd(1, up), vz: rnd(-2, 3), life: rnd(0.7, 1.3), s0: 1, s1: 3.6, c: [0.3, 0.25, 0.2], a0: 0.7, a1: 0, drag: 1.8 }) };
const one = n => n + (1 + (Math.random() * 3 | 0));
export function stepZombie(e, dt) {
  const p = e.pos, B = e.W; e.moan -= dt; if (e.moan <= 0) { e.moan = rnd(3, 7); snd3(one('zmoan'), p.x, p.y + 4, p.z, { vol: 0.55, rate: rnd(0.85, 1.12), ref: 38 }) }
  if (e.state === 'dig') { e.digT += dt; const g = gy(p.x, p.z), k = Math.min(1, e.digT / 1.05); p.y = g - 5 * (1 - k * (2 - k)); if (k < 0.85 && every(0.35)) dirt(p.x, g, p.z, 2, 5); Z.pose(B, 'shoot', 0.9, 0.1); B.mix.update(dt); e.obj.lookAt(_w.set(p.x * 0.7, p.y, 10)); if (k >= 1) e.state = 'run'; return }
  if (e.state === 'hop') { e.hopT += dt / 0.7; const k = Math.min(1, e.hopT); p.lerpVectors(e.from, e.ledge, k); p.y += Math.sin(k * Math.PI) * 5.5; Z.pose(B, 'run', 0.55); B.mix.update(dt); e.obj.lookAt(_w.set(0, p.y, 10));
    if (k >= 1) { e.state = 'ledge'; e.claw = rnd(0.7, 1.1); e.onT = 0; shake(0.05); snd3('trooperland', p.x, p.y, p.z, { vol: 0.6, rate: 0.8, ref: 20 }) } return }
  if (e.state === 'ledge') { /* on the deck, face to face: it swings at the shield, and after a few seconds it reaches the hull */
    e.onT += dt; e.claw -= dt; const s = e.claw < 0.35 ? Math.sin(clamp(1 - e.claw / 0.35, 0, 1) * Math.PI) : 0; e.inner.rotation.x = damp(e.inner.rotation.x, 0.12 + s * 0.5, 16, dt); Z.pose(B, 'shoot', 1.2, 0.12); B.mix.update(dt); e.obj.lookAt(_w.set(0, p.y, 2));
    if (e.claw <= 0) { e.claw = rnd(1.1, 1.6); snd3(one('zatk'), p.x, p.y + 3, p.z, { vol: 0.8, rate: rnd(0.9, 1.1), ref: 22 }); Z.hit(3.2, V3(p.x * 0.8, p.y + 3.6, -6.8)); shake(0.06) }
    if (e.onT > 4.5) Z.tear(e, dt); return }
  /* run: weave a little, spread along the bow, and leap for the deck when there is room on it */
  const slot = Z.list().filter(o => o !== e && o.kind === 'raider' && !o.dying && (o.state === 'ledge' || o.state === 'hop')), full = slot.length >= 3, stop = full ? Math.min(-27, Z.inView(p.x)) : -20.5, far = clamp((-p.z - 30) / 30, 0, 1), tx = e.lane * (full ? 7 + e.wv * 1.7 : 4.5 + (e.wv % 1) * 2.5) + Math.sin(e.t * 1.3 + e.wv) * 3 * far;
  const go = p.z < stop - 0.3; if (go) p.z = Math.min(stop, p.z + e.sp * dt); const dx = tx - p.x, near = clamp(1 - (-p.z - 22) / 90, 0.12, 1); p.x += Math.sign(dx) * Math.min(Math.abs(dx), e.sp * 0.8 * near * dt); p.y = groundY(p.x, p.z);
  Z.pose(B, go || Math.abs(dx) > 1 ? 'run' : 'shoot', go ? clamp(e.sp / 11, 0.75, 1.3) : 0.9); e.lag = (e.lag || 0) + dt; if (p.z > -85 || (e.sk = !e.sk)) { B.mix.update(e.lag); e.lag = 0 } /* far off, every other frame is enough */
  e.obj.lookAt(_w.set(p.x + clamp(dx, -4, 4) * near, p.y, p.z + 8));
  if (p.z > RUNOVER.z && Math.abs(p.x) < RUNOVER.w) { Z.damage(e, 999, 'crush'); RUNOVER.hit(p.x, p.z, false); return }
  if (!full && p.z >= -21) { if (slot.filter(o => Math.sign(o.pos.x) === e.lane).length > 1) e.lane *= -1; const x = e.lane * rnd(4.2, 7), y = cliffTop(x); if (y === null) return; e.state = 'hop'; e.hopT = 0; e.from = p.clone(); e.ledge = V3(x, y, -12.4); snd3('zatk1', p.x, p.y, p.z, { vol: 0.6, rate: 1.1, ref: 25 }) }
}
/* a shell throws the bodies near it; a direct hit drops them where they stand */
export function killZombie(e, src) {
  const p = e.pos, up = e.state === 'ledge' || e.state === 'hop'; Z.pose(e.W, 'fall', 1.7, 0.05); snd3(one('zdie'), p.x, p.y + 3, p.z, { vol: 0.6, rate: rnd(0.9, 1.12), ref: 34 });
  if (up) e.fv = V3(rnd(-3, 3) + Math.sign(p.x) * 5, rnd(5, 8), rnd(-17, -12)); else if (src === 'chain' || src === 'special') { const a = rnd(0, 6.28); e.fv = V3(Math.cos(a) * rnd(5, 11), rnd(9, 16), Math.sin(a) * rnd(4, 8) - 5) } else e.fv = V3(0, 3, -6);
  for (let i = 0; i < 3; i++) FX.puff.add({ x: p.x + rnd(-0.6, 0.6), y: p.y + 3 + rnd(-1, 1), z: p.z + 0.6, vx: rnd(-3, 3), vy: rnd(0, 3), vz: rnd(-4, 1), life: rnd(0.4, 0.7), s0: 0.8, s1: 2.6, c: [0.24, 0.06, 0.05], a0: 0.75, a1: 0, drag: 2 });
}
/* down, still for a moment, then the ground takes it back */
export function meltZombie(e, dt) {
  const p = e.pos; e.W.mix.update(dt);
  if (e.fv) { e.fv.y -= 34 * dt; p.addScaledVector(e.fv, dt); const g = groundY(p.x, p.z); if (e.fv.y < 0 && p.y <= g) { p.y = g; e.fv = null; e.down = 0; dirt(p.x, g, p.z, 3, 2.5) } e.obj.position.copy(p); return }
  e.down += dt; if (e.down > 0.9) { e.sinkY = (e.sinkY || 0) + dt * 1.5; if (every(0.2)) FX.puff.add({ x: p.x + rnd(-2, 2), y: p.y + 0.2, z: p.z + rnd(-1, 1), vx: rnd(-0.6, 0.6), vy: rnd(0.4, 1.2), vz: rnd(-0.5, 0.5), life: 1.1, s0: 1, s1: 3, c: [0.3, 0.27, 0.24], a0: 0.4, a1: 0, drag: 1 }) }
  e.obj.position.set(p.x, p.y - (e.sinkY || 0), p.z); if ((e.sinkY || 0) > 2.6) e.gone = true;
}
