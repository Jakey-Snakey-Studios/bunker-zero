// Bunker Zero 0.2.0: one trigger, auto specials. First-person laser turret against the machine army.
import { THREE, R, S, cam, EYE, CLOCK, HS, SH, MAN, rnd, clamp, damp, shake, hitStop, slowMo, LITE, GPU } from './core.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, buildCliffs, buildBunker, buildTurret, buildHedgehogs, groundY, W, TUR } from './world.js';
import { FX, initFX, stepFX, explosion, sparks, beam, beamHit, muzzle, flash, setGround, bolt, flak, hitBurst, bigBlast, later, SCREEN } from './fx.js';
import { E, KIND, loadEnemies, spawn, stepEnemies, hitTest, damage, setCallbacks, clearEnemies, blastRadius } from './enemies.js';
import { initShield, shieldHit, stepShield } from './shield.js';
import { loadAudio, unlock, snd, snd3, loop, startMusic, setListener, musicDuck } from './audio.js';

const Q = new URLSearchParams(location.search), SHOWCASE = location.hash === '#showcase';
const $ = id => document.getElementById(id);
const D2R = THREE.MathUtils.degToRad;

// ---------- post: bloom so the lasers and fire burn ----------
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: LITE ? 0 : 4 });
const comp = new EffectComposer(R, rt);
comp.addPass(new RenderPass(S, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.6, 0.5, 0.96) /* 0.3.0: high threshold so only lasers, fire and the sun bloom (Dead Man's Hand found low thresholds grey the frame) */; comp.addPass(bloom);
comp.addPass(new OutputPass());
function resize() { R.setSize(innerWidth, innerHeight); comp.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
addEventListener('resize', resize);

// ---------- game state ----------
const G = { mode: 'title', score: 0, best: +(localStorage.bzBest || 0), hp: 100, hpMax: 100, sh: 150, shMax: 150, shT: 9, lastHit: 9, combo: 0, comboT: 0, mult: 1, od: 0, odT: 0, t: 0,
  firing: false, fireCd: 0, kills: [], dir: { drone: 1.5, dropship: 6, gunship: 18, striker: 30 }, demo: true };
const AIM = { x: 0, y: 0, nx: 0, ny: 0, out: false, last: 0 };
const VIEW = { yaw: 0, pitch: D2R(-3), sway: 0, swayY: 0, kick: 0 };
let turret = null;
const yawRig = new THREE.Group(); yawRig.position.set(0, EYE, 0); S.add(yawRig); yawRig.add(cam);

// ---------- loading ----------
async function boot() {
  initFX(); initShield(); buildWorld(); buildBunker(); buildHedgehogs(); setGround(groundY);
  const [tt] = await Promise.all([buildTurret(), buildCliffs(), loadEnemies(), loadAudio()]);
  turret = tt; setupTurret();
  await new Promise(r => { if (MAN.itemsLoaded >= MAN.itemsTotal) r(); else MAN.onLoad = r; setTimeout(r, 8000) });
  // compile everything once so the first explosion doesn't hitch
  for (const k of ['drone', 'gunship', 'dropship', 'raider', 'striker']) { const e = spawn(k); e.gone = true }
  stepEnemies(0.001, 0); R.compile(S, cam);
  /* upload every texture now so nothing stalls mid-fight */
  const seen = new Set(); S.traverse(o => { const ms = o.material ? [].concat(o.material) : []; for (const m of ms) { for (const v of Object.values(m)) if (v && v.isTexture && !seen.has(v)) { seen.add(v); R.initTexture(v) }
    if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture && !seen.has(u.value)) { seen.add(u.value); R.initTexture(u.value) } } });
  R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;
  buildHUD();
  $('load').classList.add('done');
  if (SHOWCASE) { document.documentElement.classList.remove('sc-wait'); $('title').classList.remove('on'); startShowcase() }
  window.__ready = true;
  requestAnimationFrame(frame);
}

// ---------- turret: the barrel follows the crosshair with weight ----------
const T = { yaw: 0, pitch: 0, recoil: 0, heat: 0 };
function setupTurret() {
  const b = turret.bones; T.uvn = b.UVN_1 || null; if (T.uvn) T.uvn0 = T.uvn.quaternion.clone();
  // the gun rides with the view (a gunner turns with his gun); the barrel then swings toward the crosshair
  S.remove(turret.root); yawRig.add(turret.root);
  turret.root.position.set(TUR.x, TUR.y, TUR.z); turret.root.rotation.set(0, Math.PI, 0); // model barrel is +Z
  yawRig.updateMatrixWorld(true);
  // find the barrel tip on the model itself and pin it to the bone that carries it
  let sk = null; turret.model.traverse(o => { if (o.isSkinnedMesh || (o.isMesh && !sk)) sk = o });
  const pa = sk.geometry.attributes.position, v = new THREE.Vector3(), best = [], fwd = new THREE.Vector3(0, 0, -1);
  let mx = -1e9; const pts = [];
  for (let i = 0; i < pa.count; i++) { sk.getVertexPosition(i, v); sk.localToWorld(v); const d = v.dot(fwd); pts.push([d, i, v.clone()]); if (d > mx) mx = d }
  const tip = new THREE.Vector3(); let n = 0, bi = null;
  for (const [d, i, p] of pts) if (d > mx - 0.12) { tip.add(p); n++; if (bi === null && sk.isSkinnedMesh) { const si = sk.geometry.attributes.skinIndex, sw = sk.geometry.attributes.skinWeight; let w = -1; for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > w) { w = sw.getComponent(i, c); bi = si.getComponent(i, c) } } }
  tip.divideScalar(n);
  T.tipBone = sk.isSkinnedMesh && bi !== null ? sk.skeleton.bones[bi] : turret.root; T.tipLocal = T.tipBone.worldToLocal(tip.clone());
  T.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glow.mesh.material.uniforms.map.value, color: 0x3fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
  T.glow.scale.setScalar(0.9); S.add(T.glow);
  T.muz = new THREE.Vector3(); T.pl = new THREE.Vector3(TUR.x, TUR.py - TUR.y + TUR.y, TUR.z);
}
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function aimRay() { const nd = new THREE.Vector2(AIM.nx, AIM.ny); const rc = new THREE.Raycaster(); rc.setFromCamera(nd, cam); return rc.ray }
function groundHit(o, d) {
  // march along the ray until it dips under the sand or the sea
  let t = 4, prev = 0;
  const H = (x, z) => z > -16 ? -1e9 : Math.max(groundY(x, z), 0); /* shots pass over the cliff lip to the beach */
  for (let i = 0; i < 220; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y <= H(x, z)) { let a = prev, b = t; for (let j = 0; j < 12; j++) { const m = (a + b) / 2; const X = o.x + d.x * m, Y = o.y + d.y * m, Z = o.z + d.z * m; if (Y <= H(X, Z)) b = m; else a = m } return b } prev = t; t += Math.max(1.5, t * 0.03) ; if (t > 3500) break }
  return 3500;
}
function stepTurret(dt, target) {
  // aim in the view rig's frame: the pivot sits under and just ahead of the eye
  const loc = yawRig.worldToLocal(_o.copy(target)); const px = TUR.x, py = TUR.py - EYE, pz = TUR.z;
  const dx = loc.x - px, dy = loc.y - py, dz = loc.z - pz;
  const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
  T.yaw = damp(T.yaw, yaw, 14, dt); T.pitch = damp(T.pitch, pitch, 14, dt);
  T.recoil = damp(T.recoil, 0, 16, dt);
  turret.root.rotation.set(0, Math.PI + T.yaw, 0);
  if (T.uvn) { _e.set(-T.pitch, 0, 0); T.uvn.quaternion.copy(T.uvn0).multiply(_q.setFromEuler(_e)) }
  turret.root.position.set(TUR.x + Math.sin(T.yaw) * T.recoil * 0.2, TUR.y - T.recoil * 0.03, TUR.z + Math.cos(T.yaw) * T.recoil * 0.2);
  turret.root.updateMatrixWorld(true);
  T.muz.copy(T.tipLocal); T.tipBone.localToWorld(T.muz);
  T.glow.position.copy(T.muz); T.glow.material.opacity = Math.min(1, T.heat * 0.7 + (G.odT > 0 ? 0.5 : 0));
  T.heat = damp(T.heat, 0, 6, dt);
}

// ---------- weapon: one pulse laser on one trigger ----------
const COL = () => G.odT > 0 ? [0.95, 0.98, 1] : [0.25, 0.9, 1];
let windLoop = null;
function fireStep(dt, ray) {
  const od = G.odT > 0, col = COL();
  const hit = hitTest(ray.origin, ray.direction);
  const gT = groundHit(ray.origin, ray.direction);
  const tHit = hit && hit.t < gT ? hit.t : gT; _p.copy(ray.origin).addScaledVector(ray.direction, tHit);
  stepTurret(dt, _p);
  G.fireCd -= dt;
  if (G.firing && G.fireCd <= 0) {
    /* 0.3.0 blaster: the hit is decided on the trigger (light-gun fair, no leading); the bolt flies, and damage plus flak land on arrival */
    G.fireCd += od ? 1 / 14 : 1 / 10; if (G.fireCd < -0.05) G.fireCd = 0;
    const shots = od ? 2 : 1;
    for (let n = 0; n < shots; n++) {
      const end = _p.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(tHit * (n ? 0.012 : 0.004)));
      const life = bolt(T.muz.x, T.muz.y, T.muz.z, end.x, end.y, end.z, col, od ? 1.3 : 1);
      if (hit && hit.t < gT) { const e = hit.e, p0 = e.pos.clone(), weak = hit.weak; if (!n) xhHit();
        later(life, () => { end.add(_d.copy(e.pos).sub(p0)); flak(end.x, end.y, end.z, od ? 1.3 : 1); hitBurst(end.x, end.y, end.z, 0.9);
          if (e.alive && !e.dying) score(e, damage(e, (weak ? 2 : 1) * (od ? 1.9 : 1.4), 'pulse'), weak);
          blastRadius(end, od ? 4.5 : 3, od ? 1 : 0.6, e); snd3('flak' + (1 + (Math.random() * 3 | 0)), end.x, end.y, end.z, { vol: 0.45, rate: rnd(0.9, 1.1), ref: 50 }) });
      } else if (tHit > 16) later(life, () => { if (end.y < 0.6 && end.z < -60) { FX.puff.add({ x: end.x, y: 0.3, z: end.z, vx: rnd(-1, 1), vy: rnd(5, 10), vz: rnd(-1, 1), life: 0.9, s0: 0.8, s1: 3.2, c: [0.9, 0.94, 1], a0: 0.6, a1: 0, drag: 1, grav: 12 }) }
        else { flak(end.x, end.y, end.z, 0.6); groundFX(end, 0.7) } blastRadius(end, 3, 0.5) });
    }
    muzzle(T.muz.x, T.muz.y, T.muz.z, col, 0.11);
    T.recoil = Math.min(1, T.recoil + 0.4); T.heat = Math.min(1, T.heat + 0.12); VIEW.kick += 0.004; shake(0.015);
    G.shotN = (G.shotN || 0) + 1; snd('blast' + (1 + G.shotN % 4), { vol: 0.42, rate: rnd(0.95, 1.05) * (od ? 1.08 : 1) }) || snd('laser', { vol: 0.32 });
  }
  return _p;
}

// ---------- specials: charge on their own, call out, then fire themselves to thin the screen ----------
const SPECIALS = ['Sky Sweep', 'Lance Volley', 'Beach Strike'];
const SP = { i: 0, k: 0, warn: 0, run: 0, q: [], t: 0 };
const live = e => e.alive && !e.dying && e.state !== 'pass';
const onScreen = p => { const v = _o.copy(p).project(cam); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.1 };
function stepSpecials(dt) {
  if (G.mode !== 'play' && G.mode !== 'demo') return;
  if (SP.warn > 0) { SP.warn -= dt; if (SP.warn <= 0) launchSpecial(); return }
  if (SP.run > 0) { SP.run -= dt; SP.t += dt; while (SP.q.length && SP.q[0].at <= SP.t) SP.q.shift().fn(); if (SP.run <= 0) { SP.q.length = 0; SP.i = (SP.i + 1) % SPECIALS.length } return }
  SP.k = Math.min(1, SP.k + dt / 15);
  if (SP.k >= 1 && E.list.some(e => live(e) && onScreen(e.pos))) { SP.k = 0; SP.warn = 1; callout(SPECIALS[SP.i] + ' Incoming'); snd('charge', { vol: 0.5, rate: 1.2 }); snd('alarm', { vol: 0.25 }) }
}
function spBeam(a, b, w, c) {
  FX.pbeam.add({ A: [a.x, a.y, a.z], B: [b.x, b.y, b.z], life: 0.32, w: 1.7 * w, c: [c[0] * 0.6, c[1] * 0.8, c[2]], a: 0.8 });
  FX.beams.add({ A: [a.x, a.y, a.z], B: [b.x, b.y, b.z], life: 0.26, w: 0.7 * w, c: [1, 1, 1], a: 1 });
  beam(a.x, a.y, a.z, b.x, b.y, b.z, c, w);
}
function aimAt(e) { const p = e.pos.clone(); p.y += e.kind === 'raider' ? 3 * e.scale / 2.45 : e.kind === 'striker' ? 5.5 * e.scale / 4.4 : 0.6; return p }
function launchSpecial() {
  const name = SPECIALS[SP.i]; SP.t = 0; SP.q = []; musicDuck(0.65); setTimeout(() => musicDuck(1), 1400);
  const at = (t, fn) => SP.q.push({ at: t, fn });
  if (name === 'Sky Sweep') {
    /* twin emitters on the bunker roof rake every flier in view, left to right */
    SP.run = 1.5; snd('sweep', { vol: 0.8 }) || snd('beamfire', { vol: 0.7 }); snd('mega', { vol: 0.35, rate: 1.3 });
    const em = [new THREE.Vector3(-9, EYE + 3.5, -1), new THREE.Vector3(9, EYE + 3.5, -1)];
    const air = E.list.filter(e => live(e) && (e.kind === 'drone' || e.kind === 'gunship' || e.kind === 'dropship') && onScreen(e.pos)).sort((a, b) => _o.copy(a.pos).project(cam).x - _d.copy(b.pos).project(cam).x);
    air.forEach((e, n) => at(0.05 + n * Math.min(0.07, 1.2 / Math.max(1, air.length)), () => { if (!live(e)) return; const p = aimAt(e); spBeam(em[n & 1], p, 1.1, [1, 0.45, 0.95]); beamHit(p.x, p.y, p.z, [1, 0.5, 1], 1); sparks(p.x, p.y, p.z, 8, [1, 0.6, 1], 14, 0.7); damage(e, e.kind === 'drone' ? 99 : 32, 'special'); shake(0.04); snd('laser', { vol: 0.35, rate: 0.7 }) }));
  } else if (name === 'Lance Volley') {
    /* the turret fires six piercing lances at the heaviest machines on screen */
    SP.run = 1.4;
    const w = { striker: 5, gunship: 4, dropship: 3, raider: 2, drone: 1 };
    const tg = E.list.filter(e => live(e) && onScreen(e.pos)).sort((a, b) => w[b.kind] - w[a.kind] || a.pos.length() - b.pos.length()).slice(0, 6);
    tg.forEach((e, n) => at(0.05 + n * 0.2, () => { if (live(e)) lanceAt(aimAt(e)) }));
  } else {
    /* a line of strikes from orbit walks up the beach through the troopers and walkers */
    SP.run = 1.6; snd('strikewhistle', { vol: 0.8 }) || snd('farboom', { vol: 0.7 });
    const gr = E.list.filter(e => live(e) && (e.kind === 'raider' || e.kind === 'striker')).map(e => e.pos.clone());
    const pts = gr.slice(0, 8); const x0 = rnd(-40, -25), x1 = -x0;
    for (let n = pts.length; n < 12; n++) { const u = n / 11, x = x0 + (x1 - x0) * u + rnd(-5, 5), z = rnd(-32, -75); pts.push(new THREE.Vector3(x, Math.max(0, groundY(x, z)), z)) }
    pts.sort((a, b) => a.x - b.x).forEach((p, n) => at(0.05 + n * 0.11, () => strikeAt(p)));
  }
}
function strikeAt(p) {
  const top = new THREE.Vector3(p.x + 30, 420, p.z - 60), g = new THREE.Vector3(p.x, Math.max(0, groundY(p.x, p.z)), p.z);
  spBeam(top, g, 2.2, [1, 0.55, 0.2]); flash(g.x, g.y + 3, g.z, 10, 0.3, 0xffa040, 60);
  bigBlast(g.x, g.y, g.z, 1.3); FX.scorch.add(g.x, g.z, rnd(3, 4.5)); blastRadius(g, 11, 30); snd3('strikeslam', g.x, g.y, g.z, { vol: 0.7, rate: rnd(0.9, 1.1), ref: 90 });
}
function lanceAt(target) {
  const col = G.odT > 0 ? [1, 1, 1] : [0.4, 0.95, 1], o = T.muz.clone(), d = target.clone().sub(o).normalize();
  const gT = groundHit(o, d), hits = hitTest(o, d, gT, true), end = o.clone().addScaledVector(d, gT);
  spBeam(o, end, 1.2, col); muzzle(o.x, o.y, o.z, col, 0.5); flash(o.x, o.y, o.z, 8, 0.25, 0x7fe8ff, 30);
  T.recoil = 1.4; VIEW.kick += 0.02; shake(0.25); hitStop(0.03);
  snd('lance', { vol: 0.75, rate: rnd(0.95, 1.05) }) || snd('mega', { vol: 0.6 }); snd('bigboom', { vol: 0.2, rate: 1.4 });
  let n = 0; for (const h of hits) { const pt = o.clone().addScaledVector(d, h.t); beamHit(pt.x, pt.y, pt.z, col, 1); sparks(pt.x, pt.y, pt.z, 10, [0.7, 0.95, 1], 18, 0.9); if (damage(h.e, 45 * (h.weak ? 1.5 : 1), 'special')) n++ }
  explosion(end.x, end.y, end.z, 0.7, { debris: false }); blastRadius(end, 7, 6);
  if (n >= 2) callout(n >= 3 ? 'Skewered x' + n : 'Double Pierce');
}
function odBlast(p) { if (Math.random() < 0.35) { explosion(p.x, p.y, p.z, 0.35, { debris: false, loud: false }); blastRadius(p, 4, 1.5) } }
function groundFX(p, k) {
  if (Math.random() > k) return;
  if (p.y < 0.6 && p.z < -60) FX.puff.add({ x: p.x, y: 0.3, z: p.z, vx: rnd(-1, 1), vy: rnd(4, 9), vz: rnd(-1, 1), life: 0.9, s0: 0.8, s1: 3, c: [0.9, 0.94, 1], a0: 0.6, a1: 0, drag: 1, grav: 12 });
  else FX.puff.add({ x: p.x, y: p.y + 0.3, z: p.z, vx: rnd(-1, 1), vy: rnd(1, 3), vz: rnd(-1, 1), life: 0.8, s0: 0.6, s1: 2.6, c: [0.7, 0.62, 0.54], a0: 0.55, a1: 0, drag: 2 });
}

// ---------- scoring, combo, overdrive ----------
function score(e, killed, weak) {
  G.od = Math.min(1, G.od + (G.odT > 0 ? 0 : (weak ? 0.006 : 0.004)));
  if (!killed) return false;
  return true;
}
setCallbacks({
  onKill(e, src) {
    if (G.mode === 'over') return;
    hitStop(e.kind === 'drone' ? 0.02 : 0.045);
    G.combo++; G.comboT = 2.4; G.mult = Math.min(10, 1 + Math.floor(G.combo / 5));
    const pts = e.k.score * G.mult; G.score += pts; G.od = G.odT > 0 ? G.od : Math.min(1, G.od + e.k.score / 4000);
    popAt(e.pos, '+' + pts, e.k.score >= 500); G.kills.push(G.t); if (SP.warn <= 0 && SP.run <= 0) SP.k = Math.min(1, SP.k + e.k.score / 6000);
    if (src === 'chain') { G.chains = (G.chains || 0) + 1 }
    if (e.kind === 'gunship') callout('Gunship Down'); else if (e.kind === 'dropship') callout(e.cargo > 0 ? 'Dropship Down, All Aboard' : 'Dropship Down'); else if (e.kind === 'striker') callout('Walker Down');
  },
  onBunkerHit(dmg, p) {
    /* 0.3.0 Void Ace shields: the barrier soaks every hit first; the hull only takes damage while the shield is down */
    if (G.mode !== 'play') { shieldHit(p, false); shake(0.03); return }
    G.lastHit = 0; G.shT = 0;
    if (G.sh > 0) {
      G.sh = Math.max(0, G.sh - dmg); shieldHit(p, false); shake(0.035 + dmg * 0.005);
      snd('shieldhit', { vol: 0.45, rate: rnd(0.92, 1.08) }) || snd('impact', { vol: 0.22, rate: 1.7 });
      if (G.sh <= 0) { shieldHit(p, true); callout('Shields Down'); snd('vo_shieldsdown', { vol: 0.9 }); snd('shielddown', { vol: 0.7 }) || snd('alarm', { vol: 0.45 }); shake(0.25) }
      return;
    }
    shieldHit(p, true);
    G.hp = Math.max(0, G.hp - dmg * 0.6); /* armoured hull: hits land softer than on the barrier */ shake(0.12 + dmg * 0.03); $('dmg').style.opacity = Math.min(0.9, +($('dmg').style.opacity || 0) + 0.25 + dmg * 0.06);
    snd('hullclang', { vol: 0.6, rate: rnd(0.9, 1.05) }) || snd(['hitmetal1', 'hitmetal2', 'hitmetal3'][(Math.random() * 3) | 0], { vol: 0.5, rate: rnd(0.8, 1) }); snd('impact', { vol: 0.35 });
    if (G.hp <= 0) gameOver();
  },
  onCall(t) { if (G.mode === 'play' || SHOWCASE) callout(t) },
});

// ---------- director: nonstop waves that thicken over time ----------
function director(dt) {
  const t = G.t, D = G.dir, lim = k => E.list.filter(e => e.kind === k && !e.dying).length;
  const heat = 1 + t / 90;
  // drone flocks: big, frequent, from both flanks, always something to shoot
  /* 0.3.0: drone flocks arrive in beats of 4-8; the next comes when the last is thinned out (or after a short wait) */
  D.drone -= dt; const liveDrones = E.list.filter(e => e.kind === 'drone' && !e.dying && e.state !== 'pass').length;
  if (D.drone <= 0 || (liveDrones < 3 && D.drone < Math.max(4, 9 - t / 40) - 2.2)) { D.drone = Math.max(4, 9 - t / 40); const n = Math.min(8, 4 + Math.floor(t / 40) + (Math.random() < 0.5 ? 1 : 0)), a = rnd(-0.9, 0.9);
    if (liveDrones < 24) for (let i = 0; i < n; i++) spawn('drone', { ang: a + rnd(-0.22, 0.22), dist: rnd(100, 125) }) }
  D.dropship -= dt; if (D.dropship <= 0) { D.dropship = Math.max(6, 10 - t / 30) * rnd(0.85, 1.15); if (lim('dropship') < 3) spawn('dropship', { cargo: Math.min(6, 4 + Math.floor(t / 70)) }) }
  D.gunship -= dt; if (D.gunship <= 0) { D.gunship = Math.max(12, 20 - t / 15) * rnd(0.85, 1.15); if (lim('gunship') < 1 + Math.floor(t / 100)) spawn('gunship', { hpK: 1 + t / 240 }) }
  D.striker -= dt; if (D.striker <= 0) { D.striker = Math.max(12, 22 - t / 12) * rnd(0.85, 1.15); if (lim('striker') < 2 + Math.floor(t / 120)) { spawn('striker', { hpK: 1 + t / 300 }); CB_call('Walker Surfacing') } }
}
function CB_call(t) { if (G.mode === 'play' || SHOWCASE) callout(t) }

// ---------- HUD ----------
let hpCells = [];
function buildHUD() {
  const hb = $('hpbar'); for (let i = 0; i < 12; i++) { const c = document.createElement('i'); hb.appendChild(c) } hpCells = [...hb.children];
}
let shownScore = 0;
function hud(dt) {
  shownScore = G.score < shownScore ? G.score : Math.ceil(shownScore + (G.score - shownScore) * Math.min(1, dt * 12)); $('sc').textContent = shownScore.toLocaleString('en-US');
  const c = $('combo'); c.classList.toggle('on', G.mult >= 2); $('cx').textContent = 'x' + G.mult; $('cbar').firstChild.style.width = (G.comboT / 2.4 * 100) + '%';
  $('shbar').firstChild.style.width = (G.sh / G.shMax * 100) + '%'; $('shbar').classList.toggle('down', G.sh <= 0 && G.mode === 'play');
  const k = G.hp / G.hpMax, lit = Math.ceil(k * 12); hpCells.forEach((h, i) => { h.className = i >= lit ? 'off' : k < 0.25 ? 'crit' : k < 0.5 ? 'lo' : '' });
  $('odbar').firstChild.style.width = (G.odT > 0 ? G.odT / 7 * 100 : G.od * 100) + '%';
  $('odtag').textContent = G.odT > 0 ? 'Overdrive' : G.od >= 1 ? 'Overdrive Ready' : 'Overdrive';
  const dm = $('dmg'); dm.style.opacity = Math.max(0, +(dm.style.opacity || 0) - dt * 1.6);
  /* next special: name and charge */
  const busy = SP.warn > 0 || SP.run > 0; $('spname').textContent = SPECIALS[SP.i]; $('spbar').firstChild.style.width = (busy ? 100 : SP.k * 100) + '%'; $('sp').classList.toggle('go', busy);
}
/* closing lock-on rings on every enemy winding up a shot (studio light-gun telegraph) */
const LK = []; const TANH = Math.tan(D2R(25));
function locks() {
  let n = 0;
  for (const e of E.list) { if (!(e.wind > 0) || !e.alive || e.dying) continue; if (n >= 8) break;
    const p = aimAt(e), v = p.clone().project(cam); if (v.z > 1) continue;
    let el = LK[n]; if (!el) { el = document.createElement('div'); el.className = 'lk'; $('locks').appendChild(el); LK.push(el) }
    const d = Math.max(4, p.distanceTo(cam.getWorldPosition(_o))), R = e.k.spheres[0][3] * (e.scale ? e.scale / (e.kind === 'raider' ? 2.45 : 4.4) : 1);
    const px = Math.max(16, R / (d * TANH) * innerHeight / 2) * (1 + 1.6 * (e.wind / e.windMax)) * 2;
    el.style.display = 'block'; el.style.width = el.style.height = px.toFixed(0) + 'px';
    el.style.transform = `translate(${((v.x * 0.5 + 0.5) * innerWidth - px / 2).toFixed(0)}px,${((-v.y * 0.5 + 0.5) * innerHeight - px / 2).toFixed(0)}px)`; n++ }
  for (let i = n; i < LK.length; i++) LK[i].style.display = 'none';
}
let xhT = 0; function xhHit() { xhT = 0.08; $('xh').classList.add('hit') }
SCREEN.flash = k => { const f = $('sflash'); f.style.transition = 'none'; f.style.opacity = k; void f.offsetWidth; f.style.transition = 'opacity .35s ease-out'; f.style.opacity = 0 };
function callout(t) { const c = $('call'); c.textContent = t; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on') }
function popAt(p, txt, big) {
  const v = p.clone().project(cam); if (v.z > 1) return; const d = document.createElement('div'); d.className = 'pop' + (big ? ' big' : ''); d.textContent = txt;
  d.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; d.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px'; $('pops').appendChild(d); setTimeout(() => d.remove(), 800);
}

// ---------- input: absolute pointer (mouse or light gun), wheel and keys; pads move the cursor ----------
const xh = $('xh');
function setAim(px, py) { AIM.x = clamp(px, 0, innerWidth); AIM.y = clamp(py, 0, innerHeight); AIM.nx = AIM.x / innerWidth * 2 - 1; AIM.ny = -(AIM.y / innerHeight * 2 - 1); AIM.last = performance.now() }
setAim(innerWidth / 2, innerHeight * 0.45);
addEventListener('pointermove', e => { setAim(e.clientX, e.clientY); G.demo = G.mode !== 'play' });
addEventListener('pointerdown', e => {
  unlock(); setAim(e.clientX, e.clientY);
  if (G.mode !== 'play') return;
  if (e.button === 0) G.firing = true;
});
addEventListener('pointerup', e => { if (e.button === 0) G.firing = false });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'b' || e.key === 'B') { document.documentElement.classList.toggle('border'); localStorage.bzBorder = document.documentElement.classList.contains('border') ? 1 : 0 }
  if (e.code === 'Space' && G.mode === 'play') G.firing = true;
});
addEventListener('keyup', e => { if (e.code === 'Space') G.firing = false });
if (localStorage.bzBorder === '1') document.documentElement.classList.add('border');
let padPrev = {};
function pads(dt) {
  const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of ps) { if (!p) continue;
    const ax = p.axes[2] ?? 0, ay = p.axes[3] ?? 0, lx = p.axes[0] ?? 0, ly = p.axes[1] ?? 0, dz = v => Math.abs(v) < 0.15 ? 0 : v;
    const mx = dz(ax) || dz(lx), my = dz(ay) || dz(ly); if (mx || my) setAim(AIM.x + mx * Math.abs(mx) * 1500 * dt, AIM.y + my * Math.abs(my) * 1500 * dt);
    const rtb = (p.buttons[7]?.value || 0) > 0.3 || p.buttons[0]?.pressed; 
    if (G.mode === 'play') { if (rtb !== padPrev.rt) G.firing = rtb }
    else if ((p.buttons[0]?.pressed || p.buttons[9]?.pressed) && !padPrev.a) startGame();
    padPrev = { rt: rtb, a: p.buttons[0]?.pressed || p.buttons[9]?.pressed }; break }
}

// ---------- flow ----------
function resetRun() {
  clearEnemies(); G.score = 0; shownScore = 0; G.hp = G.hpMax; G.combo = 0; G.mult = 1; G.comboT = 0; G.od = 0; G.odT = 0; G.t = 0; G.kills = []; G.firing = false; G.sh = G.shMax; G.shT = 9; SP.i = 0; SP.k = 0.47; SP.warn = 0; SP.run = 0; SP.q.length = 0;
  G.dir = { drone: 0.6, dropship: 2.5, gunship: 11, striker: 16 }; document.documentElement.classList.remove('od');
}
function startGame() {
  unlock(); startMusic(); if (!windLoop) windLoop = loop('ambwind', 0.22);
  resetRun(); G.mode = 'play'; G.demo = false; window.jssCursor && jssCursor.play(true); $('title').classList.remove('on'); $('result').classList.remove('on'); $('hud').classList.add('on'); callout('Hold The Line');
}
function gameOver() {
  G.mode = 'over'; window.jssCursor && jssCursor.play(false); G.firing = false; slowMo(0.25, 1.2); explosion(0, EYE - 1, -6, 1.2, { debris: true }); shake(1);
  G.best = Math.max(G.best, G.score); localStorage.bzBest = G.best; $('rs').textContent = G.score.toLocaleString('en-US'); $('rk').textContent = 'Best ' + G.best.toLocaleString('en-US');
  setTimeout(() => { $('result').classList.add('on'); $('hud').classList.remove('on'); G.mode = 'result' }, 1400);
}
$('play').addEventListener('click', startGame); $('again').addEventListener('click', startGame);
function startShowcase() { G.mode = 'demo'; G.demo = true; $('hud').classList.add('on'); resetRun(); if (!windLoop) windLoop = loop('ambwind', 0.22); window.parent?.postMessage({ jssCap: 'Hold the line against the machine army' }, '*') }

// ---------- demo pilot: aims at the nearest threat and works the lasers (title screen and showcase) ----------
const BOT = { tgt: null, t: 0, sx: 0, sy: 0 };
function bot(dt) {
  BOT.t -= dt;
  if (!BOT.tgt || !BOT.tgt.alive || BOT.tgt.dying || BOT.t <= 0) {
    let best = null, bs = 1e9; for (const e of E.list) { if (!e.alive || e.dying || e.state === 'pass') continue; const v = e.pos.clone().project(cam); if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9 || v.z > 1) continue;
      /* the demo pilot lets dropships land their troopers so the showcase shows the whole army */ if (e.kind === 'dropship' && e.state !== 'out' && e.cargo > 0) continue;
      const s = e.pos.length() - (e.kind === 'gunship' ? 80 : e.kind === 'raider' ? 120 : e.kind === 'striker' ? 60 : 0); if (s < bs) { bs = s; best = e } }
    BOT.tgt = best; BOT.t = rnd(1.2, 2.4);
  }
  if (BOT.tgt) { const p = BOT.tgt.pos.clone(); p.y += BOT.tgt.kind === 'raider' ? 3 : BOT.tgt.kind === 'striker' ? 5.5 : 0.5; const v = p.project(cam);
    BOT.sx = damp(BOT.sx, (v.x * 0.5 + 0.5) * innerWidth, 9, dt); BOT.sy = damp(BOT.sy, (-v.y * 0.5 + 0.5) * innerHeight, 9, dt); setAim(BOT.sx, BOT.sy);
    G.firing = true; }
  else { G.firing = false; setAim(damp(AIM.x, innerWidth / 2, 2, dt), damp(AIM.y, innerHeight * 0.45, 2, dt)) }
}

// ---------- frame ----------
let last = performance.now(), capAt = 0, fN = 0;
const UNCAP = Q.has('uncap'), AUTO = Q.has('autoplay'); /* ?autoplay: the demo pilot plays a real run (survival tests) */
function frame(now) {
  requestAnimationFrame(frame);
  /* fixed 60 fps clock: steady on 120/144 Hz screens without drifting to 48 */
  if (!UNCAP) { if (now < capAt - 1) return; capAt = now - capAt > 100 ? now + 1000 / 60 : capAt + 1000 / 60 }
  let rdt = Math.min(0.05, (now - last) / 1000); last = now; CLOCK.real += rdt;
  if (CLOCK.slowT > 0) { CLOCK.slowT -= rdt; if (CLOCK.slowT <= 0) CLOCK.slowK = 1 }
  let dt = rdt * CLOCK.slowK; if (HS.t > 0) { HS.t -= rdt; dt *= 0.05 }
  CLOCK.t += dt; G.t += dt; step(dt, rdt); render(rdt);
}
function step(dt, rdt) {
  pads(rdt);
  const live = G.mode === 'play' || G.mode === 'demo' || G.mode === 'title';
  if (G.mode === 'title' || G.mode === 'demo' || (G.mode === 'play' && AUTO)) bot(dt);
  if (live) director(dt);
  stepEnemies(dt, G.t);
  // view: slides toward the screen edge the crosshair is pushing on (light-gun style), leans a little toward the aim
  const edge = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.72) / 0.28;
  VIEW.yaw = clamp(VIEW.yaw - edge(AIM.nx) * D2R(62) * rdt, D2R(-45), D2R(45));
  VIEW.pitch = clamp(VIEW.pitch + edge(AIM.ny) * D2R(30) * rdt, D2R(-16), D2R(8));
  VIEW.sway = damp(VIEW.sway, -AIM.nx * D2R(2.2), 4, rdt); VIEW.swayY = damp(VIEW.swayY, AIM.ny * D2R(1.4), 4, rdt); VIEW.kick = damp(VIEW.kick, 0, 9, rdt);
  SH.k = Math.max(0, SH.k - rdt * 1.6); const sk = SH.k * SH.k, tt = CLOCK.real * 40;
  yawRig.rotation.y = VIEW.yaw + VIEW.sway + Math.sin(tt * 1.1) * sk * 0.012;
  cam.rotation.set(VIEW.pitch + VIEW.swayY + VIEW.kick + Math.sin(tt * 1.37) * sk * 0.01, 0, Math.sin(tt * 0.9) * sk * 0.008);
  cam.position.set(Math.sin(tt * 1.7) * sk * 0.06, Math.sin(tt * 2.1) * sk * 0.05, 0);
  yawRig.updateMatrixWorld(true); setListener(-(VIEW.yaw));
  // fire
  if (turret) fireStep(dt, aimRay());
  stepSpecials(dt);
  // combo and overdrive
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.mult = 1 } }
  G.kills = G.kills.filter(k => G.t - k < 0.45); if (G.kills.length >= 3 && !G.multiT) { G.multiT = 0.6; slowMo(0.35, 0.45); callout(G.kills.length >= 5 ? 'Massacre' : G.kills.length >= 4 ? 'Quad Kill' : 'Chain Reaction'); musicDuck(0.6); setTimeout(() => musicDuck(1), 500) }
  if (G.multiT) { G.multiT -= dt; if (G.multiT <= 0) G.multiT = 0 }
  if (G.od >= 1 && G.odT <= 0) { G.odT = 7; G.od = 0; document.documentElement.classList.add('od'); callout('Overdrive'); snd('charge', { vol: 0.6 }); shake(0.2) }
  if (G.odT > 0) { G.odT -= dt; if (G.odT <= 0) { G.odT = 0; document.documentElement.classList.remove('od') } }
  if (G.mode === 'play') { G.lastHit += dt; G.shT += dt;
    if (G.shT > 2.4 && G.sh < G.shMax) { if (G.sh <= 0) { callout('Shields Up'); snd('shieldup', { vol: 0.6 }) || snd('charge', { vol: 0.35, rate: 1.3 }) } G.sh = Math.min(G.shMax, G.sh + G.shMax * 0.29 * dt) }
    if (G.lastHit > 6) G.hp = Math.min(G.hpMax, G.hp + dt * 1.5) }
  E.shieldUp = G.mode !== 'play' || G.sh > 0;
  E.cap = G.mode === 'play' ? clamp(2 + Math.floor(G.t / 40), 2, 6) : 3;
  stepShield(dt); locks();
  /* gunship engine drone: one shared loop, as loud as the nearest gunship */
  if (windLoop) { if (!G.rotor) G.rotor = loop('rotor', 0); let v = 0; for (const e of E.list) if (e.kind === 'gunship' && e.alive && !e.dying) v = Math.max(v, Math.min(0.6, 40 / e.pos.length())); G.rotor && G.rotor.set(v, 0.3) }
  E.fireOK = G.mode !== 'play' || G.t > 5; /* a few seconds of grace at the start */
  stepFX(dt);
  W.stepWater(dt);
  // crosshair
  xh.style.transform = `translate(${AIM.x}px,${AIM.y}px)`; xh.classList.toggle('od', G.odT > 0);
  if (xhT > 0) { xhT -= rdt; if (xhT <= 0) xh.classList.remove('hit') }
  hud(rdt);
}
function render(rdt) {
  fN++; if (fN & 1) R.shadowMap.needsUpdate = true; R.info.reset();
  if (window.__dbgCam) { const v = window.__dbgCam; yawRig.rotation.set(0, 0, 0); yawRig.updateMatrixWorld(true); cam.position.set(v[0], v[1] - EYE, v[2]); cam.lookAt(v[3], v[4], v[5]) }
  comp.render(rdt);
}

// ---------- test hook ----------
window.__bz = { gameOver, G, E, AIM, VIEW, T, spawn, setAim, startGame, cam, S, R, turret: () => turret, step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) step(dt, dt) }, render: () => comp.render(0.016), explosion, SP, LITE, GPU, fire: launchSpecial, bigBlast,
  bb: o => { const b = new THREE.Box3().setFromObject(o), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; return [new THREE.Vector3(cx, b.max.y, cz), new THREE.Vector3(cx, b.min.y, cz)] } };
if (Q.get('cam')) { /* debug camera: ?cam=x,y,z,lx,ly,lz */ const v = Q.get('cam').split(',').map(Number); window.__dbgCam = v }

boot();
