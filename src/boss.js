// The mega ships: one closes each sector. Four cannons are mounted on the hull that faces the bunker. A cannon charges
// (lock ring, thin aiming line), then fires a heavy beam that rakes the beach or walks up to the shield. Shooting a charging
// cannon breaks the beam; shooting it off takes a bite out of the ship. With all four gone the core is exposed.
import { THREE, S, ROLL, cam, EYE, rnd, clamp, damp, shake, slowMo } from './core.js';
import { GL, groundY } from './world.js';
import { FX, explosion, bigBlast, flash, flak, later, SCREEN } from './fx.js';
import { E, KIND, STEP, autoSpheres, damage, kill, stray, tankSpot } from './enemies.js';
import { register, burst, splash } from './debris.js';
import { snd, snd3, loop } from './audio.js';
import { UFO, ICE, CITY, GRAVE, STAGE } from './stage.js';
import { heavy } from './fx.js';
import { rim } from './enemies.js';
import { loadGiant, makeGiant, stepGiant, dieGiant, flinch, breakPart, rocket, hideRim } from './giants.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _a = V3(), _b = V3(), _q = new THREE.Quaternion();
/* side: which flank faces the bunker (+1: nose to the right). len in metres. hp: hull points */
export const BOSSES = GRAVE ? [
  { file: 'boss_marauder', name: 'Night Raider', len: 92, side: 1, hp: 1500, y: 40, z: -140, drones: 5, beamW: 1 },
  { giant: true, file: 'giant_demon', bend: 0.5, reach: 0.56, beast: true, name: 'Horned Demon', sprint: true, faceY: -0.02, heartY: 0.17, lit: [0.4, 0.4, 0.4], rig: 'mixamo', h: 126, z: -178, lean: 0.16, crouch: 0.12, hp: 1600, drones: 5, beamW: 1.15 },
  { giant: true, file: 'giant_bones', beast: true, name: 'Bone Colossus', burst: true, peek: 0.05, faceY: -0.01, heartY: 0.1, rimC: [0.45, 0.65, 0.9], rig: 'mixamo', h: 130, z: -178, lean: 0.16, crouch: 0.12, hp: 2300, drones: 5, beamW: 1.4, voice: 'groar2' },
] : UFO ? [
  { file: 'ufo_dome', name: 'Dome Ship', len: 84, side: 1, hp: 1500, y: 36, z: -135, drones: 5, beamW: 1, rimY: -0.13, n: 18 },
  { giant: true, file: 'giant_mantis', name: 'Desert Mantis', rig: 'insect', size: 1.02, reach: 0.74, h: 125, z: -176, lean: 0.12, burrow: true, hp: 1500, drones: 5, beamW: 1.1, tip: 0.05, voice: 'groar2' },
  { giant: true, file: 'giant_brute', beast: true, name: 'Four-Armed Titan', sprint: true, heartY: 0.11, rig: 'meshy', h: 126, z: -178, lean: 0.16, crouch: 0.12, hp: 2100, drones: 7, beamW: 1.4, lit: [0.9, 0.9, 0.9] },
] : CITY ? [
  { file: 'boss_deathrow', name: 'Night Raider', len: 88, side: 1, hp: 1500, y: 44, z: -135, drones: 5, beamW: 1 },
  { giant: true, file: 'giant_flesh', beast: true, name: 'Mutant Colossus', burst: true, peek: 0.09, heartY: 0.1, rig: 'mixamo', h: 126, z: -178, lean: 0.16, crouch: 0.12, hp: 1600, drones: 5, beamW: 1.15, faceY: 0, voice: 'groar2' },
  { giant: true, android: true, file: 'giant_storm', toe: 0.24, name: 'Mega Mech Destroyer', drop: true, rig: 'meshy', h: 134, z: -178, lean: 0.16, crouch: 0.12, hp: 2300, drones: 6, beamW: 1.4, grain: 0.6 },
] : ICE ? [
  { file: 'boss_marauder', name: 'Ice Raider', len: 92, side: 1, hp: 1500, y: 36, z: -140, drones: 5, beamW: 1 },
  { giant: true, file: 'giant_demon', bend: 0.5, reach: 0.56, beast: true, name: 'Horned Demon', burst: true, faceY: -0.02, heartY: 0.17, lit: [0.4, 0.4, 0.4], rig: 'mixamo', h: 126, z: -178, lean: 0.16, crouch: 0.12, hp: 1600, drones: 5, beamW: 1.15 },
  { giant: true, android: true, file: 'giant_hornet', bend: 1.75, name: 'Frost Android', drop: true, rig: 'meshy', h: 134, z: -178, lean: 0.16, crouch: 0.12, hp: 2300, drones: 6, beamW: 1.4, grain: 0.6, lit: [0.8, 0.8, 0.8] },
] : [
  { file: 'boss_carrier', name: 'Mega Carrier', len: 135, side: 1, hp: 1500, y: 34, z: -150, drones: 5, beamW: 1 },
  { giant: true, android: true, file: 'giant_anvil', bend: 1.25, reach: 0.6, clasp: -52, name: 'Iron Colossus', drop: true, lit: [0.4, 0.4, 0.4], rimK: 0.3, rig: 'meshy', h: 134, z: -178, lean: 0.16, crouch: 0.12, hp: 1700, drones: 4, beamW: 1.2, grain: 0.6 },
  { giant: true, file: 'giant_kaiju', bend: 0.9, reach: 0.48, beast: true, plant: true, saur: true, name: 'Leviathan', burst: true, faceY: 0, heartY: 0.11, headX: 0.3, lit: [0.45, 0.45, 0.45], rimK: 0.3, rig: 'mixamo', h: 126, z: -178, lean: 0.16, crouch: 0.12, hp: 2400, drones: 6, beamW: 1.4 },
];
export const BOSS = { cur: null, onDead: () => { }, onFin: () => { }, onMark: () => { }, onHit: () => { }, onTur: () => { }, at: null, hum: null };
KIND.boss = { hp: 400, score: 8000, size: 8, ring: 9, spheres: [], bound: 100 };
const TURN = 1.12; /* radians off head-on, so the ship shows its flank and a little nose */

export async function loadBosses() {
  const gun = (await GL.loadAsync('assets/models/' + (UFO ? 'ufo_scout' : 'cannon') + '.glb')).scene, gb = new THREE.Box3().setFromObject(gun), gs = (UFO ? 15 : 29) / (gb.max.z - gb.min.z);
  gun.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material.envMapIntensity = 0.8; if (UFO) { o.material.emissiveMap = o.material.map; o.material.emissive = new THREE.Color(1.6, 0.1, 0.9) } } });
  /* the small turrets: the same cannon with fewer triangles (on the saucer, small pods) */
  const tur = UFO ? gun : (await GL.loadAsync('assets/models/cannon_lo.glb')).scene, tb = new THREE.Box3().setFromObject(tur), ts = (UFO ? 7 : 16) / (tb.max.z - tb.min.z); if (!UFO) tur.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material.envMapIntensity = 0.8 } });
  await Promise.all(BOSSES.map(async b => { if (b.giant) { b.hurt = { value: 0 }; return loadGiant(b) }
    const m = (await GL.loadAsync('assets/models/' + b.file + '.glb')).scene; if (b.turn) m.rotation.y = b.turn; const box = new THREE.Box3().setFromObject(m), sz = box.getSize(V3()), c = box.getCenter(V3()), k = b.len / sz.z;
    m.scale.multiplyScalar(k); m.position.sub(c).multiplyScalar(k); const root = new THREE.Group(); root.add(m); root.updateMatrixWorld(true);
    m.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material.envMapIntensity = 0.9; o.material.color.multiplyScalar(b.dark || 0.92); if (UFO) { o.material.envMapIntensity = 1.7; if (/Light|Cokpit/.test(o.material.name)) { o.material.emissive = new THREE.Color(0.2, 1.4, 0.5); o.material.emissiveIntensity = 1.5 } } } });
    b.root = root; b.w = sz.x * k; b.h = sz.y * k; b.spheres = autoSpheres(root, 15, 1.05); b.bound = b.len * 0.62;
    /* mount points: rays from the bunker's side and slightly below onto the hull, in the ship's own space */
    const rc = new THREE.Raycaster(), side = b.side > 0 ? -1 : 1; b.mounts = []; rc.far = 900;
    for (const f of [-0.3, -0.1, 0.1, 0.29]) { let hit = null; for (const dy of [-0.12, 0, 0.12, -0.25, 0.25]) { const to = V3(0, b.h * dy, b.len * f); rc.set(to.clone().add(V3(side * 300, -40, 0)), V3(-side * 300, 40, 0).normalize()); hit = rc.intersectObject(root, true)[0]; if (hit) break } if (hit) b.mounts.push(hit.point.clone().add(V3(side * 7, -1, 0))) }
    { const to = V3(0, 0, 0); rc.set(V3(side * 300, 0, b.len * 0.02), V3(-side, 0, 0)); const h = rc.intersectObject(root, true)[0]; b.core = h ? h.point.clone() : to }
    b.small = []; for (let i = 0; i < 40 && b.small.length < 10; i++) { const f = -0.42 + 0.84 * ((i * 0.618) % 1), to = V3(0, b.h * [0.2, -0.2, 0.05, -0.1, 0.3][i % 5], b.len * f); rc.set(to.clone().add(V3(side * 300, -40, 0)), V3(-side * 300, 40, 0).normalize()); const h = rc.intersectObject(root, true)[0]; if (!h) continue; const p = h.point.clone().add(V3(side * 2.5, 0, 0)); if (b.mounts.some(q => q.distanceTo(p) < 8) || b.small.some(q => q.distanceTo(p) < 6.5) || b.core.distanceTo(p) < 8) continue; b.small.push(p) }
    register(b.file, root, 22, 1); b.gun = gun; b.gs = gs; b.tur = tur; b.ts = ts;
  }));
}
export function spawnBoss(i, hpK = 1) {
  const b = BOSSES[i % BOSSES.length]; if (b.giant) { const g = makeGiant(i, b, hpK, KIND.boss); E.list.push(g); BOSS.cur = g; return g }
  const e = { kind: 'boss', b, k: Object.assign({}, KIND.boss, { spheres: b.spheres, bound: b.bound }), hp: b.hp * hpK, hpMax: b.hp * hpK, alive: true, dying: false, t: 0, vis: 9, pos: V3(), vel: V3(), spin: V3(), obj: new THREE.Group(), inner: new THREE.Group(), state: 'in', guns: [], next: 0.8, seq: 0 };
  e.obj.add(e.inner); e.inner.add(b.root); e.pos.set(-b.side * 330, b.y + 60, b.z - 160); e.yaw = b.side * TURN;
  b.mounts.forEach((p, n) => { const g = new THREE.Group(); g.position.copy(p); const m = b.gun.clone(); m.scale.setScalar(b.gs * (0.9 + b.beamW * 0.2)); g.add(m); e.inner.add(g); e.guns.push({ n, g, head: m.getObjectByName('Head'), s: UFO ? [p.x, p.y, p.z, 9.5] : [p.x, p.y + 5, p.z, 10], hp: 130 * hpK, hpMax: 130 * hpK, open: true, dead: false, st: 'idle', t: 0 }) });
  e.tur = b.small.map((p, n) => { const g = new THREE.Group(), m = b.tur.clone(); g.position.copy(p); m.scale.setScalar(b.ts); g.add(m); e.inner.add(g); return { g, head: m.getObjectByName('Head'), hp: 14, dead: false, t: rnd(0.2, 2.6), n: 0, A: V3(0, 4, -20), B: V3(), p: V3() } });
  e.guns.push({ n: 9, core: true, s: [b.core.x, b.core.y, b.core.z, 9], hp: 1e9, hpMax: 1e9, open: false, dead: false, st: 'idle', t: 0 });
  S.add(e.obj); e.obj.position.copy(e.pos); E.list.push(e); BOSS.cur = e; if (!BOSS.hum) BOSS.hum = loop('rotor', 0); return e;
}
const muz = (g, out) => g.core ? out.set(g.s[0], g.s[1], g.s[2]).applyMatrix4(BOSS.cur.inner.matrixWorld) : g.head ? out.set(2.07, -51, 5.2).applyMatrix4(g.head.matrixWorld) : out.set(0, -2, -6).applyMatrix4(g.g.matrixWorld);
export function gunPos(e, g, out = V3()) { return out.set(g.s[0], g.s[1], g.s[2]).applyMatrix4(e.inner.matrixWorld) }
/* beam path: 'rake' sweeps the beach and the surf; 'strike' walks up the sand and climbs onto the shield */
function path(strike) {
  const s = Math.random() < 0.5 ? -1 : 1, x0 = s * rnd(28, 60);
  if (!strike) { const z0 = rnd(-70, -30), z1 = rnd(-60, -22); return u => _b.set(x0 - s * u * rnd(1, 1) * Math.abs(x0) * 2, 0, z0 + (z1 - z0) * u) }
  const x1 = rnd(-4, 4); return u => u < 0.55 ? _b.set(x0 + (x1 - x0) * (u / 0.55), 0, -58 + 40 * (u / 0.55)) : _b.set(x1 + Math.sin(u * 20) * 2.5, EYE - 1.2 + Math.sin(u * 13) * 1.2, -6.6);
}
STEP.boss = (e, dt) => {
  const b = e.b, play = E.fireOK; if (b.giant) return stepGiant(e, dt, { path, launch: (q, n) => BOSS.launch && BOSS.launch(q, n) });
  if (e.state === 'in') { const k = Math.min(1, e.t / 6.5), s = 1 - (1 - k) ** 3; e.pos.set(-b.side * 330 * (1 - s), b.y + 60 * (1 - s), b.z - 160 * (1 - s)); if (k >= 1) e.state = 'fight' }
  else { e.pos.x = Math.sin((e.t - 6.5) * 0.16) * 34; e.pos.y = b.y + Math.sin(e.t * 0.4) * 3; e.pos.z = b.z + Math.sin((e.t - 6.5) * 0.11) * 12 }
  e.obj.position.copy(e.pos); e.obj.rotation.set(0, e.yaw + Math.sin(e.t * 0.2) * 0.1, Math.sin(e.t * 0.33) * 0.025); e.obj.updateMatrixWorld(true);
  if (UFO) { b.root.rotation.y += dt * 0.16; rim(e.inner.matrixWorld, b.len * 0.485, b.h * b.rimY, b.n, b.len * 0.045, [0.2, 1, 0.4], e.t * 0.5) }
  if (BOSS.hum && BOSS.hum.set) BOSS.hum.set(0.5, 0.4), BOSS.hum.rate(0.5);
  if (e.state !== 'fight') { for (const g of e.guns) if (!g.core) aim(e, g, _a.set(0, 4, -10), dt); return }
  turrets(e, dt, play && !E.hold && !e.fin);
  /* one gun at a time early on, two when the ship is hurt or it is a later boss */
  const busy = e.guns.filter(g => g.st !== 'idle').length, max = (e.hp < e.hpMax * 0.5 ? 2 : 1) + (b.beamW > 1.4 ? 1 : 0);
  if (e.fin) e.next = 9; e.next -= dt; const up = e.guns.filter(g => g.open && !g.dead && g.st === 'idle');
  if (play && !E.hold && e.next <= 0 && busy < max && up.length) { const g = up[(Math.random() * up.length) | 0]; e.seq++; g.st = 'wind'; g.t = 0; g.took = 0; if (g.core) { snd('hatch', { vol: 0.9, rate: 0.6 }); E.call('Missiles Incoming') } g.strike = e.seq % 5 !== 1 && e.seq % 5 !== 3; g.path = path(g.strike); e.next = rnd(1.8, 2.8) / b.beamW; const p = muz(g, _a); snd3('bcharge', p.x, p.y, p.z, { vol: 0.9, rate: 0.8, ref: 200 }) }
  for (const g of e.guns) { if (g.dead || !g.open) continue; const m = muz(g, _a).clone(); g.t += dt;
    if (g.core) { hole(e, g, m, dt); continue }
    /* live cannons carry a pulsing red light so they read as targets */
    if (!g.core && g.st === 'idle') { aim(e, g, _b.set(e.pos.x * 0.4, 4, -10), dt); const s = 5 + 1.5 * Math.sin(e.t * 5 + g.n * 1.6); FX.glow.add({ x: m.x, y: m.y, z: m.z, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.8, a1: 0.8 }) }
    if (g.st === 'wind') { const k = g.t / 1.7; aim(e, g, g.path(0), dt); const s = 3 + 9 * k;
      FX.glow.add({ x: m.x, y: m.y, z: m.z, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.95, a1: 0.95 }); FX.glow.add({ x: m.x, y: m.y, z: m.z, life: 0.02, s0: s * 0.4, s1: s * 0.4, c: [1, 0.8, 0.6], a0: 1, a1: 1 });
      const t = g.path(0), gy = t.y || Math.max(0, groundY(t.x, t.z)); FX.lines.add({ A: [m.x, m.y, m.z], B: [t.x, gy, t.z], life: 0.06, w: 0.35, c: STAGE.ship, a: 0.35 + 0.5 * k });
      if (k >= 1) { g.st = 'fire'; g.t = 0; g.hitT = 0; g.dur = g.strike ? 2.2 : 1.8; snd3('beamfire', m.x, m.y, m.z, { vol: 1, rate: 0.62, ref: 260 }); snd('sweep', { vol: 0.35, rate: 0.6 }); shake(0.18) } }
    else if (g.st === 'fire') { const u = Math.min(1, g.t / g.dur), t = g.path(u).clone(), onShield = t.y > 0, y = onShield ? t.y : Math.max(0, groundY(t.x, t.z)); aim(e, g, t, dt); const w = (onShield ? 2.1 : 5.2) * b.beamW * (0.85 + Math.random() * 0.3);
      heavy({ A: m, B: V3(t.x, y, t.z), w0: 3.4 * b.beamW, w1: (onShield ? 1.5 : 4.2) * b.beamW, col: STAGE.ship, k: Math.min(1, g.t * 7, (g.dur - g.t) * 8 + 0.05), s: 1.4 });
      FX.glow.add({ x: m.x, y: m.y, z: m.z, life: 0.02, s0: 14, s1: 14, c: STAGE.shipHot, a0: 1, a1: 1 }); FX.glow.add({ x: t.x, y: y + 0.5, z: t.z, life: 0.02, s0: onShield ? 3 : 9, s1: onShield ? 3 : 9, c: [1, 0.35, 0.12], a0: 0.9, a1: 0.9 });
      g.hitT -= dt; if (g.hitT <= 0) { g.hitT += 0.125; /* 8 hits per climb at any frame rate: 0.13 put the last one on the edge */
        if (onShield) { E.beamHit(2.5 * b.beamW, t); shake(0.05) }
        else { shake(0.04); if (groundY(t.x, t.z) < -0.1) splash(t.x, t.z, 2.4); else { explosion(t.x, y, t.z, rnd(0.6, 0.9), { debris: Math.random() < 0.3, loud: Math.random() < 0.4 }); FX.scorch.add(t.x, t.z, rnd(2.5, 4)) } } }
      if (u >= 1) { g.st = 'idle'; g.t = 0 } } }
  e.dr = (e.dr ?? 7) - dt; if (e.dr <= 0) { e.dr = 11; BOSS.launch && BOSS.launch(e, b.drones) }
};
/* the small turrets: each rakes the field in short wild bursts, faster as the ship is hurt and flat out once its core is open. Most of it only tears up the ground */
function turrets(e, dt, on) {
  const rate = 1 + 1.1 * (1 - e.hp / e.hpMax) + (e.guns.every(g => g.dead || g.core) ? 1 : 0);
  for (const q of e.tur) { if (q.dead) { if (Math.random() < dt * 7) { q.g.getWorldPosition(_a); FX.smoke.add({ x: _a.x, y: _a.y, z: _a.z, vx: rnd(-1, 1), vy: 5, vz: 0, life: 1.6, s0: 2, s1: 8, c: [1.2, 0.85, 0.75], a0: 0.4, a1: 0, drag: 0.5 }) } continue }
    q.t -= dt * rate; q.g.getWorldPosition(q.p); q.p.z += 4;
    if (q.n <= 0 && q.t <= 0) { if (!on) { q.t = rnd(0.2, 1); continue } q.n = q.N = 4 + (Math.random() * 4 | 0); const x = rnd(-46, 46); q.A.set(x, 0, rnd(-75, -24)); q.B.set(clamp(-x + rnd(-24, 24), -46, 46), rnd(0, 34), rnd(-60, -14)); snd3('droidgun', q.p.x, q.p.y, q.p.z, { vol: 0.5, rate: rnd(0.7, 0.85), ref: 130 }) }
    { const s = 2.4 + 0.5 * Math.sin(e.t * 7 + q.p.x); FX.glow.add({ x: q.p.x, y: q.p.y, z: q.p.z, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.7, a1: 0.7 }) }
    const u = q.N ? 1 - q.n / q.N : 0; _b.copy(q.A).lerp(q.B, u); aim(e, q, _b.clone(), dt * 1.6);
    if (q.n > 0 && q.t <= 0) { q.n--; q.t = q.n ? 0.1 * rate : rnd(1.5, 3); const hit = Math.random() < 0.09, to = hit ? tankSpot() : V3(_b.x + rnd(-9, 9), _b.y + rnd(-2, 5), _b.z + rnd(-8, 8)); let end = null;
      if (!hit) { const gy = Math.max(0, groundY(to.x, to.z)); if (to.y < gy + 7) { to.y = gy; end = strike } else { /* over the top: it flies on past the tank */ to.sub(q.p).multiplyScalar(1.6).add(q.p); end = null } }
      stray(q.p, to, hit ? 0.6 * e.b.beamW : 0, rnd(105, 135), end); FX.flashS.add({ x: q.p.x, y: q.p.y, z: q.p.z + 2, life: 0.07, s0: 5, s1: 8, c: [1, 0.55, 0.3], a0: 1, a1: 0 }) } }
}
const strike = p => { if (groundY(p.x, p.z) < -0.1) { if (Math.random() < 0.5) splash(p.x, p.z, 1.6); return } FX.glow.add({ x: p.x, y: p.y + 2.2, z: p.z, life: 0.14, s0: 2.6, s1: 3.6, c: [1, 0.45, 0.15], a0: 0.9, a1: 0 }); FX.puff.add({ x: p.x, y: p.y + 1.5, z: p.z, vx: rnd(-2, 2), vy: rnd(5, 10), vz: rnd(-2, 2), life: 0.8, s0: 1.2, s1: 4.5, c: STAGE.dust || [0.7, 0.66, 0.62], a0: 0.45, a1: 0, drag: 1.6 }) };
/* a shot that lands on a small turret (or right beside it) blows it off */
function hitTurret(e, n) { let t = null, d = 8; for (const q of e.tur || []) { if (q.dead) continue; const r = q.g.getWorldPosition(_a).distanceTo(BOSS.at); if (r < d) { d = r; t = q } } if (!t || (t.hp -= n) > 0) return; t.dead = true; t.g.visible = false; const p = t.g.getWorldPosition(V3()); explosion(p.x, p.y, p.z, 1.1, { debris: true, loud: false }); burst('scrap', new THREE.Matrix4().compose(p, _q.random(), _a.setScalar(0.3)), { speed: 16, up: 8, life: 3 }); BOSS.onTur(p) }
/* all four cannons gone: the hull is torn open. The hole burns, and missiles leave through it and through the wrecked mounts. Hit it while it glows up to stop them */
function hole(e, g, m, dt) {
  const beat = 0.5 + 0.5 * Math.sin(e.t * 6), k = g.st === 'wind' ? Math.min(1, g.t / 1.9) : g.st === 'fire' ? 1 : 0;
  if (!g.torn) { g.torn = 1; bigBlast(m.x, m.y, m.z + 3, 2.2); burst('scrap', new THREE.Matrix4().compose(m, _q.random(), _a.setScalar(0.9)), { speed: 26, up: 12, life: 5, fire: 1 }); shake(0.5) }
  const s = 7 + 2 * beat + 7 * k; FX.glow.add({ x: m.x, y: m.y, z: m.z + 2, life: 0.02, s0: s, s1: s, c: STAGE.ship, a0: 0.9, a1: 0.9 }); FX.glow.add({ x: m.x, y: m.y, z: m.z + 2, life: 0.02, s0: s * 0.45, s1: s * 0.45, c: [1, 0.75, 0.45], a0: 1, a1: 1 });
  if (Math.random() < dt * 30) FX.fire.add({ x: m.x + rnd(-4, 4), y: m.y + rnd(-3, 3), z: m.z + 2, vx: rnd(-2, 2), vy: rnd(5, 9), vz: 2, life: 0.55, s0: 6, s1: 2, c: [1, 0.55, 0.22], a0: 0.9, a1: 0 });
  if (Math.random() < dt * 9) FX.smoke.add({ x: m.x + rnd(-3, 3), y: m.y + 2, z: m.z, vx: rnd(-2, 2), vy: 8, vz: 0, life: 2.4, s0: 5, s1: 18, c: [1, 0.75, 0.65], a0: 0.45, a1: 0, drag: 0.5 });
  if (Math.random() < dt * (4 + 26 * k)) FX.lines.add({ p: [m.x, m.y, m.z + 2], v: [rnd(-20, 20), rnd(-4, 22), rnd(2, 20)], len: 0.22, grav: 26, life: rnd(0.4, 0.8), w: 0.3, c: [1, 0.7, 0.35] });
  if (g.st === 'wind' && k >= 1) { g.st = 'fire'; g.t = 0; g.n2 = 0 }
  else if (g.st === 'fire') { const N = e.hp < e.hpMax * 0.3 ? 8 : 6; if (g.n2 < N && g.t >= g.n2 * 0.17) { const q = e.guns[g.n2 % 5], p = (q && !q.core ? gunPos(e, q) : m).clone(); p.z += 5; g.n2++; rocket(e, p); shake(0.06) } if (g.n2 >= N && g.t > N * 0.17 + 0.3) { g.st = 'idle'; g.t = 0 } }
}
/* the mount turns, the barrel tips: the platform always stays level */
function aim(e, g, t, dt) { if (g.core) return; const l = e.inner.worldToLocal(_b.clone().copy(t)).sub(g.g.position), k = 1 - Math.exp(-6 * dt), pit = Math.atan2(l.y - 6, Math.hypot(l.x, l.z));
  _q.setFromAxisAngle(g.g.up, Math.atan2(-l.x, -l.z)); g.g.quaternion.slerp(_q, k); if (g.head) g.head.rotation.x += (clamp(-pit, -0.6, 0.7) - g.head.rotation.x) * k }
/* every hit counts on the hull; cannons break off, and breaking one is worth a good chunk of the ship */
export function hitBoss(e, n, src, g) {
  /* beaten: it hangs there with its core open, waiting for the main gun. Your shot on the core is the order to fire */
  if (e.fin) { if (src === 'pulse' && g && g.core) BOSS.onMark(e); return false }
  if (BOSS.at && src === 'pulse' && e.tur && !(g && !g.core && !g.dead)) hitTurret(e, n);
  if (e.state === 'in') n *= 0.3; if (src === 'special') n *= 0.75; e.hp -= n * (g && g.core ? 1.7 : g ? 0.6 : 0.85); BOSS.onHit(e);
  /* 0.16.4: the open core or heart can be interrupted like any other part, and a leap takes four hits, not five: enraged, it left no time to react. The core never breaks off */
  /* 0.22.0: for the cannon at ten shells a second. A hand needs about 0.6 s of steady fire, and it counts until the blow lands, and while the hand is still reaching. Before a leap both hands glow, so both count */
  const part = g; if (e.giant && g && !g.core && g.at !== 'face' && g.st === 'idle') g = e.guns.find(q => q.st === 'wind' && q.mode === 'leap' && !q.dead) || g;
  if (g && !g.dead) { /* 0.23.0: a giant's hands and face are the player's to shoot. The tank's own specials hurt them, but never take one off or stop a blow */ const own = e.giant && src === 'special' && !g.core; if (g === part && !g.core) g.hp = own ? Math.min(g.hp, Math.max(g.hp - n, g.hpMax * 0.25)) : g.hp - n; if (!own) g.took = (g.took || 0) + n; const hand = e.giant && (g.at === 'L' || g.at === 'R'), lim = g.st === 'grab' ? (g.held ? 30 : 42) : e.giant && g.mode === 'leap' ? 17 : hand ? 20 : e.giant || g.core ? 32 : 28;
    if ((g.st === 'wind' || g.st === 'fire' && hand && g.mode !== 'leap' || g.st === 'grab') && g.took > lim && g.hp > 0) { const grip = g.st === 'grab', reach = grip && !g.held; g.st = 'idle'; g.took = 0; E.onStop && E.onStop(); if (e.giant) flinch(e, g); if (g.core) e.next = Math.min(e.next, 1.2); /* little rest in the last phase: at 0.7 the weak simulated player lost 1 city fight in 4 */ const p = gunPos(e, g, _a); explosion(p.x, p.y, p.z, 0.9, { debris: false }); E.call(grip ? (e.b.toe ? 'Driven Back' : reach ? 'Grab Broken' : 'Grip Broken') : e.giant && g.mode === 'leap' ? 'Leap Broken' : e.giant && g.at !== 'face' && !g.core ? (g.mode === 'gun' ? 'Cannon Broken' : g.mode === 'leap' ? 'Leap Broken' : 'Slam Broken') : g.core ? (e.giant && !e.b.android ? 'Attack Broken' : 'Volley Broken') : 'Beam Broken') }
    if (g.hp <= 0) { if (e.giant ? g.st !== 'idle' : g.st === 'wind') E.onStop && E.onStop(); /* breaking the part stops its attack too */ g.dead = true; g.st = 'idle'; const p = gunPos(e, g).clone(); g.g.visible = false; if (e.giant) breakPart(e, g); else bigBlast(p.x, p.y, p.z, 1.5); if (!e.giant) burst('scrap', new THREE.Matrix4().compose(p, _q.random(), _a.setScalar(0.55)), { speed: 20, up: 9, life: 4, keep: 0.4 }); e.hp -= e.hpMax * 0.08; E.call(!e.giant ? 'Cannon Destroyed' : g.at === 'face' ? 'Face Destroyed' : e.b.android ? 'Hand Blown Off' : 'Arm Crippled'); BOSS.onGun && BOSS.onGun(e, p);
      if (e.guns.every(q => q.dead || q.core)) { const c = e.guns.find(q => q.core); c.open = true; E.call(e.giant && !e.b.android ? 'Heart Exposed' : 'Core Exposed') } } }
  if (e.hp <= e.hpMax * 0.09 && e.state !== 'in') { e.hp = Math.max(e.hp, 1); e.fin = 1; ROLL.tiltTo = 0; for (const q of e.guns) { q.st = 'idle'; q.t = 0; q.held = false; if (q.core) q.open = true; else q.open = false } BOSS.onFin(e) } else if (e.hp <= 0) e.hp = 1;
  return false;
}
/* the main gun has landed */
export function finishBoss(e) { if (!e.alive || e.dying) return; e.hp = 0; kill(e, 'special') }
/* the end of a mega ship: blasts walk the hull while it rolls and drops, then it breaks its back */
export function dieBoss(e, dt) {
  const b = e.b; if (b.giant) return dieGiant(e, dt, () => { BOSS.cur = null; BOSS.onDead(e) }); e.dieT += dt; const T = 4.4; if (BOSS.hum) BOSS.hum.set(0, 0.6);
  e.bt = (e.bt || 0) - dt; if (e.bt <= 0) { e.bt = 0.26 - 0.14 * (e.dieT / T); const s = b.spheres[(Math.random() * b.spheres.length) | 0], p = _a.set(s[0], s[1], s[2]).applyMatrix4(e.inner.matrixWorld); explosion(p.x, p.y, p.z + 3, rnd(1, 1.9), { debris: Math.random() < 0.5, loud: Math.random() < 0.6 }); shake(0.07) }
  e.pos.y -= dt * (1 + e.dieT * 3.4); e.obj.position.copy(e.pos); e.obj.rotation.z += dt * 0.035 * e.dieT * b.side; e.obj.rotation.x += dt * 0.02 * e.dieT; e.obj.updateMatrixWorld(true);
  if (e.dieT < T) return;
  const m = e.inner.matrixWorld; for (const f of [-0.32, 0, 0.32]) { const p = _a.set(0, 0, b.len * f).applyMatrix4(m).clone(); later(Math.abs(f) * 0.5, () => { explosion(p.x, p.y, p.z, 5, { debris: true }); explosion(p.x, p.y - 6, p.z + 8, 3.2, { debris: false, loud: false }) }) }
  bigBlast(e.pos.x, e.pos.y, e.pos.z + 6, 4.2); burst(b.file, m, { speed: 30, up: 15, life: 9, fire: 1 }); burst('scrap', new THREE.Matrix4().compose(e.pos, _q.identity(), _a.setScalar(1.6)), { speed: 42, up: 20, life: 6 });
  slowMo(0.35, 0.8, true); shake(1); SCREEN.flash(0.85); flash(e.pos.x, e.pos.y, e.pos.z + 30, 9, 1, 0xffb060, 260); snd('strikeslam', { vol: 0.8, rate: 0.7 }); snd('subdrop', { vol: 0.9, rate: 0.8 });
  e.gone = true; BOSS.cur = null; BOSS.onDead(e);
}
export function clearBoss() { BOSS.cur = null; hideRim(); ROLL.tiltTo = 0; if (BOSS.hum) BOSS.hum.set(0, 0.2) }
