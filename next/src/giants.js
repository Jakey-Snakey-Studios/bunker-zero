// The giants: monsters and androids that rise behind the horizon and fill it. Their bodies are posed every frame (no clips):
// the spine sways and leans, the head follows the bunker, and both arms reach real points on the ground. A hand lifts, glows and
// slams (a shockwave runs at the bunker), the face fires the heavy beam. Break both hands and the face and the heart is exposed.
import { THREE, S, ROLL, LITE, rnd, clamp, shake, slowMo, every } from './core.js';
import { GL, groundY } from './world.js';
import { FX, explosion, bigBlast, flash, later, SCREEN, heavy } from './fx.js';
import { E } from './enemies.js';
import { burst, splash, rubbleBurst } from './debris.js';
import { snd, snd3 } from './audio.js';
import { UFO, ICE, CITY, DRY, STAGE } from './stage.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = V3(), _r = V3(), _s = V3(), _t = V3(), UP = V3(0, 1, 0);
const RIGS = {
  meshy: { spine: ['Spine02', 'Spine01', 'Spine'], neck: 'neck', head: 'Head', L: ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'], R: ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'], hips: 'Hips', tip: 0.07 },
  mixamo: { spine: ['mixamorigSpine', 'mixamorigSpine1', 'mixamorigSpine2'], neck: 'mixamorigNeck', head: 'mixamorigHead', L: ['mixamorigLeftShoulder', 'mixamorigLeftArm', 'mixamorigLeftForeArm', 'mixamorigLeftHand'], R: ['mixamorigRightShoulder', 'mixamorigRightArm', 'mixamorigRightForeArm', 'mixamorigRightHand'], hips: 'mixamorigHips', tip: 0.06 },
  insect: { spine: ['Spine_44', 'Torso_43'], neck: 'Neck_10', head: 'Head_9', L: ['Shoulderl_14', 'Bicepl_13', 'Forearml_12', 'Clawl_11'], R: ['Shoulderr_24', 'Bicepr_23', 'Forearmr_22', 'Clawr_21'], hips: 'Pelvis_72', tip: 0.1 },
};
/* h: full height in metres. sink: how much of it is below the horizon. wide/fwd: where the hands rest. lean: how far it bends over the field */
export async function loadGiant(b) {
  const src = (await GL.loadAsync('assets/models/' + b.file + '.glb')).scene, root = new THREE.Group(); root.add(src); if (b.turn) src.rotation.y = b.turn; src.updateMatrixWorld(true);
  let mesh = []; src.traverse(o => { if (o.isSkinnedMesh) mesh.push(o); else if (o.isMesh) o.visible = false }); const box = new THREE.Box3(), v = V3(); for (const m of mesh) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 7) { v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); box.expandByPoint(v.applyMatrix4(m.matrixWorld)) } }
  const k = b.h / (box.max.y - box.min.y), c = box.getCenter(V3()); const fit = new THREE.Group(); fit.add(src); fit.scale.setScalar(k); fit.position.set(-c.x * k, -box.min.y * k, -c.z * k); root.add(fit); root.updateMatrixWorld(true);
  const R0 = RIGS[b.rig], bone = n => { let r = null; src.traverse(o => { if (o.name === n) r = o }); if (!r) throw Error('giant ' + b.file + ': no bone ' + n); return r }, rig = { spine: R0.spine.map(bone), neck: bone(R0.neck), head: bone(R0.head), L: R0.L.map(bone), R: R0.R.map(bone), hips: bone(R0.hips) };
  rig.all = [...rig.spine, rig.neck, rig.head, ...rig.L, ...rig.R]; rig.rest = rig.all.map(o => o.quaternion.clone());
  const wp = o => o.getWorldPosition(V3()); rig.len = { a: wp(rig.L[1]).distanceTo(wp(rig.L[2])), b: wp(rig.L[2]).distanceTo(wp(rig.L[3])) }; rig.tip = (b.tip ?? R0.tip) * b.h;
  /* face and heart sit on the skin: a ray from the front finds it, then it rides on the bone */
  const rc = new THREE.Raycaster(), on = (o, dy) => { const p = wp(o); p.y += dy * b.h; rc.set(V3(p.x, p.y, b.h * 2), V3(0, 0, -1)); let hit = null; for (const m of mesh) { m.computeBoundingSphere(); const h = rc.intersectObject(m, false)[0]; if (h && (!hit || h.distance < hit.distance)) hit = h } const w = hit ? hit.point.clone() : p.add(V3(0, 0, b.h * 0.08)); w.z += b.h * 0.012; return { o, l: o.worldToLocal(w) } };
  rig.face = on(rig.head, b.faceY ?? 0.035); rig.heart = on(rig.spine[rig.spine.length - 1], b.heartY ?? 0.02); rig.k = k;
  for (const m of mesh) { m.castShadow = m.receiveShadow = false; m.frustumCulled = false; m.geometry.computeBoundingBox(); const z = m.geometry.boundingBox.getSize(V3()); b.unit = Math.max(z.x, z.y, z.z); skin(m, b) }
  b.root = root; b.rigged = rig; b.bound = b.h * 1.3; b.spheres = [];
}
/* skin at this size needs detail the picture does not hold: fine grain worked out on the body, a rim of stage light so the outline reads against the sky, and hot cracks for the ones that glow */
function skin(m, b) {
  const t = m.material = m.material.clone(); t.envMapIntensity = b.env ?? 0.9; t.side = THREE.DoubleSide; if (b.tint) t.color.setRGB(...b.tint); if (b.metal !== undefined) t.metalness = b.metal; if (b.lit) { t.emissiveMap = t.map; t.emissive = new THREE.Color(...b.lit) }
  const rim = b.rimC || (ICE ? [0.3, 0.75, 0.75] : UFO ? [0.15, 0.7, 0.75] : CITY ? [1, 0.42, 0.14] : [1, 0.5, 0.25]), f = (n => 'vec3(' + n.map(x => x.toFixed(3)).join(',') + ')'), gs = LITE ? 0 : b.grain ?? 1;
  t.onBeforeCompile = sh => { sh.uniforms.uHurt = b.hurt; sh.vertexShader = 'varying vec3 vG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = position * ' + (60 / b.unit).toFixed(4) + ';');
    sh.fragmentShader = 'uniform float uHurt; varying vec3 vG; float g1(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } float gn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(g1(i), g1(i+vec3(1,0,0)), f.x), mix(g1(i+vec3(0,1,0)), g1(i+vec3(1,1,0)), f.x), f.y), mix(mix(g1(i+vec3(0,0,1)), g1(i+vec3(1,0,1)), f.x), mix(g1(i+vec3(0,1,1)), g1(i+vec3(1,1,1)), f.x), f.y), f.z); }\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n float gA = .5, gB = .5, gC = .5;' + (gs ? ' gA = gn(vG * .7); gB = gn(vG * 2.1); gC = mix(gn(vG * 5.3), .5, clamp(length(fwidth(vG)) * 5.3, 0., 1.));' : '') + ' diffuseColor.rgb *= mix(1., .6 + .42 * gA + .24 * gB + .2 * gC, ' + (0.75 * gs).toFixed(2) + ');')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n vec3 gN = normal; { float h = gB * .8 + gC * .4; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2) * ' + (0.55 * gs).toFixed(2) + '); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float fr = pow(1. - clamp(abs(dot(gN, normalize(vViewPosition))), 0., 1.), 4.5); totalEmissiveRadiance += ' + f(rim) + ' * fr * ' + (b.rimK ?? 0.55).toFixed(2) + '; float cr = smoothstep(.035, .0, abs(gn(vG * 1.1 + 7.) - .5)) * smoothstep(.45, .7, gn(vG * .45)); totalEmissiveRadiance += ' + f(STAGE.shipHot) + ' * cr * uHurt * 1.6; }') }; t.customProgramCacheKey = () => 'giant' + b.file;
}
/* turn a bone so the line to its child points along dir (world), by the smallest turn */
function point(bone, child, to) { bone.getWorldPosition(_p); child.getWorldPosition(_r).sub(_p).normalize(); _s.copy(to).sub(_p).normalize(); _q.setFromUnitVectors(_r, _s); turn(bone, _q) }
function turn(bone, qw) { bone.parent.getWorldQuaternion(_q2); bone.quaternion.premultiply(_q2.clone().invert().multiply(qw).multiply(_q2)); bone.updateMatrixWorld(true) }
function reach(rig, side, target, pole) {
  const [, a, f, h] = rig[side], { a: la, b: lb } = rig.len; a.getWorldPosition(_p); const S0 = _p.clone(), d = target.clone().sub(S0), L = clamp(d.length(), Math.abs(la - lb) * 1.05, (la + lb) * 0.985); d.normalize();
  const x = (la * la - lb * lb + L * L) / (2 * L), y = Math.sqrt(Math.max(0, la * la - x * x)), n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), elbow = S0.clone().addScaledVector(d, x).addScaledVector(n, y);
  point(a, f, elbow); point(f, h, S0.clone().addScaledVector(d, L));
}
export function makeGiant(i, b, hpK, kind) {
  const e = { kind: 'boss', b, giant: true, k: Object.assign({}, kind, { spheres: [], bound: b.bound }), hp: b.hp * hpK, hpMax: b.hp * hpK, alive: true, dying: false, t: 0, vis: 9, pos: V3(0, b.h - b.sink - b.h * 0.3, b.z), vel: V3(), spin: V3(), obj: new THREE.Group(), inner: new THREE.Group(), state: 'in', guns: [], next: 1.2, seq: 0, yaw: 0, rise: 0, roar: 0, up: { L: 0, R: 0 }, limp: { L: 0, R: 0 }, grab: { L: 0, R: 0 }, near: 0, look: V3(0, 10, 0), lean: 0, dy: 0 };
  e.obj.add(e.inner); e.inner.add(b.root); b.hurt.value = 0; b.rigged.all.forEach(o => o.scale.setScalar(1));
  const r = b.h * 0.05; for (const [n, at, hp] of [[0, 'L', 150], [1, 'R', 150], [2, 'face', 190]]) e.guns.push({ n, at, s: [0, 0, 0, at === 'face' ? r * 0.95 : r * 1.15], hp: hp * hpK, hpMax: hp * hpK, open: true, dead: false, st: 'idle', t: 0, g: { visible: true } });
  e.guns.push({ n: 9, at: 'heart', core: true, s: [0, 0, 0, r * 1.15], hp: 1e9, hpMax: 1e9, open: false, dead: false, st: 'idle', t: 0, g: { visible: true } });
  S.add(e.obj); pose(e, 0); return e;
}
const sideX = s => s === 'L' ? 1 : -1; /* it faces the bunker, so its left hand is on the right of the screen */
/* the body for this instant. e.rise 0..1 climbs up from under the horizon */
function pose(e, dt) {
  const b = e.b, g = b.rigged, t = e.t, hurt = 1 - e.hp / e.hpMax, rise = e.rise * e.rise * (3 - 2 * e.rise), base = -b.sink - (1 - rise) * (b.h - b.sink) * 1.08 - e.dy, tw = Math.sin(t * 0.33) * 0.07, br = Math.sin(t * 0.8) * 0.018;
  e.obj.position.copy(e.pos); b.root.position.set(Math.sin(t * 0.21) * b.h * 0.018 - e.pos.x, base - e.pos.y, e.near * b.h * 0.37); b.root.rotation.set(0, 0, 0); g.all.forEach((o, i) => o.quaternion.copy(g.rest[i])); e.obj.updateMatrixWorld(true);
  const raised = Math.max(e.up.L, e.up.R), ls = e.up.L - e.up.R, lean = b.lean + br - raised * 0.12 - e.roar * 0.22 + e.lean; for (const o of g.spine) { turn(o, _q.setFromAxisAngle(_t.set(1, 0, 0), lean / g.spine.length)); turn(o, _q.setFromAxisAngle(UP, (tw - ls * 0.28) / g.spine.length)); turn(o, _q.setFromAxisAngle(_t.set(0, 0, 1), (Math.sin(t * 0.27) * 0.04 - ls * 0.06) / g.spine.length)) }
  /* the head stays on the bunker whatever the body does; it snaps back for a roar and shudders when hurt */
  g.head.getWorldPosition(_r); const pit = Math.atan2(_r.y - 12, -_r.z) * 0.55, dir = Math.atan2(-_r.x, -_r.z) * -0.7, hx = (b.headX || 0) - lean * 0.8 + pit - e.roar * 0.5 + Math.sin(t * 0.6) * 0.03 + (e.jolt || 0) * -0.12, hy = dir + Math.sin(t * 0.43) * 0.13; for (const o of [g.neck, g.head]) { turn(o, _q.setFromAxisAngle(_t.set(1, 0, 0), hx / 2)); turn(o, _q.setFromAxisAngle(UP, hy / 2)) }
  /* planted hands hold still in the world while the shoulders move over them: that is what gives it weight */
  for (const s of ['L', 'R']) { const x = sideX(s), u = e.up[s], gz = b.z + b.fwd * b.h, gx = x * b.wide * b.h, plant = _handP.set(gx, Math.max(0, groundY(gx, gz)) + g.tip * 0.75, gz); plant.y -= (1 - rise) * b.h * 0.5 + e.dy; const top = V3(x * b.wide * b.h * 0.8, (b.h - b.sink) * 1.02, b.z + b.h * 0.26);
    const h = plant.clone().lerp(top, u); h.z += Math.sin(u * Math.PI) * b.h * 0.08; if (e.limp[s]) h.lerp(V3(x * b.wide * b.h * 0.72, -b.h * 0.1, b.z + b.h * 0.1), e.limp[s]); if (e.grab[s] > 0) { const k = e.grab[s], q = V3(x * 9.5, 13 + Math.sin(k * Math.PI) * 26, -27); h.lerp(q, k * k * (3 - 2 * k)) } reach(g, s, h, V3(x * 0.75, 0.55, -0.55)) }
  /* hit shape: spheres strung along the bones */
  const sp = e.k.spheres; sp.length = 0; const at = o => o.getWorldPosition(V3()), W = (p, r) => sp.push([p.x - e.pos.x, p.y - e.pos.y, p.z - e.pos.z, r * b.h]); const hd = at(g.head), ch = at(g.spine[g.spine.length - 1]), hp = at(g.hips); W(hd.clone().add(V3(0, b.h * 0.03, 0)), 0.085); W(ch, 0.14); W(ch.clone().lerp(hp, 0.5), 0.13); W(ch.clone().lerp(hd, 0.45), 0.1);
  for (const s of ['L', 'R']) { const [, a, f, h] = g[s].map(at); W(a, 0.085); W(a.clone().lerp(f, 0.5), 0.06); W(f, 0.06); W(f.clone().lerp(h, 0.5), 0.055); W(h, 0.07) }
  for (const q of e.guns) { const p = q.at === 'face' ? _p.copy(g.face.l).applyMatrix4(g.face.o.matrixWorld) : q.at === 'heart' ? (_p.copy(g.heart.l).applyMatrix4(g.heart.o.matrixWorld), _p.y = Math.max(_p.y, e.dying ? -99 : 14 * rise), _p) : (g[q.at][3].getWorldPosition(_p), _p.y += g.tip * 0.1, _p.z += g.tip * 0.5, _p); q.s[0] = p.x - e.pos.x; q.s[1] = p.y - e.pos.y; q.s[2] = p.z - e.pos.z }
}
const _handP = V3(), at = (e, g, o = V3()) => o.set(g.s[0] + e.pos.x, g.s[1] + e.pos.y, g.s[2] + e.pos.z);
const voice = (e, vol = 1, rate = 1) => { snd(e.b.android ? 'ghorn' : e.b.voice || 'groar', { vol: vol * 0.95, rate }); snd('subdrop', { vol: 0.5 * vol, rate: 0.7 }) };
/* the ground gives way round the body: spray at sea, dust and broken ground on land */
function churn(e, k) { const b = e.b, w = b.h * 0.3; if (every(0.5 * k)) { const a = rnd(-1, 1), x = a * w, z = b.z + Math.sqrt(1 - a * a) * w * 0.55; FX.smoke.add({ x, y: 2, z, vx: a * 8, vy: rnd(5, 13) * k, vz: rnd(3, 9), life: rnd(2.2, 3.8), s0: 13, s1: 38, c: DRY ? (STAGE.dust || [0.6, 0.5, 0.45]).map(v => v * (CITY ? 0.75 : 0.95)) : [0.85, 0.78, 0.78], a0: 0.42, a1: 0, drag: 0.5 }) }
  if (!DRY && every(0.12 * k)) splash(rnd(-w, w), b.z + w * 0.5, rnd(4, 8)) }
function slam(e, s, broken) {
  const b = e.b, x = sideX(s) * b.wide * b.h, z = b.z + b.fwd * b.h; e.lean = 0.1; shake(0.5); snd3('strikeslam', x, 0, z, { vol: 1, rate: 0.62, ref: 260 }); snd('subdrop', { vol: 0.7, rate: 0.6 }); bigBlast(x, Math.max(0, groundY(x, z)) + 3, z, 2.4); if (DRY) { rubbleBurst(x, 3, z, 16, { r0: 9, size: [1.2, 4], up: [14, 34], sp: [8, 26] }); FX.scorch.add(x, z, 14) } for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; DRY ? FX.smoke.add({ x: x + Math.cos(a) * 8, y: 3, z: z + Math.sin(a) * 8, vx: Math.cos(a) * 26, vy: 6, vz: Math.sin(a) * 26, life: 2.4, s0: 9, s1: 30, c: STAGE.dust, a0: 0.55, a1: 0, drag: 1.4 }) : splash(x + Math.cos(a) * 12, z + Math.sin(a) * 12, 7) }
  if (broken) return; /* the shock runs up the field and breaks on the shield */
  const N = 6; for (let i = 1; i <= N; i++) { const u = i / N; later(0.12 * i, () => { if (!e.alive) return; const px = x * (1 - u) + rnd(-3, 3), pz = z + (-15 - z) * u; if (i < N) { const y = Math.max(0, groundY(px, pz)); if (groundY(px, pz) < -0.1) splash(px, pz, 6); else { explosion(px, y, pz, 1.1 + u * 0.5, { debris: i % 2 === 0, loud: i > 3 }); if (DRY) rubbleBurst(px, y + 1, pz, 4, { size: [0.6, 1.8] }) } } else if (E.fireOK) { E.beamHit(17 * b.beamW, V3(rnd(-4, 4), 12, -6.6)); shake(0.35) } }) }
}
export function stepGiant(e, dt, H) {
  const b = e.b, play = E.fireOK; e.roar = Math.max(0, e.roar - dt * 0.55); e.lean *= Math.exp(-3 * dt); b.hurt.value += ((e.hp < e.hpMax * 0.75 ? 1 - e.hp / e.hpMax : 0) - b.hurt.value) * Math.min(1, dt * 2);
  if (e.state === 'in') { const r0 = e.rise; e.rise = Math.min(1, e.t / 5.4); churn(e, 1.8); shake(0.03 * (1 - e.rise)); if (!e.said && e.rise > 0.06) { e.said = 1; snd('collapse', { vol: 0.8, rate: 0.7 }); snd('subdrop', { vol: 0.9, rate: 0.5 }) } if (r0 < 0.97 && e.rise >= 0.97) { for (const s of ['L', 'R']) slam(e, s, true) } if (e.rise >= 1) { e.state = 'fight'; e.roar = 1; voice(e); shake(0.5) } }
  else churn(e, 0.5);
  if (e.state === 'fight' && !e.rage && e.hp < e.hpMax * 0.5) { e.rage = 1; e.roar = 1; voice(e, 1, 0.86); shake(0.4); E.call('It Is Furious') }
  for (const s of ['L', 'R']) { const g = e.guns.find(q => q.at === s); if (g.dead) { e.up[s] = Math.max(0, e.up[s] - dt * 1.4); e.limp[s] = Math.min(1, e.limp[s] + dt * 0.7) } }
  { let held = 0; for (const s of ['L', 'R']) { const g = e.guns.find(q => q.at === s), on = g.st === 'grab' && !g.dead; e.grab[s] = clamp(e.grab[s] + (on ? dt / 1.6 : -dt / 0.9), 0, 1); if (on && g.held) held = sideX(s) } e.near = Math.max(e.grab.L, e.grab.R); e.near *= e.near * (3 - 2 * e.near); ROLL.tiltTo = -held * 0.085 }
  pose(e, dt); if (e.state !== 'fight') return; if (e.fin) e.next = 9;
  const busy = e.guns.filter(g => g.st !== 'idle').length, max = e.rage ? 2 : 1; e.next -= dt; const up = e.guns.some(g => g.st === 'grab') ? [] : e.guns.filter(g => g.open && !g.dead && g.st === 'idle');
  if (play && e.next <= 0 && busy < max && up.length) { let g = up[(Math.random() * up.length) | 0]; if (up.length > 1 && g.n === e.last) g = up[(up.indexOf(g) + 1) % up.length]; e.last = g.n; e.seq++; g.st = 'wind'; g.t = 0; g.took = 0; e.next = rnd(2.1, 3.1) / b.beamW; const p = at(e, g);
    if (g.at === 'face' || g.core) { g.strike = e.seq % 4 !== 1; g.path = H.path(g.strike); snd3('bcharge', p.x, p.y, p.z, { vol: 1, rate: 0.6, ref: 260 }); e.roar = Math.max(e.roar, 0.35) } else { if (e.seq % 4 === 2 && !busy) { g.st = 'grab'; g.held = false; voice(e, 0.8, 0.9); E.call('It Is Reaching For Us') } snd3('whoosh', p.x, p.y, p.z, { vol: 0.9, rate: 0.45, ref: 240 }) } }
  for (const g of e.guns) { if (g.dead) { if (every(0.22) && !g.core) { const p = at(e, g, _t); FX.smoke.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-1, 1), vy: 6, vz: 0, life: 2.4, s0: 5, s1: 17, c: [1.2, 0.85, 0.75], a0: 0.45, a1: 0, drag: 0.5 }); FX.fire.add({ x: p.x + rnd(-3, 3), y: p.y + rnd(-3, 3), z: p.z + 2, vx: 0, vy: 5, vz: 0, life: 0.45, s0: 6, s1: 2, c: [1, 0.55, 0.22], a0: 0.9, a1: 0 }) } continue } if (!g.open) continue; g.t += dt;
    const m = at(e, g), R0 = g.s[3];
    if (g.st === 'idle') { const s = R0 * (1.15 + 0.3 * Math.sin(e.t * 5 + g.n * 1.6)); FX.glow.add({ x: m.x, y: m.y, z: m.z + 2, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.75, a1: 0.75 }); if (g.at === 'L' || g.at === 'R') e.up[g.at] = Math.max(0, e.up[g.at] - dt * 0.8); continue }
    if (g.st === 'grab') { /* it lunges in, clamps a hand on the bow and leans on it: shoot the hand until it lets go */
      const s = R0 * (1 - 0.62 * e.near) * (1 + 0.2 * Math.sin(e.t * 18)), z = Math.min(m.z + 6, -13); FX.glow.add({ x: m.x, y: m.y, z, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.7, a1: 0.7 });
      if (!g.held && e.grab[g.at] >= 1) { g.held = true; g.t = 0; g.took = 0; g.hitT = 0.5; shake(0.9); snd('clunk', { vol: 1, rate: 0.7 }); snd('crush', { vol: 0.9, rate: 0.7 }); snd('subdrop', { vol: 0.7 }); E.call('It Has The Tank') }
      if (g.held) { g.hitT -= dt; if (g.hitT <= 0) { g.hitT += 0.5; if (E.fireOK) E.beamHit(6 * b.beamW, V3(sideX(g.at) * 5, 13, -6)); snd('crush', { vol: 0.35, rate: rnd(0.8, 1.1) }); shake(0.16); for (let i = 0; i < 8; i++) FX.lines.add({ p: [sideX(g.at) * rnd(5, 12), rnd(9, 12), rnd(-19, -14)], v: [rnd(-9, 9), rnd(4, 14), rnd(-2, 9)], len: 0.3, grav: 18, life: rnd(0.4, 0.8), w: 0.09, c: [1, 0.7, 0.3] }) }
        if (g.t > 5) { g.st = 'idle'; g.t = 0; g.held = false; shake(1); snd('strikeslam', { vol: 0.9, rate: 0.7 }); if (E.fireOK) E.beamHit(24 * b.beamW, V3(0, 13, -6.6)); E.call('Thrown Clear') } }
      continue }
    if (g.at === 'L' || g.at === 'R') { /* lift, hang, drop */
      if (g.st === 'wind') { const k = Math.min(1, g.t / 1.5); e.up[g.at] = k * k * (3 - 2 * k); const s = R0 * (1.3 + 1.7 * k + 0.25 * Math.sin(e.t * 22)); FX.glow.add({ x: m.x, y: m.y, z: m.z + 3, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.95, a1: 0.95 }); FX.glow.add({ x: m.x, y: m.y, z: m.z + 3, life: 0.02, s0: s * 0.4, s1: s * 0.4, c: [1, 0.8, 0.6], a0: 1, a1: 1 }); if (g.t >= 2.5 / (e.rage ? 1.2 : 1)) { g.st = 'fire'; g.t = 0; snd3('whoosh', m.x, m.y, m.z, { vol: 1, rate: 0.6, ref: 260 }) } }
      else { const k = Math.min(1, g.t / 0.34); e.up[g.at] = 1 - k * k * k; if (k >= 1) { slam(e, g.at); g.st = 'idle'; g.t = 0 } } continue }
    if (g.st === 'wind') { const k = g.t / 1.9, s = R0 * (0.8 + 2.2 * k); FX.glow.add({ x: m.x, y: m.y, z: m.z + 3, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.95, a1: 0.95 }); FX.glow.add({ x: m.x, y: m.y, z: m.z + 3, life: 0.02, s0: s * 0.42, s1: s * 0.42, c: [1, 0.8, 0.6], a0: 1, a1: 1 });
      if (every(0.7)) { const a = rnd(0, 6.28), r = R0 * 4, q = V3(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, m.z + 6); FX.lines.add({ p: [q.x, q.y, q.z], v: [(m.x - q.x) * 2.6, (m.y - q.y) * 2.6, 0], len: 0.12, grav: 0, life: 0.36, w: 0.5, c: STAGE.shipHot }) }
      const t = g.path(0), gy = t.y || Math.max(0, groundY(t.x, t.z)); FX.lines.add({ A: [m.x, m.y, m.z], B: [t.x, gy, t.z], life: 0.06, w: 0.45, c: STAGE.ship, a: 0.35 + 0.5 * k }); if (k >= 1) { g.st = 'fire'; g.t = 0; g.hitT = 0; g.dur = g.strike ? 2.4 : 2; e.roar = 0.6; snd3('beamfire', m.x, m.y, m.z, { vol: 1, rate: 0.5, ref: 300 }); voice(e, 0.55, 1.1); shake(0.25) } }
    else { const u = Math.min(1, g.t / g.dur), t = g.path(u).clone(), onS = t.y > 0, y = onS ? t.y : Math.max(0, groundY(t.x, t.z)), w = b.beamW;
      heavy({ A: m, B: V3(t.x, y, t.z), w0: 6.5 * w, w1: (onS ? 1.15 : 5) * w, col: STAGE.ship, k: Math.min(1, g.t * 7, (g.dur - g.t) * 8 + 0.05), s: 1.5 }); FX.glow.add({ x: m.x, y: m.y, z: m.z + 3, life: 0.02, s0: R0 * 3.4, s1: R0 * 3.4, c: STAGE.shipHot, a0: 1, a1: 1 }); FX.glow.add({ x: t.x, y: y + 0.5, z: t.z, life: 0.02, s0: onS ? 3 : 11, s1: onS ? 3 : 11, c: [1, 0.35, 0.12], a0: 0.9, a1: 0.9 });
      g.hitT -= dt; if (g.hitT <= 0) { g.hitT += 0.125; if (onS) { E.beamHit(2.5 * w, t); shake(0.05) } else { shake(0.05); if (groundY(t.x, t.z) < -0.1) splash(t.x, t.z, 3); else { explosion(t.x, y, t.z, rnd(0.8, 1.2), { debris: Math.random() < 0.3, loud: Math.random() < 0.4 }); FX.scorch.add(t.x, t.z, rnd(3, 5)) } } }
      if (u >= 1) { g.st = 'idle'; g.t = 0 } } }
  e.dr = (e.dr ?? 9) - dt; if (e.dr <= 0) { e.dr = 12; H.launch(e, b.drones) }
}
/* enough damage on a raised hand or a charging face breaks the attack */
export function flinch(e, g) { g.st = 'idle'; g.t = 0; g.held = false; ROLL.tiltTo = 0; e.roar = Math.max(e.roar, 0.7); voice(e, 0.5, 1.2) }
export function breakPart(e, g) { const p = at(e, g); e.roar = 1; voice(e, 1, 1.12); bigBlast(p.x, p.y, p.z, 3); flash(p.x, p.y, p.z + 10, 9, 0.4, 0xffb060, 160); if (e.b.android) { burst('scrap', new THREE.Matrix4().compose(p, _q.identity(), _s.setScalar(1.5)), { speed: 34, up: 16, life: 5 }); if (g.at !== 'face') e.b.rigged[g.at][3].scale.setScalar(0.001) } else rubbleBurst(p.x, p.y, p.z, 14, { r0: 4, size: [0.8, 2.6], up: [6, 26], sp: [8, 26], life: [3, 5] }) }
/* it reels, burns from inside, then goes down behind the horizon it came from and takes the ground with it */
export function dieGiant(e, dt, done) {
  const b = e.b, T = 5.2; if (!e.dieT0) { e.dieT0 = 1; e.grab.L = e.grab.R = e.near = 0; ROLL.tiltTo = 0; e.roar = 1; voice(e, 1, 0.7); e.guns.forEach(g => g.st = 'idle') } e.dieT += dt; const u = e.dieT / T; b.hurt.value = 1 + u * 2; e.roar = Math.max(0, 1 - u * 1.2) + Math.sin(e.t * 26) * 0.05; for (const s of ['L', 'R']) { e.up[s] = Math.max(0, Math.sin(Math.min(1, u * 1.6) * Math.PI) * 0.7); e.limp[s] = Math.max(e.limp[s], clamp(u * 2 - 1, 0, 1)) }
  e.lean = u > 0.45 ? (u - 0.45) ** 2 * 2.4 : -u * 0.3; e.dy = u > 0.4 ? ((u - 0.4) / 0.6) ** 2.2 * (b.h - b.sink) * 1.25 : 0; pose(e, dt); churn(e, 1 + u * 2.5); shake(0.05 + 0.1 * u);
  e.bt = (e.bt || 0) - dt; if (e.bt <= 0) { e.bt = 0.22 - 0.12 * u; const s = e.k.spheres[(Math.random() * e.k.spheres.length) | 0]; if (s[1] + e.pos.y > 0) explosion(s[0] + e.pos.x, s[1] + e.pos.y, s[2] + e.pos.z + s[3] * 0.8, rnd(2, 3.8), { debris: Math.random() < 0.5, loud: Math.random() < 0.6 }) }
  if (e.dieT < T) return; for (const x of [-0.5, -0.2, 0.15, 0.45]) later(Math.abs(x) * 0.7, () => { explosion(x * b.h, 6, b.z + b.h * 0.2, 6, { debris: true }); if (DRY) rubbleBurst(x * b.h, 4, b.z + b.h * 0.22, 12, { r0: 12, size: [1.5, 5], up: [18, 46], sp: [10, 34] }); else splash(x * b.h, b.z + b.h * 0.2, 14) });
  bigBlast(0, 16, b.z + b.h * 0.2, 6); slowMo(0.35, 0.8, true); shake(1); SCREEN.flash(0.9); flash(0, 40, b.z + 60, 10, 1.2, 0xffb060, 320); snd('collapse', { vol: 1, rate: 0.6 }); snd('strikeslam', { vol: 1, rate: 0.5 }); snd('subdrop', { vol: 1, rate: 0.6 }); done();
}
