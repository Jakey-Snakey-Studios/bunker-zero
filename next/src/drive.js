// What the road brings: roadblocks to blow open, supply crates to shoot out of the sky, and signs that let you shoot the way you want to go.
import { THREE, S, ROLL, rnd, clamp, shake, every, tex } from './core.js';
import { GL, W, groundY, RUNOVER } from './world.js';
import { FX, explosion, impact, flash, bigBlast, later } from './fx.js';
import { E, blastRadius } from './enemies.js';
import { UXO, hitDrum, hurtDrum } from './set.js';
import { rubbleBurst, splash } from './debris.js';
import { snd, snd3 } from './audio.js';
import { ICE, CITY, UFO, DRY, NIGHT, STAGE } from './stage.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _a = V3();
export const ROAD = { props: [], onPick: () => { }, onCrate: () => { }, onPower: () => { }, onRam: () => { }, onBlock: () => { } };
const P = ROAD.props, gy = (x, z) => Math.max(DRY ? 0 : -0.6, groundY(x, z));
let crateM = null, steel = null, chuteM = null;

export async function loadRoad() {
  try { await document.fonts.load('118px "Russo One"') } catch (e) { }
  crateM = (await GL.loadAsync('assets/models/crate.glb')).scene; const b = new THREE.Box3().setFromObject(crateM), q = b.getSize(V3()), c = b.getCenter(V3()), k = 5.4 / Math.max(q.x, q.z), o = crateM; o.position.sub(c); const g = new THREE.Group(); g.add(o); g.scale.setScalar(k); crateM = new THREE.Group(); crateM.add(g); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.material.emissiveMap = m.material.map; m.material.emissive = new THREE.Color(1, 1, 1).multiplyScalar(NIGHT ? 0.5 : 0.25) } });
  steel = new THREE.MeshStandardMaterial({ map: tex('assets/tex/rust_c.webp'), color: 0x8d9298, metalness: 0.6, roughness: 0.55 });
  /* parachute: a gored canopy, orange and white so it reads against any sky */
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#f3ede2' : '#ee6a1c'; x.fillRect(i * 16, 0, 16, 64); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i * 16, 0, 1.5, 64) } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const cg = new THREE.SphereGeometry(6.4, 32, 10, 0, 6.2832, 0, 1.25), p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), s = 1 + 0.045 * Math.cos(a * 16); p.setXYZ(i, p.getX(i) * s, p.getY(i) * 0.8, p.getZ(i) * s) } cg.computeVertexNormals();
  const lines = [], ring = 6.05, ry = 1.65; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; lines.push(Math.cos(a) * ring, ry, Math.sin(a) * ring, 0, -7, 0) } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  chuteM = new THREE.Group(); chuteM.add(new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9, emissiveMap: t, emissive: new THREE.Color(1, 1, 1).multiplyScalar(NIGHT ? 0.35 : 0.12) })), new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2622 })));
  for (const s of SIGN) s.g = sign(s);
}
/* ---------- the two ways on: road signs on a steel gantry ---------- */
const SIGN = [{ id: 'safe', name: 'Supply Road', sub: 'Extra Supply Drop', c: '#2fd6ff', rgb: [0.2, 0.85, 1], x: -19 }, { id: 'war', name: 'War Road', sub: 'More Enemies, Double Score', c: '#ff6a24', rgb: [1, 0.42, 0.14], x: 19 }];
function sign(s) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 448; const x = cv.getContext('2d'); x.fillStyle = '#0b0f14'; x.fillRect(0, 0, 1024, 448); x.strokeStyle = s.c; x.lineWidth = 14; x.strokeRect(22, 22, 980, 404); x.fillStyle = s.c; x.beginPath(); const l = s.x < 0 ? 1 : -1, ax = 512; x.moveTo(ax - l * 100, 110); x.lineTo(ax + l * 40, 60); x.lineTo(ax + l * 40, 90); x.lineTo(ax + l * 110, 90); x.lineTo(ax + l * 110, 130); x.lineTo(ax + l * 40, 130); x.lineTo(ax + l * 40, 160); x.closePath(); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '118px "Russo One", sans-serif'; x.fillText(s.name, 512, 258, 900); x.fillStyle = s.c; x.font = '52px "Russo One", sans-serif'; x.fillText(s.sub, 512, 362, 900);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = new THREE.Group(), W0 = 23, H = W0 * 448 / 1024, face = new THREE.Mesh(new THREE.PlaneGeometry(W0, H), new THREE.MeshBasicMaterial({ map: t, fog: false })), back = new THREE.Mesh(new THREE.BoxGeometry(W0 + 0.8, H + 0.8, 0.6), steel); face.position.set(0, 14, 0.34); back.position.set(0, 14, 0); g.add(face, back); for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 11, 0.8), steel); m.position.set(q * W0 * 0.36, 4.5, -0.1); m.castShadow = true; g.add(m) } g.userData.face = face; g.visible = false; S.add(g); return g;
}
export function showSigns(z = -92) { snd('hatch', { vol: 0.4 }); for (const s of SIGN) { s.g.visible = true; s.g.userData.face.material.color.setScalar(1); const p = { kind: 'sign', alive: true, s, g: s.g, pos: V3(s.x, gy(s.x, z) + 14, z), hp: 3, t: 0, r: [[-7, 0, 0, 5.4], [0, 0, 0, 5.4], [7, 0, 0, 5.4]] }; P.push(p) } }
function pick(p) { if (!p.alive) return; for (const q of P) if (q.kind === 'sign') { q.alive = false; q.g.userData.face.material.color.setScalar(q === p ? 1.5 : 0.18) } const f = p.pos; explosion(f.x, f.y, f.z + 2, 0.6, { debris: false }); flash(f.x, f.y, f.z + 6, 8, 0.4, 0xffffff, 40); snd('shieldup', { vol: 0.6, rate: 1.2 }); ROAD.onPick(p.s.id, p.s.name) }
export function pickSafe() { const p = P.find(q => q.kind === 'sign' && q.alive && q.s.id === 'safe'); if (p) pick(p) }

/* ---------- a barricade right across the road: steel hedgehogs the size of houses, wired with charges ---------- */
export function roadblock(z = -150) {
  const hh = W.hedgehogs, g = new THREE.Group(), x0 = rnd(-3, 3), spots = [-14, -7, 0, 7, 14]; for (const [i, x] of spots.entries()) { const m = new THREE.Mesh(hh.geometry, hh.material); m.scale.setScalar(3 + (i % 2) * 0.5); m.position.set(x, 0, rnd(-1.5, 1.5)); m.rotation.y = rnd(0, 6.28); m.castShadow = true; g.add(m) }
  const src = UXO.src; for (const x of [-10.5, 3.5, 10.5]) { const o = src.clone(true), h = new THREE.Group(), b = new THREE.Box3().setFromObject(src), k = 7.5 / (b.max.y - b.min.y); o.scale.multiplyScalar(k); h.add(o); h.position.set(x, -0.6, 1.6); h.rotation.set(0.25, x, 0.2); g.add(h) }
  const p = { kind: 'block', alive: true, g, pos: V3(x0, gy(x0, z), z), hp: 13, hot: 0, t: 0, r: spots.map(x => [x, 3.6, 0, 4.6]) }; S.add(g); P.push(p); return p;
}
function burstBlock(p, rammed) {
  p.alive = false; p.gone = true; const { x, z } = p.pos, y = Math.max(0, p.pos.y); for (const [i, q] of [-11, 4, 12].entries()) later(i * 0.09, () => { bigBlast(x + q, y + 4, p.pos.z, 2.1); rubbleBurst(x + q, y + 2, p.pos.z, 9, { r0: 3, size: [0.5, 1.8], up: [10, 26], sp: [8, 22] }) }); for (let i = 0; i < 14; i++) FX.chunks.add({ x: x + rnd(-14, 14), y: y + rnd(2, 7), z, vx: rnd(-22, 22), vy: rnd(10, 26), vz: rnd(-22, rammed ? 4 : 12), s: [2.2, 1.4, 1.8], life: 5 }); shake(rammed ? 1 : 0.7); snd('crush', { vol: rammed ? 1 : 0.5 }); blastRadius(V3(x, y + 4, z), 26, 30); ROAD.onBlock(rammed, p.pos);
}

/* ---------- supply crates under a parachute ---------- */
/* 0.15.0 power crates: same crate, its glow says what is inside, and it works the moment it is shot. Green (no power) is the lasting upgrade */
export const POWER = { shield: [0.2, 0.6, 1], storm: [1, 0.45, 0.1], over: [1, 0.86, 0.08], up: [0.2, 1, 0.45], shock: [0.75, 0.3, 1] };
/* the whole parachute wears the colour, so it reads against any sky */
const DYE = {}; function dye(o, k) { o.traverse(m => { if (!m.isMesh) return; const id = k + m.material.uuid; let q = DYE[id]; if (!q) { const c = POWER[k]; q = DYE[id] = m.material.clone(); q.color.setRGB(c[0] * 1.1 + 0.05, c[1] * 1.1 + 0.05, c[2] * 1.1 + 0.05); if (q.emissive) { q.emissive.setRGB(c[0], c[1], c[2]); q.emissiveIntensity = 0.35 } } m.material = q }) }
export function supplyDrop(pow = null) { const g = new THREE.Group(), c = crateM.clone(true), h = chuteM.clone(true); h.position.y = 11; dye(h, pow || 'up'); g.add(c, h); S.add(g); const x = pow ? (Math.random() < 0.5 ? -1 : 1) * (CITY ? rnd(6, 20) : rnd(12, 36)) : rnd(-24, 24), p = { kind: 'crate', pow, rgb: pow ? POWER[pow] : [0.25, 1, 0.65], alive: true, g, c, pos: V3(x, 52, rnd(-56, -46)), hp: 4, t: rnd(0, 6), r: [[0, 0, 0, 4.4]] }; P.push(p); snd3('whoosh', x, 40, -50, { vol: 0.7, rate: 0.6 }); return p }
function openCrate(p) { p.alive = false; p.gone = true; const { x, y, z } = p.pos; explosion(x, y, z, 1, { debris: false }); for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), v = rnd(6, 20); FX.lines.add({ p: [x, y, z], v: [Math.cos(a) * v, rnd(4, 20), Math.sin(a) * v], len: 0.5, grav: 20, life: rnd(0.5, 1), w: 0.22, c: p.rgb }) } FX.glow.add({ x, y, z, life: 0.5, s0: 30, s1: 8, c: p.rgb, a0: 1, a1: 0 }); snd('shieldup', { vol: 0.7, rate: 1.35 }); p.pow ? ROAD.onPower(p.pow, p.pos) : ROAD.onCrate(p.pos) }

/* one ray test for everything on the road, bombs included. The shot stops at the nearest */
export function hitProp(o, d) {
  let best = null; const b = hitDrum(o, d); if (b) best = { t: b.t, hurt: n => hurtDrum(b.s, n), pts: 250 };
  for (const p of P) { if (!p.alive) continue; for (const [x, y, z, r] of p.r) { _a.set(p.pos.x + x, p.pos.y + y, p.pos.z + z).sub(o); const t = _a.dot(d); if (t < 0) continue; const m = _a.lengthSq() - t * t; if (m > r * r) continue; const h = t - Math.sqrt(r * r - m) * 0.6; if (!best || h < best.t) best = { t: h, p, pts: p.kind === 'block' ? 1000 : 500, hurt: n => hurtProp(p, n) } } } return best;
}
function hurtProp(p, n) { p.hp -= n; p.hot = 1; if (p.hp > 0) return false; if (p.kind === 'sign') pick(p); else if (p.kind === 'crate') openCrate(p); else burstBlock(p, false); return p.kind !== 'sign' }
ROLL.hooks.push((dz, jump) => { for (const p of P) { if (p.kind === 'crate') continue; if (jump) p.gone = true; else p.pos.z += dz } });
export function stepRoad(dt) {
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; p.hot = Math.max(0, (p.hot || 0) - dt * 3);
    if (p.kind === 'crate' && p.alive) { p.pos.y -= 4.6 * dt; p.pos.x += Math.sin(p.t * 0.9) * 1.6 * dt; p.g.rotation.z = Math.sin(p.t * 0.9) * 0.12; p.c.rotation.y += dt * 0.4; const k = 0.5 + 0.5 * Math.sin(p.t * 7); FX.glow.add({ x: p.pos.x, y: p.pos.y, z: p.pos.z - 3, life: 0.02, s0: 13 + 5 * k, s1: 13 + 5 * k, c: p.rgb, a0: 0.5 + 0.35 * k, a1: 0.5 + 0.35 * k }); if (p.pos.y < gy(p.pos.x, p.pos.z) + 2.4) { p.alive = false; p.gone = true; FX.puff.add({ x: p.pos.x, y: p.pos.y, z: p.pos.z, vx: 0, vy: 1, vz: 0, life: 1.4, s0: 5, s1: 14, c: STAGE.dust || [0.7, 0.62, 0.55], a0: 0.6, a1: 0 }) } }
    if (p.kind === 'block' && p.alive) { const y = p.pos.y = gy(p.pos.x, p.pos.z); if (p.t % 0.8 < 0.3) for (const x of [-10.5, 3.5, 10.5]) FX.glow.add({ x: p.pos.x + x, y: y + 6.5, z: p.pos.z + 3, life: 0.02, s0: 5, s1: 5, c: [1, 0.14, 0.06], a0: 0.95, a1: 0.95 }); if (p.hot > 0) FX.glow.add({ x: p.pos.x, y: y + 4, z: p.pos.z + 4, life: 0.02, s0: 26 * p.hot, s1: 26 * p.hot, c: [1, 0.45, 0.12], a0: 0.5 * p.hot, a1: 0.5 * p.hot }); if (p.pos.z > -21) { burstBlock(p, true); ROAD.onRam(p.pos) } }
    if (p.kind === 'sign') { if (p.pos.z > 12) p.gone = true; if (p.hot > 0 && p.alive) FX.glow.add({ x: p.pos.x, y: p.pos.y, z: p.pos.z + 2, life: 0.02, s0: 22 * p.hot, s1: 22 * p.hot, c: p.s.rgb, a0: 0.6 * p.hot, a1: 0.6 * p.hot }); p.g.position.set(p.pos.x, p.pos.y - 14, p.pos.z); p.g.rotation.y = -Math.sign(p.pos.x) * 0.18 } else p.g.position.copy(p.pos);
    if (p.gone) { if (p.kind === 'sign') p.g.visible = false; else S.remove(p.g); P.splice(i, 1) } }
}
export function clearRoad() { for (const p of P) { if (p.kind === 'sign') p.g.visible = false; else S.remove(p.g) } P.length = 0 }
/* loading warm-up: one of each in view */
export function warmRoad(on) { if (on) { roadblock(-60); supplyDrop().pos.set(0, 15, -50); showSigns(-70); stepRoad(0) } else clearRoad() }
