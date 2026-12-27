// The graveyard: scanned tombstones in rows up a hillside, an iron fence with a gate the tank drives through, bare trees, a ruined cottage,
// low drifting mist, and the dead who climb out of the ground, run at the tank and tear at its shield.
import { THREE, S, RG, ROLL, rnd, clamp, damp, shake, LITE, every } from './core.js';
import { GL, W, groundY, fitModel, shadowy, CONTACT, crushable, cliffTop, DECK, RUNOVER } from './world.js';
import { FX, flash } from './fx.js';
import { snd3 } from './audio.js';
import { STAGE } from './stage.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rs = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
const _o = new THREE.Object3D(), _b = new THREE.Box3(), _w = V3();
const gy = (x, z) => Math.max(0, groundY(x, z));
/* one InstancedMesh per piece: list = [x, z, height, turn, lean]. The piece stands on its own foot, whatever the pack's origin was */
function scatter(src, list, mat, sink = 0.12, road = false, wide = 1.8) {
  src.updateWorldMatrix(true, false); _b.setFromObject(src); const h = _b.max.y - _b.min.y, cx = (_b.min.x + _b.max.x) / 2, cz = (_b.min.z + _b.max.z) / 2, base = new THREE.Matrix4().makeTranslation(-cx, -_b.min.y, -cz).multiply(src.matrixWorld);
  const im = new THREE.InstancedMesh(src.geometry, mat || src.material, list.length); im.castShadow = im.receiveShadow = true;
  const foot = Math.max(_b.max.x - _b.min.x, _b.max.z - _b.min.z); /* a flat slab is sized by its footprint: by height alone one of them came out 60 m wide */ list.forEach(([x, z, H, r, lean = 0], i) => { const k = Math.min(H / h, H * wide / foot); _o.position.set(x, gy(x, z) - sink * H, z); _o.rotation.set(lean, r, lean * 0.7); _o.scale.setScalar(k); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix.clone().multiply(base)); if (road) crushable([im], i, x, z) });
  im.computeBoundingSphere(); RG.add(im); return im;
}
const meshes = o => { const l = []; o.updateWorldMatrix(true, true); o.traverse(m => { if (m.isMesh) l.push(m) }); return l };

/* ---------- mist: broad flat sheets of drifting noise close to the ground, thin where you look down, thick where you look across ---------- */
const MIST = { value: 0 }, MZ = { value: 0 }, OPEN = { value: new THREE.Vector4(0, 0, 26, 0) }, THICK = { value: 1 }; ROLL.hooks.push(dz => { OPEN.value.y += dz });
function buildMist() {
  const n = new THREE.TextureLoader().load('assets/light/noise.png'); n.wrapS = n.wrapT = THREE.RepeatWrapping;
  for (const [y, op, s] of LITE ? [[1.6, 0.5, 1]] : [[0.7, 0.42, 1], [2.1, 0.34, 1.7], [3.9, 0.2, 2.6]]) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { n: { value: n }, t: MIST, z: MZ, F: OPEN, th: THICK, op: { value: op }, s: { value: s } },
      vertexShader: 'varying vec3 vP; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vec4 e = viewMatrix * w; vD = -e.z; gl_Position = projectionMatrix * e; }',
      fragmentShader: `uniform sampler2D n; uniform float t, z, op, s, th; uniform vec4 F; varying vec3 vP; varying float vD;
void main(){ vec2 p = vec2(vP.x, vP.z - z) * .0058 * s; float a = texture2D(n, p + vec2(t * .0021, t * .0008)).r, b = texture2D(n, p * 2.3 - vec2(t * .0032, -t * .001) + .37).r, c = texture2D(n, p * .41 + .7).r;
  float d = smoothstep(.34, .72, a * .45 + b * .25 + c * .3); d *= smoothstep(16., 52., vD) * smoothstep(420., 170., vD) * (1. - smoothstep(110., 210., abs(vP.x))) * th * (1. - F.w * (1. - smoothstep(F.z * .45, F.z, distance(vP.xz, F.xy))));
  gl_FragColor = vec4(vec3(.2, .26, .3), d * op); }` });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(460, 420).rotateX(-Math.PI / 2), m); o.position.set(0, y, -205); o.frustumCulled = false; o.renderOrder = 3; S.add(o);
  }
  const st = W.stepSnow; W.stepSnow = dt => { st && st(dt); MIST.value += dt; MZ.value = ROLL.s; stepLanterns(dt) };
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

  TOMB.list = (low.length ? low : tall).map(i => [stones[i], cold(stones[i].material)]);

  /* the fence: straight runs either side of a gate the road passes through, some panels broken */
  const F = {}; for (const m of meshes(fence)) { const k = m.name + ' ' + (m.parent && m.parent.name), t = /column/.test(k) ? 'post' : /gate_R/.test(k) ? 'gR' : /gate_L/.test(k) ? 'gL' : /broken_L/.test(k) ? 'bL' : /broken_R/.test(k) ? 'bR' : /2/.test(k) ? 'p2' : 'p1'; F[t] = F[t] || m }
  const iron = m => { const c = cold(m.material); c.envMapIntensity = 0.7; return c }, H = 6.2, run = { p1: [], p2: [], bL: [], post: [] };
  for (const z0 of [-136, 58]) for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const x = s * (17 + i * 9.4), k = rs(i * 3.7 + s + z0); run.post.push([x, z0, H * 1.35, 0]); if (k < 0.1) continue; (k < 0.24 && F.bL ? run.bL : k < 0.5 && F.p2 ? run.p2 : run.p1).push([x + s * 4.7, z0, H, 0, (rs(i + z0) - 0.5) * 0.1]) }
  for (const k in run) if (F[k] && run[k].length) scatter(F[k], run[k], iron(F[k]), 0.04);
  for (const [k, x, r] of [['gL', -13.5, 1.15], ['gR', 13.5, -1.15]]) if (F[k]) scatter(F[k], [[x, -133, H * 1.25, r], [x, 61, H * 1.25, r]], iron(F[k]), 0.02);

  /* bare trees, the cottage, coffins hauled out of open graves */
  { const T = meshes(tree)[0], m = cold(T.material); m.side = THREE.DoubleSide; m.alphaTest = 0.4; m.color.setRGB(0.5, 0.52, 0.55); const l = [[-40, -62, 23], [47, -78, 27], [-78, -96, 30], [86, -104, 31], [-30, -122, 24], [34, -148, 26], [-112, -70, 26], [116, -62, 24], [-60, -152, 30], [70, -160, 28], [-52, 42, 26], [56, 74, 28], [-74, 108, 30], [38, 128, 24]]; scatter(T, l.map(([x, z, h], i) => [x, z, h, i * 2.4, 0]), m, 0.03); for (const [x, z, h] of l) CONTACT.push([x, z, h * 0.16]) }
  { const src = meshes(cot)[0].material, m = new THREE.MeshStandardMaterial({ map: src.map, roughness: 0.95, color: new THREE.Color(0.5, 0.54, 0.6) }); cot.traverse(o => { if (o.isMesh) { o.material = m; if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals() } }); const g = gy(-66, -104), o = fitModel(cot, { top: g + 15, bottom: g - 0.4 }); o.position.set(-66, 0, -104); o.rotation.y = 0.7; shadowy(o); m.envMapIntensity = 0.4; RG.add(o); CONTACT.push([-66, -104, 13]) }
  for (const [i, c] of meshes(cof).entries()) scatter(c, [[-15 - i * 33, -52 - i * 12, 1.5, 0.5 + i, 0.2], [23 + i * 9, -76, 1.5, 2.1 - i, -0.16], [-27, -92 + i * 7, 1.5, 1.2 + i * 2, 0.24]], cold(c.material), 0.1, false, 4.4);
  for (let i = 0; i < 26; i++) { const s = i & 1 ? 1 : -1; HOLES.push({ x: s * (3 + rs(i * 2.1) * 34), z: -40 - rs(i * 5.7) * 58 }) }
  buildMist();
}

/* ---------- the dead ---------- */
/* filled in by enemies.js, so the two files do not need each other to load */
/* one loose tombstone, H metres tall, turning about its middle. Drawn the same way as the ones in the ground */
const TOMB = { list: [] };
function tomb(H) { const [src, mat] = TOMB.list[(Math.random() * TOMB.list.length) | 0]; src.updateWorldMatrix(true, false); _b.setFromObject(src); const c = _b.getCenter(V3()), q = _b.getSize(V3()), k = H / Math.max(q.x, q.y, q.z), g = new THREE.Group(), im = new THREE.InstancedMesh(src.geometry, mat, 1); im.setMatrixAt(0, new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).multiply(src.matrixWorld)); im.frustumCulled = false; im.castShadow = true; g.add(im); return g }
export const Z = { hurl: null, call: null, pose: null, damage: null, hit: null, tear: null, inView: null, list: () => [] };
export function dig(e, near) {
  e.state = near ? 'dig' : 'run'; e.digT = 0; e.sp = rnd(8.5, 13); e.lane = e.pos.x > 0 ? 1 : -1; e.wv = rnd(0, 6.28); e.moan = rnd(0.5, 4);
  if (e.spider) e.sp = rnd(14, 18); if (e.big) { e.sp = 5; e.cd = rnd(1.5, 3); e.stand = -rnd(56, 70) }
  if (near) { e.pos.y = gy(e.pos.x, e.pos.z) - (e.big ? 13 : 5); snd3('debris2', e.pos.x, 2, e.pos.z, { vol: 0.45, rate: rnd(0.7, 0.95), ref: 40 }) }
}
const dirt = (x, y, z, n, up) => { for (let i = 0; i < n; i++) FX.puff.add({ x: x + rnd(-1.4, 1.4), y: y + 0.3, z: z + rnd(-1.2, 1.2), vx: rnd(-3, 3), vy: rnd(1, up), vz: rnd(-2, 3), life: rnd(0.7, 1.3), s0: 1, s1: 3.6, c: [0.3, 0.25, 0.2], a0: 0.7, a1: 0, drag: 1.8 }) };
/* how fast to play the run so the feet keep up with the ground: every body has its own stride */
const stride = e => e.W.pace ? clamp(e.sp / (e.W.pace.run * e.scale), 0.75, 1.9) : clamp(e.sp / 11, 0.75, 1.3);
const one = n => n + (1 + (Math.random() * 3 | 0));
export function stepZombie(e, dt) {
  const p = e.pos, B = e.W; e.moan -= dt; if (e.moan <= 0) { e.moan = rnd(3, 7); snd3(one(e.spider ? 'zatk' : 'zmoan'), p.x, p.y + 4, p.z, { vol: e.big ? 0.9 : e.spider ? 0.3 : 0.55, rate: e.big ? rnd(0.5, 0.6) : e.spider ? rnd(1.7, 2) : rnd(0.85, 1.12), ref: e.big ? 80 : 38 }) }
  if (e.state === 'dig') { e.digT += dt; const g = gy(p.x, p.z), k = Math.min(1, e.digT / (e.big ? 1.9 : 1.05)); p.y = g - (e.big ? 13 : 5) * (1 - k * (2 - k)); if (e.big && every(0.3)) dirt(p.x + rnd(-3, 3), g, p.z, 3, 9); if (k < 0.85 && every(0.35)) dirt(p.x, g, p.z, 2, 5); Z.pose(B, 'shoot', 0.9, 0.1); B.mix.update(dt); e.obj.lookAt(_w.set(p.x * 0.7, p.y, 10)); if (k >= 1) e.state = 'run'; return }
  if (e.state === 'hop') { e.hopT += dt / 0.7; const k = Math.min(1, e.hopT); p.lerpVectors(e.from, e.ledge, k); p.y += Math.sin(k * Math.PI) * 5.5; Z.pose(B, 'run', 1.1); B.mix.update(dt); e.obj.lookAt(_w.set(0, p.y, 10)); e.obj.rotateX(0.75 * Math.sin(Math.min(1, k * 1.15) * Math.PI)); /* thrown forward through the leap, upright again as it lands. Upright all the way, it seemed to hang in the air */
    if (k >= 1) { e.state = 'ledge'; e.claw = rnd(0.7, 1.1); e.onT = 0; shake(0.05); snd3('trooperland', p.x, p.y, p.z, { vol: 0.6, rate: 0.8, ref: 20 }) } return }
  if (e.state === 'ledge') { /* on the deck, face to face: it swings at the shield, and after a few seconds it reaches the hull */
    e.onT += dt; e.claw -= dt; const s = e.claw < 0.35 ? Math.sin(clamp(1 - e.claw / 0.35, 0, 1) * Math.PI) : 0; e.inner.rotation.x = damp(e.inner.rotation.x, 0.12 + s * 0.5, 16, dt); Z.pose(B, 'shoot', 1.2, 0.12); B.mix.update(dt); e.obj.lookAt(_w.set(0, p.y, 2));
    if (e.claw <= 0) { e.claw = rnd(1.6, 2.2); snd3(one('zatk'), p.x, p.y + 3, p.z, { vol: 0.8, rate: rnd(0.9, 1.1), ref: 22 }); Z.hit(2.2, V3(p.x * 0.8, p.y + 3.6, -6.8)); shake(0.06) }
    if (e.onT > 4.5) Z.tear(e, dt); return }
  if (e.big) return stepBig(e, dt);
  if (e.wait > 0) { /* the first one of all: it stops where the lamplight ends */ e.wait -= dt; Z.pose(B, 'idle', 0.8); B.mix.update(dt); p.y = groundY(p.x, p.z); e.obj.lookAt(_w.set(e.lamp.x, p.y, e.lamp.z)); if (e.burn > 0 || e.hp < e.hpMax) e.wait = 0; else return }
  if (e.snuff && snuff(e, dt)) return;
  /* run: weave a little, spread along the bow, and leap for the deck when there is room on it */
  const slot = Z.list().filter(o => o !== e && o.kind === 'raider' && !o.dying && (o.state === 'ledge' || o.state === 'hop')), full = slot.length >= 2 || DECK.busy, stop = full ? Math.min(-27, Z.inView(p.x)) : -20.5, far = clamp((-p.z - 30) / 30, 0, 1), tx = e.lane * (full ? 7 + e.wv * 1.7 : 4.5 + (e.wv % 1) * 2.5) + Math.sin(e.t * 1.3 + e.wv) * 3 * far;
  const k = pace(e, dt); if (e.dying) return; const go = p.z < stop - 0.3; if (go) p.z = Math.min(stop, p.z + e.sp * k * dt); const dx = tx - p.x, near = clamp(1 - (-p.z - 22) / 90, 0.12, 1); p.x += Math.sign(dx) * Math.min(Math.abs(dx), e.sp * 0.8 * near * dt); p.y = groundY(p.x, p.z);
  Z.pose(B, go || Math.abs(dx) > 1 ? 'run' : 'shoot', go ? stride(e) * (0.4 + 0.6 * k) : 0.9); e.lag = (e.lag || 0) + dt; if (p.z > -85 || (e.sk = !e.sk)) { B.mix.update(e.lag); e.lag = 0 } /* far off, every other frame is enough */
  e.obj.lookAt(_w.set(p.x + clamp(dx, -4, 4) * near, p.y, p.z + 8));
  if (p.z > RUNOVER.z && Math.abs(p.x) < RUNOVER.w) { Z.damage(e, 999, 'crush'); RUNOVER.hit(p.x, p.z, false); return }
  if (!full && p.z >= -21) { if (slot.filter(o => Math.sign(o.pos.x) === e.lane).length > 0) e.lane *= -1; const x = e.lane * rnd(4.2, 7), y = cliffTop(x); if (y === null) return; e.state = 'hop'; e.hopT = 0; e.from = p.clone(); e.ledge = V3(x, y, -12.4); snd3('zatk1', p.x, p.y, p.z, { vol: 0.6, rate: 1.1, ref: 25 }) }
}
/* on its way to a lantern, and at it: three seconds of clawing and the light is gone. true while it is busy with that */
function snuff(e, dt) {
  const l = e.snuff, p = e.pos, B = e.W; if (!l.lit || p.z > -26) { e.snuff = null; return false }
  const k = pace(e, dt); if (e.dying) return true; const tx = l.x + e.lane * 2.4, tz = l.z + 1.8, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), at = d < 1.4; p.y = groundY(p.x, p.z);
  if (!at) { const s = Math.min(d, e.sp * k * dt) / d; p.x += dx * s; p.z += dz * s; Z.pose(B, 'run', stride(e) * (0.4 + 0.6 * k)); e.obj.lookAt(_w.set(tx, p.y, tz + 0.01)) }
  else { if (!e.snT) { e.snT = 0; Z.call(STAGE.side.up) } e.snT += dt; Z.pose(B, 'shoot', 1.1, 0.12); e.obj.lookAt(_w.set(l.x, p.y, l.z)); /* the light gutters */ if (every(0.4)) { FX.lamp.add({ x: l.x, y: gy(l.x, l.z) + LANT.H, z: l.z + 1.4, life: 0.07, s0: 16, s1: 9, c: [1, 0.3, 0.1], a0: 0.9, a1: 0.2 }); if (every(3)) snd3(one('zatk'), p.x, p.y + 3, p.z, { vol: 0.5, rate: rnd(0.9, 1.1), ref: 40 }) }
    if (e.snT > 3) { douse(l); Z.call(STAGE.side.lost); e.snuff = null } }
  B.mix.update(dt); return true;
}
/* truck height: it stands back among the graves, tears a tombstone out of the ground and throws it. The stone can be shot out of the air, and enough hits make it drop the stone */
function stepBig(e, dt) {
  const p = e.pos, B = e.W, k = pace(e, dt); if (e.dying) return; p.y = groundY(p.x, p.z); e.obj.lookAt(_w.set(p.x * 0.4, p.y, 0));
  if (p.z > RUNOVER.z && Math.abs(p.x) < RUNOVER.w + 2) { Z.damage(e, 999, 'crush'); RUNOVER.hit(p.x, p.z, true); return }
  if (e.rock) { e.th += dt; const u = Math.min(1, e.th / 1.5), q = u * u * (3 - 2 * u); Z.pose(B, 'shoot', 0.8, 0.2); e.rock.position.set(p.x * (1 - 0.02 * q), p.y - 2 + 15.5 * q, p.z + 3); e.rock.rotation.x = Math.sin(e.th * 9) * 0.08; if (u < 0.35 && every(0.4)) dirt(p.x, p.y, p.z + 3, 2, 6);
    if (e.hp < e.th0 - 9) { drop(e); snd3('debris2', p.x, p.y, p.z, { vol: 0.9, rate: 0.7, ref: 70 }); dirt(p.x, p.y, p.z + 3, 8, 8); shake(0.1); e.cd = rnd(3, 4.5); Z.call('Stone Dropped') }
    else if (u >= 1) { const r = e.rock; e.rock = null; S.remove(r); Z.hurl(r.position.clone(), r, 6); e.cd = rnd(4.5, 6.5); snd3('zatk2', p.x, p.y + 9, p.z, { vol: 1, rate: 0.55, ref: 90 }) } }
  else if (p.z < e.stand - 0.5) { p.z = Math.min(e.stand, p.z + e.sp * k * dt); Z.pose(B, 'walk', 0.55 * k + 0.1) }
  else { Z.pose(B, 'idle', 0.7); e.cd -= dt * k; if (e.cd <= 0 && TOMB.list.length) { e.rock = tomb(6.2); S.add(e.rock); e.th = 0; e.th0 = e.hp } }
  B.mix.update(dt);
}
/* nothing may be left hanging in the air when it dies or the run starts over */
function drop(e) { if (e.rock) { S.remove(e.rock); e.rock = null } }
export function dropAll() { for (const e of Z.list()) if (e.rock) drop(e) }
/* a shell throws the bodies near it; a direct hit drops them where they stand */
export function killZombie(e, src) {
  const p = e.pos, up = e.state === 'ledge' || e.state === 'hop'; drop(e); Z.pose(e.W, 'fall', e.big ? 0.9 : 1.7, 0.05); snd3(one('zdie'), p.x, p.y + 3, p.z, { vol: e.big ? 1 : 0.6, rate: e.big ? 0.55 : e.spider ? 1.7 : rnd(0.9, 1.12), ref: e.big ? 90 : 34 });
  if (e.big) { e.fv = V3(0, 1, -3); shake(0.15) } else if (up) e.fv = V3(rnd(-3, 3) + Math.sign(p.x) * 5, rnd(5, 8), rnd(-17, -12)); else if (src === 'chain' || src === 'special') { const a = rnd(0, 6.28); e.fv = V3(Math.cos(a) * rnd(5, 11), rnd(9, 16), Math.sin(a) * rnd(4, 8) - 5) } else e.fv = V3(0, 3, -6);
  if (e.state === 'dig') { e.fv = null; e.down = 0 } /* shot while still half in the ground: it sinks back from where it is */
  for (let i = 0; i < 3; i++) FX.puff.add({ x: p.x + rnd(-0.6, 0.6), y: p.y + 3 + rnd(-1, 1), z: p.z + 0.6, vx: rnd(-3, 3), vy: rnd(0, 3), vz: rnd(-4, 1), life: rnd(0.4, 0.7), s0: 0.8, s1: 2.6, c: [0.24, 0.06, 0.05], a0: 0.75, a1: 0, drag: 2 });
}
/* down, still for a moment, then the ground takes it back */
export function meltZombie(e, dt) {
  const p = e.pos; if (!e.spider) e.W.mix.update(dt); else { /* over on its back, legs folding */ e.flip = Math.min(1, (e.flip || 0) + dt * 2.6); e.inner.rotation.z = e.flip * 3.1; e.inner.position.y = Math.sin(e.flip * 1.57) * 1.6; e.inner.scale.x = e.scale * (1 - 0.28 * e.flip) }
  if (e.fv) { e.fv.y -= 34 * dt; p.addScaledVector(e.fv, dt); const g = groundY(p.x, p.z); if (e.fv.y < 0 && p.y <= g) { p.y = g; e.fv = null; e.down = 0; dirt(p.x, g, p.z, 3, 2.5) } e.obj.position.copy(p); return }
  e.down += dt; if (e.down > 0.9) { e.sinkY = (e.sinkY || 0) + dt * (e.big ? 2.2 : 1.5); if (every(0.2)) FX.puff.add({ x: p.x + rnd(-2, 2), y: p.y + 0.2, z: p.z + rnd(-1, 1), vx: rnd(-0.6, 0.6), vy: rnd(0.4, 1.2), vz: rnd(-0.5, 0.5), life: 1.1, s0: 1, s1: 3, c: [0.3, 0.27, 0.24], a0: 0.4, a1: 0, drag: 1 }) }
  if ((e.sinkY || 0) > (e.big ? 5.5 : e.spider ? 3.4 : 2.6)) e.gone = true; /* stepEnemies draws it sunk by sinkY */
}

/* ---------- lanterns: the dead slow down in their light. Shoot one and it flares: what stands close burns up, what stands near burns and staggers. It lights again after a while ---------- */
export const LANT = { list: [], show: () => { }, H: 10.5 }; const FLARE = 10, NEAR = 21, LIT = 9; ROLL.hooks.push((dz, jump) => { for (const l of LANT.list) { l.z += dz; if (jump) relight(l) } });
function relight(l) { l.lit = true; l.out = false; l.t = 0; l.safe = 0; LANT.show(l.i, true) }
/* put out by the dead (or dark from the start): it stays dark until you shoot it */
export function douse(l) { if (l.out) return; l.lit = false; l.out = true; LANT.show(l.i, false); const y = gy(l.x, l.z) + LANT.H; snd3('hatch', l.x, y, l.z, { vol: 0.7, rate: 0.6, ref: 60 }); for (let i = 0; i < 5; i++) FX.puff.add({ x: l.x, y, z: l.z + 1, vx: rnd(-1, 1), vy: rnd(1, 3), vz: rnd(-1, 1), life: rnd(1, 1.8), s0: 1, s1: 4, c: [0.4, 0.38, 0.36], a0: 0.6, a1: 0, drag: 1 }) }
function kindle(l) { relight(l); l.safe = 1.5; /* fresh light: the next shells do not set it off */ const y = gy(l.x, l.z) + LANT.H; flash(l.x, y - 3, l.z + 2, 7, 0.4, 0xffa040, 80); FX.lamp.add({ x: l.x, y, z: l.z + 1.5, vx: 0, vy: 0, vz: 0, r: 0, life: 0.7, s0: 34, s1: 14, c: [1, 0.75, 0.42], a0: 1, a1: 0 }); snd3('flak2', l.x, y, l.z, { vol: 0.5, rate: 1.4, ref: 60 }); if (LANT.saved) LANT.saved(l); return true }
/* a lit lantern somewhere ahead that nobody is after yet */
export function prey() { const l = LANT.list.filter(q => q.lit && q.z > -112 && q.z < -34 && !Z.list().some(e => e.snuff === q && !e.dying)); return l.length ? l[(Math.random() * l.length) | 0] : null }
export const lampsOut = () => LANT.list.filter(l => l.out).length;
/* the last boss is down: the hill answers. Dark lanterns catch again one by one, then lamps nobody knew were there, further and further up */
const HILL = { t: -1, l: [] };
export function hillLit() { HILL.t = 0; HILL.l = LANT.list.filter(l => !l.lit).map((l, i) => ({ at: 0.5 + i * 0.16, l })); for (let i = 0; i < 16; i++) { const z = -96 - i * 15, x = Math.sin(i * 0.95 + 0.6) * (20 + i * 4.2); HILL.l.push({ at: 1 + i * 0.15, x, z, y: gy(x, z) + 6 + i * 0.9 }) } }
export function hillDark() { HILL.t = -1; HILL.l.length = 0 }
export const thick = k => { THICK.value = k };
export function hitLantern(o, d) {
  let best = null; for (const l of LANT.list) { if (!l.lit && !l.out || l.safe > 0) continue; _w.set(l.x, gy(l.x, l.z) + LANT.H, l.z + 0.6).sub(o); const t = _w.dot(d); if (t < 0) continue; const r = Math.max(2.4, t * 0.026), m = _w.lengthSq() - t * t; if (m < r * r && (!best || t < best.t)) best = { t, l } }
  return best && { t: best.t, pts: best.l.out ? 250 : 50, hurt: () => best.l.out ? kindle(best.l) : flare(best.l) };
}
function flare(l) {
  if (!l.lit || l.safe > 0) return false; l.lit = false; l.t = 9; OPEN.value.set(l.x, l.z, 30, 1); LANT.show(l.i, false); const y = gy(l.x, l.z), x = l.x, z = l.z; flash(x, y + 6, z + 2, 9, 0.5, 0xffa040, 170); shake(0.22); snd3('flak2', x, y + 6, z, { vol: 0.9, rate: 0.62, ref: 70 }); snd3('boomclose2', x, y, z, { vol: 0.5, rate: 0.8, ref: 60 });
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rnd(-0.1, 0.1), v = rnd(9, 17); FX.fire.add({ x: x + Math.cos(a) * 1.5, y: y + rnd(0.8, 2.4), z: z + Math.sin(a) * 1.5, vx: Math.cos(a) * v, vy: rnd(0.5, 4), vz: Math.sin(a) * v, life: rnd(0.6, 1.15), s0: 2.4, s1: 5.2, c: [1, 0.58, 0.2], a0: 1, a1: 0, drag: 1.5 }) }
  for (let i = 0; i < 8; i++) FX.fire.add({ x: x + rnd(-0.8, 0.8), y: y + LANT.H - i * 1.2, z: z + 0.8, vx: rnd(-2, 2), vy: rnd(2, 6), vz: rnd(-1, 3), life: rnd(0.4, 0.8), s0: 3, s1: 5, c: [1, 0.66, 0.28], a0: 1, a1: 0, drag: 1 }); FX.scorch.add(x, z, 9);
  for (const e of Z.list()) { if (e.kind !== 'raider' || !e.alive || e.dying) continue; const q = Math.hypot(e.pos.x - x, e.pos.z - z); if (q < FLARE) Z.damage(e, e.big ? 14 : 99, 'chain'); else if (q < NEAR) { e.burn = 3.4; e.slow = 3.4 } }
  return true;
}
function stepLanterns(dt) { OPEN.value.w = Math.max(0, OPEN.value.w - dt / 4.5);
  if (HILL.t >= 0) { HILL.t += dt; for (const h of HILL.l) { const a = HILL.t - h.at; if (a < 0) continue; if (h.l) { if (!h.on) { h.on = 1; relight(h.l) } continue } if (!h.on) { h.on = 1; snd3('flak2', h.x, h.y, h.z, { vol: 0.25, rate: 1.5, ref: 90 }) } const k = 1 + 2 * Math.exp(-a * 5), s = 11 * k; FX.lamp.add({ x: h.x, y: h.y, z: h.z, r: 0, life: 0.02, s0: s, s1: s, c: [1, 0.72, 0.36], a0: 0.95, a1: 0.95 }) } }
  for (const l of LANT.list) { if (l.safe > 0) l.safe -= dt; if (l.lit || l.out) continue; l.t -= dt; if (l.t <= 0) relight(l); else if (l.t < 1.2 && every(0.3)) FX.lamp.add({ x: l.x, y: gy(l.x, l.z) + LANT.H, z: l.z + 1, life: 0.07, s0: 3, s1: 3, c: [1, 0.7, 0.36], a0: 0.7, a1: 0.7 }) } }
/* how fast it can go: burning, or wading through lamplight */
function pace(e, dt) {
  if (e.burn > 0) { e.burn -= dt; if (every(0.75)) FX.fire.add({ x: e.pos.x + rnd(-0.7, 0.7), y: e.pos.y + rnd(1, 4.2), z: e.pos.z + rnd(-0.4, 0.6), vx: 0, vy: rnd(2, 5), vz: 0, life: rnd(0.3, 0.55), s0: 1.7, s1: 0.5, c: [1, 0.55, 0.2], a0: 1, a1: 0 }); /* straight off its health: damage() would jolt the body every frame */ e.hp -= dt; if (e.hp <= 0) { Z.damage(e, 1, 'burn'); return 0 } }
  if (e.slow > 0) { e.slow -= dt; return 0.35 } for (const l of LANT.list) if (l.lit && Math.abs(l.x - e.pos.x) < LIT && Math.abs(l.z - e.pos.z) < LIT) return 0.55; return 1;
}
