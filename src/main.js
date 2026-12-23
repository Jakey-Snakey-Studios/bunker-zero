// Bunker Zero 0.4.0: three sectors, each closed by a mega ship. First-person laser turret against the machine army.
import { THREE, R, S, cam, EYE, CLOCK, HS, SH, FR, every, MAN, rnd, clamp, damp, shake, hitStop, slowMo, LITE, GPU } from './core.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DISH, buildProps, beacons, buildWorld, buildCliffs, buildBunker, buildTurret, buildHedgehogs, groundY, W, TUR } from './world.js';
import { FX, initFX, stepFX, explosion, sparks, beam, beamHit, muzzle, flash, setGround, bolt, flak, impact, bigBlast, later, heavy, clearHeavy, arc, molten, SCREEN } from './fx.js';
import { E, KIND, loadEnemies, spawn, stepEnemies, resetCows, cowsLeft, hitTest, damage, setCallbacks, clearEnemies, blastRadius, wound } from './enemies.js';
import { BOSS, BOSSES, loadBosses, spawnBoss, hitBoss, dieBoss, clearBoss, gunPos } from './boss.js';
import { cutMs, clearDebris, warmDebris } from './debris.js';
import { STAGE, STAGES, DRY, UFO, ICE, CITY } from './stage.js';
import { buildCity, CITY as SIEGE } from './city.js';
import { buildArctic } from './arctic.js';
import { buildSet, buildShore, buildContacts, stepSet, resetDrums, hitDrum, hurtDrum, boost } from './set.js';
import { initShield, shieldHit, stepShield, warmShield } from './shield.js';
import { actx, setMix, loadAudio, unlock, snd, snd3, loop, startMusic, setListener, musicDuck } from './audio.js';

const Q = new URLSearchParams(location.search), AUTO = Q.get('autoplay') ?? null, HUMAN = AUTO === 'human', SHOWCASE = location.hash === '#showcase';
const $ = id => document.getElementById(id), txt = (id, v) => { const e = $(id); if (e.t !== v) e.textContent = e.t = v }; /* text that is set every frame only touches the page when it only touches the page when it changes */
/* bars slide instead of resizing: they are painted once, during loading, and never again */
const bar = (id, k) => { $(id).firstChild.style.transform = `translateX(${(clamp(k, 0, 1) - 1.01) * 100}%)` };const D2R = THREE.MathUtils.degToRad;

// ---------- post: bloom so the lasers and fire burn ----------
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: LITE ? 0 : 4 });
const comp = new EffectComposer(R, rt);
comp.addPass(new RenderPass(S, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.6, 0.5, 0.96) /* 0.3.0: high threshold so only lasers, fire and the sun bloom (Dead Man's Hand found low thresholds grey the frame) */; comp.addPass(bloom);
comp.addPass(new OutputPass());
function resize() { R.setSize(innerWidth, innerHeight); comp.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
addEventListener('resize', () => { fitPR(); resize() });
/* 0.4.0: never draw more pixels than the GPU can hold at 60 fps. Start from a pixel budget, then step down if frames run long */
let prK = 1; const BUDGET = LITE ? 1.3e6 : 3.7e6;
function fitPR() { const want = LITE ? Math.min(devicePixelRatio, 1.25) : Math.min(Math.max(devicePixelRatio, 1.4), 2), px = innerWidth * innerHeight; const pr = Math.min(want, Math.sqrt(BUDGET / px)) * prK; R.setPixelRatio(pr); comp.setPixelRatio(pr) }
fitPR();
/* 0.5.1: judged over 2 seconds of real time against 100 fps, or the screen's own rate if that is lower. Steps down to 80% at most, climbs back
   when there is room, and undoes a step that bought no speed (then the limit is the screen or the processor, not the pixels) */
const FT = { n: 0, ms: 0, cool: 1500, hz: 99, floor: 10, good: 0, fail: 0, was: 0 };
function watchFrames(ms) {
  if (ms > 200) return; if (FT.cool > 0) { FT.cool -= ms; return } FT.n++; FT.ms += ms; FT.hz = Math.min(FT.hz, Math.max(4, ms)); if (FT.ms < 2000) return;
  const avg = FT.ms / FT.n, target = Math.max(FT.floor, FT.hz * 0.98), set = k => { prK = k; fitPR(); resize(); FT.cool = 1500 }; FT.n = FT.ms = 0;
  if (FT.was) { const w = FT.was; FT.was = 0; if (avg > w * 0.95) { FT.floor = Math.max(FT.floor, avg); FT.good = 0; set(Math.min(1, prK / 0.9)); return } }
  if (avg > target * 1.15 && prK > 0.81) { FT.was = avg; FT.good = 0; FT.fail++; set(Math.max(0.8, prK * 0.9)) }
  else if (avg < target * (target > 10 ? 1.04 : 0.85) && prK < 1 && FT.fail < 4) { if (++FT.good >= 6) { FT.good = 0; set(Math.min(1, prK / 0.9)) } }
}

// ---------- game state ----------
const G = { mode: 'title', score: 0, best: +(localStorage['bzBest' + (STAGE.id === 'coast' ? '' : '_' + STAGE.id)] || 0), hp: 100, hpMax: 100, sh: 150, shMax: 150, shT: 9, lastHit: 9, combo: 0, comboT: 0, mult: 1, od: 0, odT: 0, t: 0,
  firing: false, fireCd: 0, kills: [], dir: { drone: 1.5, dropship: 6, gunship: 18, striker: 30 }, demo: true };
const AIM = { x: 0, y: 0, nx: 0, ny: 0, out: false, last: 0 };
const VIEW = { yaw: 0, pitch: D2R(-3), sway: 0, swayY: 0, kick: 0 };
let turret = null;
const yawRig = new THREE.Group(); yawRig.position.set(0, EYE, 0); S.add(yawRig); yawRig.add(cam);

if (ICE) document.documentElement.classList.add('ice'); /* white HUD over snow: a soft dark band behind it */
// ---------- loading ----------
async function boot() {
  initFX(); initShield(); buildWorld(); buildBunker(); buildHedgehogs(); setGround(groundY);
  const [tt] = await Promise.all([buildTurret(), buildCliffs(), buildProps(), ICE && buildArctic(), CITY && buildCity(), !DRY && buildShore(), buildSet(), loadEnemies(), loadBosses(), loadAudio()]);
  turret = tt; setupTurret(); buildContacts();
  for (const t = performance.now(); MAN.pending > 0 && performance.now() - t < 15000;) await new Promise(r => setTimeout(r, 30));
  warmUp(); buildHUD(); try { await warmHud() } catch (e) { console.warn('hud warm-up', e) }
  $('load').classList.add('done');
  if (SHOWCASE) { document.documentElement.classList.remove('sc-wait'); $('title').classList.remove('on'); startShowcase() }
  window.__ready = true; if (sessionStorage.bzGo && !SHOWCASE) { delete sessionStorage.bzGo; startGame() }
  requestAnimationFrame(frame);
}

/* Draw one of everything through the real pipeline, behind the loading screen. Compiling against the bare canvas (as 0.3 did)
   builds different shader versions than the game uses, so the first gunship froze the game for over a second. */
/* the browser prepares every HUD piece the first time it is drawn, a 100-200 ms stall just as play began. Draw them all once
   behind the loading screen (a hair see-through, or the browser skips what is fully covered). */
async function warmHud() {
  const L = $('load'), on = ['hud', 'secbar', 'bossbar', 'pbtn', 'combo'].map($), hold = [L, ...on, $('pause'), $('result')].map(e => [e, e.style.cssText]);
  L.style.transition = 'none'; L.style.opacity = 0.985; for (const e of [...on, $('pause'), $('result')]) { e.style.transition = 'none'; e.style.opacity = 1; e.classList.add('on') }
  callout('Sector 1 Incoming'); $('bname').textContent = 'Mega Carrier'; popAt(new THREE.Vector3(0, 30, -120), '+100'); popAt(new THREE.Vector3(20, 30, -120), '+1000', 1); SCREEN.flash(0.5); $('shbar').classList.add('down'); $('sp').classList.add('go'); $('xh').classList.add('hit');
  /* bars start empty: draw each part-full now, or the first sliver stalls the first hit of the run by 150 ms */
['cbar', 'shbar', 'spbar', 'odbar', 'bhp', 'secfill'].forEach((b, i) => bar(b, 0.2 + i * 0.13)); txt('sc', '1,234,567,890'); txt('cx', 'x10'); $('combo').classList.add('on');
  const lk = document.createElement('div'); lk.className = 'lk'; lk.style.cssText = 'display:block;width:180px;height:180px;transform:translate(300px,300px)'; $('locks').appendChild(lk);
  /* full, then half faded: a fading group is drawn a different way and needs its own preparation */
  for (let i = 0; i < 20; i++) { if (i === 9) { for (const e of [...on, $('pause'), $('result'), $('title')]) e.style.opacity = 0.5; $('shbar').classList.remove('down') } if (i === 13) { $('pause').classList.remove('on'); $('result').classList.remove('on'); $('hud').style.opacity = 1 } lk.style.width = lk.style.height = 180 - i * 6 + 'px'; await new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); render(0.016); r() }) }) }
  for (const b of ['cbar', 'spbar', 'odbar', 'bhp', 'secfill']) bar(b, 0); lk.remove(); $('title').style.opacity = ''; for (const c of ['shbar', 'sp', 'xh']) $(c).classList.remove('down', 'go', 'hit');
  for (const [e, c] of hold) e.style.cssText = c; for (const e of [...on, $('pause'), $('result')]) e.classList.remove('on'); $('call').classList.remove('on'); $('pops').textContent = '';
}
function warmUp() {
  SIEGE.crush = (x, z) => blastRadius(new THREE.Vector3(x, 2, z), 30, 24);
  const all = ['drone', 'gunship', 'dropship', 'raider', 'striker', ...(CITY ? ['striker'] : [])].map(k => { const e = spawn(k); e.pos.set(rnd(-6, 6), EYE + 2, -30); e.obj.position.copy(e.pos); return e });
  const bs = BOSSES.map((b, i) => { const e = spawnBoss(i); e.pos.set(0, EYE + 20, -170); e.obj.position.copy(e.pos); return e });
  /* same step the game takes: draws the drone batch and fills the effect pools */
  stepEnemies(0.0001, 0);
  warmDebris(new THREE.Vector3(0, EYE, -20)); warmShield(true);
  bigBlast(0, EYE, -25, 1); flak(0, EYE, -25); impact(0, EYE, -25); bolt(0, EYE, -20, 0, EYE, -40, [0.3, 0.9, 1]); beam(0, EYE, -20, 0, EYE, -40, [0.3, 0.9, 1], 1); FX.ebolts.add({ A: [0, EYE, -20], B: [0, EYE, -30], life: 1, w: 1, c: [1, 0, 0] }); FX.scorch.add(0, -30, 2);
  WELL.m.position.set(0, EYE, -30); WELL.m.visible = true; for (let i = 0; i < 3; i++) heavy({ A: new THREE.Vector3(i, EYE, -10), B: new THREE.Vector3(i, EYE, -40), w0: 1, w1: 1, col: [0, 1, 1], life: 9 });
  stepFX(0.001); warmDebris(new THREE.Vector3(0, EYE, -20));
  FX.rings.add(0, -30, 2, 0, 1, new THREE.Color(1, 0.4, 0.1)); /* the ground shockwave, tinted as in play: undrawn here, the first big crash stalled on it */
  const cull = []; S.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o) } });
  R.shadowMap.needsUpdate = true; comp.render(0.016); R.shadowMap.needsUpdate = true; comp.render(0.016);
  const gl = R.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  cull.forEach(o => { o.frustumCulled = true }); warmShield(false); WELL.m.visible = false; clearHeavy(); clearEnemies(); clearBoss(); clearDebris(); for (const k of ['boom', 'fire', 'smoke', 'puff', 'flashS', 'glow', 'lines', 'beams', 'ebolts', 'pbeam']) FX[k].clear(); FX.scorch.clear(); FX.rings.clear();
  E.stats.spawn = {}; HS.t = 0; SH.k = 0; CLOCK.slowT = 0; CLOCK.slowK = 1; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true;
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

// ---------- weapon: one heavy beam on one trigger ----------
/* the beam swells on in 0.15 s, throbs with every damage tick, lags a little behind a fast sweep, and burns whatever it touches */
const BM = { k: 0, dir: null, last: new THREE.Vector3(), loop: null, was: false };
function muzzleHeat(col) { muzzle(T.muz.x, T.muz.y, T.muz.z, col, 0.16) }
function beamStep(dt, dist, onHit, col, od) {
  const on = G.firing && (G.mode === 'play' || G.mode === 'demo' || G.mode === 'title'); BM.k = Math.max(0, Math.min(1, BM.k + (on ? dt / 0.15 : -dt / 0.1))); T.pulse = Math.max(0, (T.pulse || 0) - dt * 9);
  if (!BM.loop && windLoop) BM.loop = loop('beamloop', 0); if (BM.loop && BM.loop.set) { BM.loop.set(G.mode === 'play' || G.mode === 'demo' ? BM.k * (od ? 0.62 : 0.46) : 0, 0.03); BM.loop.rate && BM.loop.rate((od ? 1.22 : 1) * (0.92 + 0.1 * BM.k)) }
  if (on && !BM.was && G.mode === 'play') { snd('beamfire', { vol: 0.3, rate: 1.25 }); shake(0.06) } BM.was = on;
  const aim = _d.copy(_p).sub(T.muz).normalize(); if (!BM.dir) BM.dir = aim.clone(); BM.dir.lerp(aim, 1 - Math.exp(-13 * dt)).normalize(); { const an = BM.dir.angleTo(aim); if (an > 0.075) BM.dir.lerp(aim, 1 - 0.075 / an).normalize() } /* bends, never hooks */
  if (BM.k <= 0.01) return; const d = Math.min(dist, 700), A = T.muz.clone(), B = _p.clone(); if (dist > 700) B.copy(A).addScaledVector(aim, 700);
  const C = A.clone().addScaledVector(BM.dir, d * 0.55), k = BM.k * (1 + 0.32 * T.pulse) * (od ? 1.55 : 1) * (0.96 + 0.08 * Math.random());
  heavy({ A, B, C, w0: 0.27 * k, w1: Math.min(4.4, 0.42 + d * 0.0185) * k, col: od ? [0.75, 0.85, 1] : [0.08, 0.72, 1], k: BM.k, s: od ? 1.9 : 1.2 });
  if (dist > 900) return; const f = Math.min(2.6, 0.8 + d * 0.012) * BM.k * (1 + 0.2 * T.pulse);
  FX.glow.add({ x: B.x, y: B.y, z: B.z, life: 0.02, s0: 6.5 * f, s1: 6.5 * f, c: od ? [0.4, 0.6, 1] : col, a0: 0.4, a1: 0.4 }); FX.glow.add({ x: B.x, y: B.y, z: B.z, life: 0.02, s0: 2.2 * f, s1: 2.2 * f, c: [1, 1, 1], a0: 0.8, a1: 0.8 });
  if (Math.random() < dt * 40) sparks(B.x, B.y, B.z, 2, onHit ? [1, 0.75, 0.4] : [0.6, 0.95, 1], 15, 0.8);
  /* a molten line across the ground, one mark every 1.4 m */
  if (!onHit && (DRY || B.z > -72) && B.distanceTo(BM.last) > 1.4) { BM.last.copy(B); molten(B.x, B.y, B.z, 1.5 * f) }
  if (every(0.3)) flash(B.x, B.y + 1, B.z, 5 * f, 0.12, 0x58d8ff, 34);
}
const COL = () => G.odT > 0 ? [0.95, 0.98, 1] : [0.25, 0.9, 1];
let windLoop = null;
function fireStep(dt, ray) {
  const od = G.odT > 0, col = COL();
  const hit = hitTest(ray.origin, ray.direction);
  const gT = groundHit(ray.origin, ray.direction);
  let drum = hitDrum(ray.origin, ray.direction); if (drum && drum.t > Math.min(gT, hit ? hit.t : 1e9)) drum = null;
  const tHit = drum ? drum.t : hit && hit.t < gT ? hit.t : gT; _p.copy(ray.origin).addScaledVector(ray.direction, tHit);
  stepTurret(dt, _p);
  G.fireCd -= dt;
  if (G.firing && G.fireCd <= 0) {
    /* 0.3.0 blaster: the hit is decided on the trigger (light-gun fair, no leading); the bolt flies, and damage plus flak land on arrival */
    G.fireCd += od ? 1 / 14 : 1 / 10; if (G.fireCd < -0.05) G.fireCd = 0;
    G.shots++;
    if (drum) { xhHit(); G.hits++; impact(_p.x, _p.y, _p.z, 0.9); if (hurtDrum(drum.s, od ? 2 : 1) && G.mode === 'play') { const pts = 250 * G.mult; G.score += pts; popAt(_p, '+' + pts, false) } }
    else if (hit && hit.t < gT) { const e = hit.e, weak = hit.weak, gun = hit.gun, end = _p.clone(); xhHit(); G.hits++;
      const big = e.kind === 'boss' ? 2.4 : e.kind === 'drone' || e.kind === 'raider' ? 0.8 : 1.25; impact(end.x, end.y, end.z, big * (od ? 1.25 : 1)); if (!e.dying && !e.gone) wound(e, end);
      /* arcs jump off the struck machine to its neighbours */
      if (G.shotN % (od ? 2 : 3) === 0) { let nb = null, nd = od ? 34 : 24; for (const o of E.list) { if (o === e || !o.alive || o.dying || o.kind === 'boss') continue; const d = o.pos.distanceTo(end); if (d < nd) { nd = d; nb = o } } if (nb) { arc(end, aimAt(nb), [0.45, 0.95, 1], 0.3); damage(nb, od ? 1.2 : 0.7, 'chain'); snd('zap', { vol: 0.12, rate: rnd(1.2, 1.6) }) } }
      score(e, damage(e, (weak ? 1.6 : 1) * (od ? 2.6 : 1.4), 'pulse', gun), weak); blastRadius(end, od ? 5 : 3.2, od ? 1.3 : 0.6, e); snd3('flak' + (1 + (Math.random() * 3 | 0)), end.x, end.y, end.z, { vol: 0.32, rate: rnd(0.9, 1.1), ref: 50 });
    } else if (tHit < 900) { const end = _p; blastRadius(end, 3.4, 0.6); if (!DRY && end.y < 0.6 && end.z < -60) { for (let i = 0; i < 3; i++) FX.puff.add({ x: end.x + rnd(-1, 1), y: 0.3, z: end.z, vx: rnd(-2, 2), vy: rnd(6, 13), vz: rnd(-2, 2), life: rnd(0.8, 1.3), s0: 1.2, s1: 5, c: [0.95, 0.97, 1], a0: 0.6, a1: 0, drag: 1, grav: 12 }) } else { flak(end.x, end.y, end.z, 0.7); groundFX(end, 0.7); if (Math.random() < 0.35) FX.scorch.add(end.x, end.z, rnd(1.4, 2.4)) } }
    T.pulse = 1; muzzleHeat(col);
    T.recoil = Math.min(1, T.recoil + 0.34); T.heat = Math.min(1, T.heat + 0.12); VIEW.kick += 0.0032; shake(0.02);
    G.shotN = (G.shotN || 0) + 1; snd('blast' + (1 + G.shotN % 4), { vol: 0.2, rate: rnd(0.8, 0.88) * (od ? 1.08 : 1) });
  }
  beamStep(dt, tHit, !!(drum || (hit && hit.t < gT)), col, od);
  return _p;
}

// ---------- specials: charge on their own, call out, then fire themselves. The game picks the one that suits the screen ----------
const SPECIALS = ['Sky Sweep', 'Lance Volley', 'Beach Strike', 'Gravity Well'];
const SP = { i: 0, k: 0, warn: 0, run: 0, q: [], t: 0, fn: null, last: -1 };
const live = e => e.alive && !e.dying && e.state !== 'pass', FLY = { drone: 1, gunship: 1, dropship: 1 };
const onScreen = p => { const v = _o.copy(p).project(cam); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.1 };
function pickSpecial() {
  let air = 0, dr = 0, gr = 0, hv = 0, bs = 0; for (const e of E.list) { if (!live(e) || !onScreen(e.pos)) continue; if (FLY[e.kind]) air++; if (e.kind === 'drone') dr++; if (e.kind === 'raider') gr++; if (e.kind === 'striker') { gr += 2; hv++ } if (e.kind === 'gunship' || e.kind === 'dropship') hv++; if (e.kind === 'boss') bs = 1 }
  const w = [air + bs * 3, hv * 2.6 + bs * 6, gr * 2 + bs * 4, dr >= 5 ? dr * 1.15 : 0]; let b = 0, m = -1; w.forEach((v, n) => { v = v * rnd(0.85, 1.15) + (n === SP.last ? -100 : 0); if (v > m || !n && m < 0) { m = v; b = n } }); return b;
}
function stepSpecials(dt) {
  if (G.mode !== 'play' && G.mode !== 'demo') return;
  if (SP.warn > 0) { SP.warn -= dt; if (SP.warn <= 0) launchSpecial(); return }
  if (SP.run > 0) { SP.run -= dt; SP.t += dt; if (SP.fn) SP.fn(Math.min(1, SP.t / SP.dur), dt); while (SP.q.length && SP.q[0].at <= SP.t) SP.q.shift().fn(); if (SP.run <= 0) { SP.q.length = 0; SP.fn = null; SP.last = SP.i; WELL.m.visible = false; SP.i = pickSpecial() } return }
  SP.k = Math.min(1, SP.k + dt / 14 * boost());
  if (SP.k >= 1 && E.list.some(e => live(e) && onScreen(e.pos))) { SP.k = 0; SP.warn = 1; SP.i = pickSpecial(); callout(SPECIALS[SP.i] + ' Incoming'); snd('charge', { vol: 0.5, rate: 1.2 }); snd('alarm', { vol: 0.25 }) }
}
function aimAt(e) { if (e.kind === 'boss') { const g = e.guns.find(q => q.st === 'wind' && !q.dead) || e.guns.find(q => q.open && !q.dead); return g ? gunPos(e, g) : e.pos.clone() } const p = e.pos.clone(); p.y += e.kind === 'raider' ? 3 * e.scale / 2.45 : e.kind === 'striker' ? 5.5 * e.scale / 4.4 : 0.6; return p }
const WELL = { m: new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0x05010c, toneMapped: false })) }; WELL.m.visible = false; S.add(WELL.m);
function launchSpecial() {
  const name = SPECIALS[SP.i]; SP.t = 0; SP.q = []; SP.fn = null; musicDuck(0.6); setTimeout(() => musicDuck(1), 1800);
  const at = (t, fn) => SP.q.push({ at: t, fn }), run = d => { SP.run = SP.dur = d }, vol = { vol: 0.85 };
  if (name === 'Sky Sweep') {
    /* two roof emitters scissor across the whole sky, each hunting the height of whatever it is about to cross */
    run(2.1); snd('sweep', vol); snd('mega', { vol: 0.45, rate: 0.9 }); shake(0.3);
    const em = [-1, 1].map(s => ({ s, p: new THREE.Vector3(s * 9, EYE + 3.2, -1), el: D2R(9), cut: new Set(), a: 0 })), col = [0.5, 0.3, 1];
    SP.fn = (u, dt) => { shake(0.02 * FR.k); for (const m of em) { const e0 = u * u * (3 - 2 * u); m.a = VIEW.yaw * -1 + m.s * D2R(52) * (1 - 2 * e0); let near = 0.16, want = D2R(9) + Math.sin(u * 9 + m.s) * D2R(3), len = 420;
      for (const e of E.list) { if (!live(e) || !(FLY[e.kind] || e.kind === 'boss')) continue; const p = e.kind === 'boss' ? e.pos : aimAt(e), dx = p.x - m.p.x, dz = p.z - m.p.z, da = Math.abs(Math.atan2(dx, -dz) - m.a), dist = Math.hypot(dx, dz), wide = e.kind === 'boss' ? 0.3 : 0.05 + e.k.size * 1.6 / dist;
        if (da < near && e.kind !== 'boss') { near = da; want = Math.atan2(p.y - m.p.y, dist) } else if (e.kind === 'boss' && near === 0.16 && da < wide) { want = Math.atan2(p.y - m.p.y, dist); len = dist }
        if (da < wide && !m.cut.has(e)) { m.cut.add(e); const q = p.clone(); later(rnd(0, 0.06), () => { if (!live(e)) return; impact(q.x, q.y, q.z, 2); flash(q.x, q.y, q.z, 8, 0.2, 0xa070ff, 50); damage(e, e.kind === 'drone' ? 99 : e.kind === 'boss' ? 60 : 38, 'special') }) } }
      m.el = damp(m.el, want, 26, dt); const c = Math.cos(m.el) * len, B = new THREE.Vector3(m.p.x + Math.sin(m.a) * c, m.p.y + Math.sin(m.el) * len, m.p.z - Math.cos(m.a) * c), k = Math.min(1, u * 9, (1 - u) * 9);
      heavy({ A: m.p, B, w0: 0.6 * k, w1: 7 * k, col, k, s: 1.6 }) } };
  } else if (name === 'Lance Volley') {
    /* six piercing lances at the heaviest machines on screen; each one arcs on to the neighbours */
    run(1.7); const w = { boss: 9, striker: 5, gunship: 4, dropship: 3, raider: 2, drone: 1 };
    const tg = E.list.filter(e => live(e) && onScreen(e.pos)).sort((a, b) => w[b.kind] - w[a.kind] || a.pos.length() - b.pos.length()).slice(0, 6);
    /* against a mega ship half the volley goes into it */ if (tg[0] && tg[0].kind === 'boss') tg.splice(1, 0, tg[0], tg[0]); tg.length = Math.min(6, tg.length); while (tg.length && tg.length < 6) tg.push(tg[tg.length % Math.max(1, tg.length)]);
    tg.forEach((e, n) => at(0.05 + n * 0.25, () => { const t = live(e) ? e : E.list.find(q => live(q) && onScreen(q.pos)); if (t) lanceAt(aimAt(t)) }));
  } else if (name === 'Gravity Well') {
    /* a black star opens in the flock, drags every flier in, then collapses */
    run(2.5); const f = E.list.filter(e => live(e) && FLY[e.kind] && onScreen(e.pos)), c = f.reduce((a, e) => a.add(e.pos), new THREE.Vector3()).divideScalar(Math.max(1, f.length)); if (!f.length) c.set(0, EYE + 12, -70); c.set(clamp(c.x, -38, 38), clamp(c.y, EYE + 8, EYE + 24), clamp(c.z, -85, -50));
    heavy({ A: T.muz.clone(), B: c.clone(), w0: 0.4, w1: 1.6, col: [0.6, 0.25, 1], life: 0.4 }); snd('lance', { vol: 0.6, rate: 0.7 }); snd('bcharge', { vol: 0.9, rate: 0.6 }); WELL.m.position.copy(c);
    SP.fn = (u, dt) => { const k = Math.min(1, u * 5) * (u > 0.88 ? Math.max(0.05, (1 - u) / 0.12) : 1), r = 5.2 * k * (1 + 0.05 * Math.sin(SP.t * 40)); WELL.m.visible = true; WELL.m.scale.setScalar(r); shake(0.018 * FR.k);
      const V = _o.copy(cam.getWorldPosition(new THREE.Vector3())).sub(c).normalize(), bx = c.x - V.x * r * 1.3, by = c.y - V.y * r * 1.3, bz = c.z - V.z * r * 1.3; FX.glow.add({ x: bx, y: by, z: bz, life: 0.02, s0: r * 5.6, s1: r * 5.6, c: [0.55, 0.2, 1], a0: 1, a1: 1 }); FX.glow.add({ x: bx, y: by, z: bz, life: 0.02, s0: r * 3.1, s1: r * 3.1, c: [1, 0.85, 1], a0: 1, a1: 1 });
      for (let i = 0; i < 5; i++) { if (!every(1)) continue; const a = rnd(0, 6.28), b = rnd(-0.8, 0.8), R0 = rnd(18, 44), d = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), p = c.clone().addScaledVector(d, R0), sp = rnd(60, 95); FX.lines.add({ p: [p.x, p.y, p.z], v: [-d.x * sp + d.z * 18, -d.y * sp, -d.z * sp - d.x * 18], len: 4, life: R0 / sp * 0.85, w: 0.22, c: [0.75, 0.5, 1] }) }
      for (const e of E.list) { if (!live(e) || !FLY[e.kind]) continue; const d = e.pos.distanceTo(c), R = 95; if (d > R || d < 1) continue; const g = (e.kind === 'drone' ? 3.4 : 1.1) * dt * Math.min(1, u * 4); _d.copy(c).sub(e.pos); e.pos.addScaledVector(_d, Math.min(0.5, g)); e.pos.x += -_d.z / d * 26 * dt; e.pos.z += _d.x / d * 26 * dt; if (Math.random() < dt * 5) arc(e.pos.clone(), c, [0.7, 0.4, 1], 0.25); if (d < 7 && e.kind === 'drone') damage(e, 99, 'special') } };
    at(2.42, () => { WELL.m.visible = false; bigBlast(c.x, c.y, c.z, 2.8); FX.glow.add({ x: c.x, y: c.y, z: c.z, life: 0.5, s0: 90, s1: 30, c: [0.6, 0.3, 1], a0: 1, a1: 0 }); snd('strikeslam', { vol: 0.8, rate: 0.75 }); shake(0.8);
      for (const e of E.list.slice()) if (live(e)) { const d = e.pos.distanceTo(c); if (d < 62) damage(e, e.kind === 'boss' ? 90 : 60 * (1 - d / 90), 'special') } });
  } else {
    /* one pillar of light from orbit walks the ground from flank to flank through every trooper and walker; over a mega ship it walks the hull */
    run(2.7); snd('strikewhistle', { vol: 0.8 }); snd('mega', { vol: 0.5, rate: 0.7 }); const col = [1, 0.62, 0.2], B0 = BOSS.cur, s = Math.random() < 0.5 ? -1 : 1, gnd = E.list.filter(e => live(e) && (e.kind === 'raider' || e.kind === 'striker'));
    const ship = B0 && B0.alive && !B0.dying && gnd.length < 4, g = new THREE.Vector3(s * -48, 0, -45); let tick = 0;
    SP.fn = (u, dt) => { const e0 = u, k = Math.min(1, u * 8, (1 - u) * 8), x = s * (-48 + 96 * e0); let z = -46 + Math.sin(u * 8) * 14;
      if (ship) { const p = B0.inner.localToWorld(B0.giant ? new THREE.Vector3(B0.b.h * (0.4 - 0.8 * e0) * s, B0.b.h * 0.04, B0.b.h * 0.12) : new THREE.Vector3(0, 0, B0.b.len * (0.42 - 0.84 * e0))); g.copy(p) } else { let nd = 16; for (const e of gnd) if (live(e) && Math.abs(e.pos.x - x) < nd) { nd = Math.abs(e.pos.x - x); z = e.pos.z } g.x = x; g.z = damp(g.z, Math.min(-24, z), 12, dt); g.y = Math.max(0, groundY(g.x, g.z)) }
      const top = new THREE.Vector3(g.x * 0.7 + 24, 460, g.z - 90); heavy({ A: top, B: g.clone(), w0: 16 * k, w1: (ship ? 9 : 5.4) * k, col, k, s: 1.3 }); FX.glow.add({ x: g.x, y: g.y + 1, z: g.z, life: 0.02, s0: 34 * k, s1: 34 * k, c: col, a0: 0.85, a1: 0.85 }); shake(0.05 * FR.k); if (!ship && every(0.6)) molten(g.x + rnd(-3, 3), g.y, g.z + rnd(-3, 3), rnd(4, 7));
      tick -= dt; if (tick <= 0 && k > 0.5) { tick = Math.max(-0.02, tick) + 0.13; explosion(g.x + rnd(-3, 3), g.y, g.z + rnd(-3, 3), rnd(0.9, 1.5), { debris: Math.random() < 0.5, loud: Math.random() < 0.6 }); if (!ship) FX.scorch.add(g.x, g.z, rnd(3.5, 5)); snd3('strikeslam', g.x, g.y, g.z, { vol: 0.35, rate: rnd(0.9, 1.2), ref: 90 }); if (ship) { if (B0.alive && !B0.dying) damage(B0, 13, 'special') } else blastRadius(g, 15, 22) } };
  }
}
function lanceAt(target) {
  const col = G.odT > 0 ? [0.8, 0.9, 1] : [0.1, 0.8, 1], o = T.muz.clone(), d = target.clone().sub(o).normalize();
  const gT = Math.min(groundHit(o, d), 900), hits = hitTest(o, d, gT, true), end = o.clone().addScaledVector(d, gT);
  heavy({ A: o, B: end, w0: 0.5, w1: Math.min(8, 1.6 + gT * 0.02), col, life: 0.42, s: 2 }); muzzle(o.x, o.y, o.z, col, 0.6); flash(o.x, o.y, o.z, 8, 0.25, 0x7fe8ff, 30);
  T.recoil = 1.5; VIEW.kick += 0.026; shake(0.32);
  snd('lance', { vol: 0.8, rate: rnd(0.92, 1.02) }) || snd('mega', { vol: 0.6 }); snd('bigboom', { vol: 0.25, rate: 1.3 }); snd('zap', { vol: 0.4, rate: rnd(0.8, 1.1) });
  let n = 0; const seen = new Set(); for (const h of hits) { const pt = o.clone().addScaledVector(d, h.t); seen.add(h.e); impact(pt.x, pt.y, pt.z, h.e.kind === 'boss' ? 4 : 2); sparks(pt.x, pt.y, pt.z, 12, [0.7, 0.95, 1], 20, 1); if (damage(h.e, 52 * (h.weak ? 1.5 : 1), 'special', h.gun)) n++;
    let from = pt; E.list.filter(q => live(q) && !seen.has(q) && q.kind !== 'boss' && q.pos.distanceTo(pt) < 48).sort((a, b) => a.pos.distanceTo(pt) - b.pos.distanceTo(pt)).slice(0, 3).forEach(q => { seen.add(q); const t = aimAt(q); arc(from, t, [0.5, 0.95, 1], 0.6); from = t; if (damage(q, 18, 'special')) n++ }) }
  if (gT < 899) { explosion(end.x, end.y, end.z, 0.8, { debris: false }); blastRadius(end, 8, 7) }
  if (n >= 2) callout(n >= 3 ? 'Skewered x' + n : 'Double Pierce');
}
function odBlast(p) { if (Math.random() < 0.35) { explosion(p.x, p.y, p.z, 0.35, { debris: false, loud: false }); blastRadius(p, 4, 1.5) } }
function groundFX(p, k) {
  if (Math.random() > k) return;
  if (p.y < 0.6 && p.z < -60) FX.puff.add({ x: p.x, y: 0.3, z: p.z, vx: rnd(-1, 1), vy: rnd(4, 9), vz: rnd(-1, 1), life: 0.9, s0: 0.8, s1: 3, c: STAGE.wet, a0: 0.6, a1: 0, drag: 1, grav: 12 });
  else FX.puff.add({ x: p.x, y: p.y + 0.3, z: p.z, vx: rnd(-1, 1), vy: rnd(1, 3), vz: rnd(-1, 1), life: 0.8, s0: 0.6, s1: 2.6, c: STAGE.dust || [0.7, 0.62, 0.54], a0: 0.55, a1: 0, drag: 2 });
}

// ---------- scoring, combo, overdrive ----------
function score(e, killed, weak) {
  G.od = Math.min(1, G.od + (G.odT > 0 ? 0 : (weak ? 0.006 : 0.004)));
  if (!killed) return false;
  return true;
}
const CBK = {
  onKill(e, src) {
    if (G.mode === 'over') return;
    G.killN++;
    G.combo++; G.comboT = 2.4; G.mult = Math.min(10, 1 + Math.floor(G.combo / 5));
    const pts = e.k.score * G.mult; G.score += pts; G.od = G.odT > 0 ? G.od : Math.min(1, G.od + e.k.score / 4000);
    popAt(e.pos, '+' + pts, e.k.score >= 500); G.kills.push(G.t); if (SP.warn <= 0 && SP.run <= 0) SP.k = Math.min(1, SP.k + e.k.score / 6000);
    if (src === 'chain') { G.chains = (G.chains || 0) + 1 }
    if (e.kind === 'gunship') callout('Gunship Down'); else if (e.kind === 'dropship') callout(e.cargo > 0 ? 'Dropship Down, All Aboard' : 'Dropship Down'); else if (e.kind === 'striker') callout(e.tank ? 'Tank Down' : 'Walker Down'); else if (e.kind === 'boss') callout(e.b.name + ' Going Down');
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
  hitBoss, dieBoss,
  onCow(c, saved) { if (G.mode !== 'play') return; if (saved) { const pts = 2500 * G.mult; G.score += pts; popAt(c.o.position, '+' + pts, true); callout(STAGE.side.saved) } else callout(STAGE.side.lost) },
  onCall(t) { if (G.mode === 'play' || SHOWCASE) callout(t) },
};
setCallbacks(CBK);

// ---------- director: three sectors; each is a wave fight, then a mega ship ----------
const SECT = [{ t: 80, name: 'Sector 1' }, { t: 90, name: 'Sector 2' }, { t: 95, name: 'Sector 3' }];
function director(dt) {
  const D = G.dir, lim = k => E.list.filter(e => e.kind === k && !e.dying).length, sec = G.sector, demo = G.mode === 'demo', title = G.mode === 'title';
  G.secT += dt; const len = demo ? 38 : title ? 1e9 : SECT[sec].t, u = Math.min(1, G.secT / len);
  if (G.phase === 'wave' && G.secT >= len) { G.phase = 'warn'; G.phT = 2.6; callout(BOSSES[sec].name + ' Incoming'); snd('alarm', { vol: 0.5 }); snd('charge', { vol: 0.4, rate: 0.6 }) }
  if (G.phase === 'warn') { G.phT -= dt; if (G.phT <= 0) { G.phase = 'boss'; spawnBoss(sec, demo ? 0.4 : 1) } }
  if (G.phase === 'clear') { G.phT -= dt; if (G.phT <= 0) { if (sec >= 2 && !demo) { victory(); return } G.sector = (sec + 1) % 3; G.secT = 0; G.phase = 'wave'; callout(SECT[G.sector].name); D.drone = 0.4; D.dropship = 3; D.gunship = 9; D.striker = 14 } return }
  if (G.phase !== 'wave') return; /* the ship launches its own drones */
  const t = sec * 55 + u * 60; /* pressure: rises through a sector and from sector to sector */
  /* drone flocks arrive in beats; the next comes when the last is thinned out (or after a short wait) */
  const liveDrones = E.list.filter(e => e.kind === 'drone' && !e.dying && e.state !== 'pass').length;
  D.drone -= dt; const gap = Math.max(4, 8 - t / 45); if (D.drone <= 0 || (liveDrones < 3 && D.drone < gap - 2.2)) { D.drone = gap; if (liveDrones < 20) flock(Math.min(8, 4 + Math.floor(t / 40) + (Math.random() < 0.5 ? 1 : 0))) }
  D.dropship -= dt; if (D.dropship <= 0) { D.dropship = Math.max(8, 13 - t / 40) * rnd(0.85, 1.15); if (lim('dropship') < 2 && lim('raider') < 9) spawn('dropship', { cargo: 3 + Math.min(2, sec) }) }
  D.gunship -= dt; if (D.gunship <= 0) { D.gunship = Math.max(13, 20 - t / 20) * rnd(0.85, 1.15); if (lim('gunship') < 1 + (sec > 0 ? 1 : 0)) spawn('gunship', { hpK: 1 + sec * 0.15 }) }
  D.striker -= dt; if (D.striker <= 0 && u < 0.85) { D.striker = Math.max(18, 28 - t / 20) * rnd(0.85, 1.15); if (lim('striker') < 1 + (sec > 1 ? 1 : 0)) { spawn('striker', { hpK: 1 + sec * 0.12 }); CB_call('Walker Surfacing') } }
}
function flock(n, from) { const a = rnd(-0.9, 0.9); for (let i = 0; i < n; i++) { const e = spawn('drone', { ang: a + rnd(-0.22, 0.22), dist: rnd(100, 125) }); if (from) { e.pos.copy(from).add(new THREE.Vector3(rnd(-10, 10), -8, 12)); e.vel.set(rnd(-14, 14), rnd(-8, 4), 24) } } }
BOSS.launch = (e, n) => { if (E.list.filter(q => q.kind === 'drone' && !q.dying).length < 9) flock(n, e.pos) };
E.call = t => CB_call(t);
E.beamHit = (dmg, p) => { SH.k = Math.min(SH.k, 0.7); CBK.onBunkerHit(dmg, p) };
BOSS.onGun = (e, p) => { if (G.mode !== 'play') return; const pts = 1000 * G.mult; G.score += pts; popAt(p, '+' + pts, true) };
BOSS.onDead = () => { if (G.phase !== 'boss') return; G.phase = 'clear'; G.phT = G.mode === 'demo' ? 4 : 5.5;
  /* the blast takes the rest of the wave with it */
  E.list.filter(e => e.alive && !e.dying && e.kind !== 'boss').forEach((e, i) => later(0.15 + i * 0.07, () => { if (e.alive && !e.dying) damage(e, 999, 'chain') }));
  later(1.6, () => { if (G.mode === 'play') { callout(SECT[G.sector].name + ' Clear'); snd('shieldup', { vol: 0.7 }); G.sh = G.shMax; G.hp = Math.min(G.hpMax, G.hp + 45) } }) };
function CB_call(t) { if (G.mode === 'play' || SHOWCASE) callout(t) }

// ---------- HUD ----------
let hpCells = [];
function buildHUD() {
  const hb = $('hpbar'); for (let i = 0; i < 12; i++) { const c = document.createElement('i'); hb.appendChild(c) } hpCells = [...hb.children];
}
let shownScore = 0;
function hud(dt) {
  shownScore = G.score < shownScore ? G.score : Math.ceil(shownScore + (G.score - shownScore) * Math.min(1, dt * 12)); txt('sc', shownScore.toLocaleString('en-US'));
  const c = $('combo'); c.classList.toggle('on', G.mult >= 2); txt('cx', 'x' + G.mult); bar('cbar', G.comboT / 2.4);
  bar('shbar', G.sh / G.shMax); $('shbar').classList.toggle('down', G.sh <= 0 && G.mode === 'play');
  const k = G.hp / G.hpMax, lit = Math.ceil(k * 12); hpCells.forEach((h, i) => { h.className = i >= lit ? 'off' : k < 0.25 ? 'crit' : k < 0.5 ? 'lo' : '' });
  bar('odbar', G.odT > 0 ? G.odT / 7 : G.od);
  txt('odtag', G.odT > 0 ? 'Overdrive' : G.od >= 1 ? 'Overdrive Ready' : 'Overdrive');
  const dm = $('dmg'); dm.style.opacity = Math.max(0, +(dm.style.opacity || 0) - dt * 1.6);
  /* sector progress, or the mega ship's bar with its cannons */
  const B = BOSS.cur; $('bossbar').classList.toggle('on', !!B); $('secbar').classList.toggle('on', !B && G.mode === 'play');
  if (B) { $('bname').textContent = B.b.name; bar('bhp', B.hp / B.hpMax); const gs = B.guns.filter(g => !g.core); $('bguns').textContent = gs.some(g => !g.dead) ? gs.map(g => g.dead ? '\u25C7' : '\u25C6').join(' ') : 'Core Exposed' }
  else if (G.mode === 'play') { txt('secname', SECT[G.sector].name + ' Of 3'); bar('secfill', G.secT / SECT[G.sector].t) }
  /* next special: name and charge */
  const busy = SP.warn > 0 || SP.run > 0; txt('spname', DRY && SP.i === 2 ? 'Orbital Strike' : SPECIALS[SP.i]); bar('spbar', busy ? 1 : SP.k); $('sp').classList.toggle('go', busy);
}
/* closing lock-on rings on every enemy winding up a shot (studio light-gun telegraph) */
const LK = []; const TANH = Math.tan(D2R(25));
function locks() {
  let n = 0; const put = (p, R, k) => { const v = p.clone().project(cam); if (v.z > 1 || n >= 10) return;
    let el = LK[n]; if (!el) { el = document.createElement('div'); el.className = 'lk'; $('locks').appendChild(el); LK.push(el) }
    const d = Math.max(4, p.distanceTo(cam.getWorldPosition(_o))), px = Math.max(16, R / (d * TANH) * innerHeight / 2) * (1 + 1.6 * k) * 2;
    el.style.display = 'block'; el.style.width = el.style.height = px.toFixed(0) + 'px';
    el.style.transform = `translate(${((v.x * 0.5 + 0.5) * innerWidth - px / 2).toFixed(0)}px,${((-v.y * 0.5 + 0.5) * innerHeight - px / 2).toFixed(0)}px)`; n++ };
  for (const e of E.list) { if (!e.alive || e.dying) continue; if (e.guns) { for (const g of e.guns) if (g.st === 'wind') put(gunPos(e, g), 8, Math.max(0, 1 - g.t / 1.7)) } else if (e.wind > 0) put(aimAt(e), e.k.ring, e.wind / e.windMax) }
  for (let i = n; i < LK.length; i++) LK[i].style.display = 'none';
}
let xhT = 0; function xhHit() { xhT = 0.08; $('xh').classList.add('hit') }
SCREEN.flash = k => { const f = $('sflash'); f.style.transition = 'none'; f.style.opacity = k; void f.offsetWidth; f.style.transition = 'opacity .35s ease-out'; f.style.opacity = 0 };
function callout(t) { t = STAGE.say[t] || t; const c = $('call'); c.textContent = t; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on') }
function popAt(p, txt, big) {
  const v = p.clone().project(cam); if (v.z > 1) return; const d = document.createElement('div'); d.className = 'pop' + (big ? ' big' : ''); d.textContent = txt;
  d.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; d.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px'; $('pops').appendChild(d); setTimeout(() => d.remove(), 800);
}

// ---------- input: absolute pointer (mouse or light gun), wheel and keys; pads move the cursor ----------
const xh = $('xh');
function setAim(px, py) { AIM.x = clamp(px, 0, innerWidth); AIM.y = clamp(py, 0, innerHeight); AIM.nx = AIM.x / innerWidth * 2 - 1; AIM.ny = -(AIM.y / innerHeight * 2 - 1); AIM.last = performance.now() }
setAim(innerWidth / 2, innerHeight * 0.45);
/* PTR is the player's pointer. In play it aims the cannon; in the menus it only moves the crosshair, so the cannon keeps to the demo pilot or holds still */
const PTR = { x: AIM.x, y: AIM.y }, MENU = () => G.mode !== 'play' && !SHOWCASE;
function setPtr(x, y) { PTR.x = clamp(x, 0, innerWidth); PTR.y = clamp(y, 0, innerHeight); if (!MENU()) setAim(x, y) }
function moveXh() { const p = MENU() ? PTR : AIM; xh.style.transform = `translate(${p.x}px,${p.y}px)` }
addEventListener('pointermove', e => { setPtr(e.clientX, e.clientY); G.demo = G.mode !== 'play' });
addEventListener('pointerdown', e => {
  unlock(); setPtr(e.clientX, e.clientY);
  if (G.mode !== 'play' || e.target.closest('button')) return;
  if (e.button === 0) G.firing = true;
});
addEventListener('pointerup', e => { if (e.button === 0) G.firing = false });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'b' || e.key === 'B') border(!document.documentElement.classList.contains('border'));
  if (e.code === 'Space' && G.mode === 'play') { G.firing = true; e.preventDefault() }
  if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && !e.repeat) { if (sheet()) ; else if (G.mode === 'play') pause(); else if (G.mode === 'paused') resume() }
});
addEventListener('keyup', e => { if (e.code === 'Space') G.firing = false });
function border(on) { document.documentElement.classList.toggle('border', on); localStorage.bzBorder = on ? 1 : 0; $('bBorder').firstChild.textContent = on ? 'On' : 'Off' }
border(localStorage.bzBorder === '1'); $('bBorder').addEventListener('click', () => border(!document.documentElement.classList.contains('border')));
let padPrev = {}, hov = null;
function pads(dt) {
  const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of ps) { if (!p) continue;
    const ax = p.axes[2] ?? 0, ay = p.axes[3] ?? 0, lx = p.axes[0] ?? 0, ly = p.axes[1] ?? 0, dz = v => Math.abs(v) < 0.15 ? 0 : v;
    const mx = dz(ax) || dz(lx), my = dz(ay) || dz(ly); if (mx || my) { const p = MENU() ? PTR : AIM; setPtr(p.x + mx * Math.abs(mx) * 1500 * dt, p.y + my * Math.abs(my) * 1500 * dt) }
    const rtb = (p.buttons[7]?.value || 0) > 0.3 || p.buttons[0]?.pressed; 
    const st = p.buttons[9]?.pressed;
    /* menus: the crosshair is the pointer. A or RT presses what is under it, B goes back, Start resumes or starts */
    if (G.mode === 'play') { if (rtb !== padPrev.rt) G.firing = rtb; if (st && !padPrev.st) pause() }
    else { const b = document.elementFromPoint(PTR.x, PTR.y)?.closest('button') || null; if ((mx || my) && b !== hov) { hov && hov.classList.remove('hov'); hov = b; b && b.classList.add('hov') }
      if (p.buttons[1]?.pressed && !padPrev.b) sheet();
      if (st && !padPrev.st) { if (sheet()) ; else if (G.mode === 'paused') resume(); else if (G.mode === 'title' || G.mode === 'result') startGame() }
      else if (rtb && !padPrev.rt && b) b.click() }
    padPrev = { rt: rtb, st, b: p.buttons[1]?.pressed }; break }
}

// ---------- flow ----------
function resetRun() {
  clearEnemies(); resetCows(); resetDrums(); clearBoss(); clearDebris(); G.sector = 0; G.secT = 0; G.phase = 'wave'; G.phT = 0; G.shots = G.hits = G.killN = 0; G.runT = 0; G.score = 0; shownScore = 0; G.hp = G.hpMax; G.combo = 0; G.mult = 1; G.comboT = 0; G.od = 0; G.odT = 0; G.t = 0; G.kills = []; G.firing = false; G.sh = G.shMax; G.shT = 9; SP.i = 0; SP.k = 0.47; SP.warn = 0; SP.run = 0; SP.q.length = 0; SP.fn = null; SP.last = -1; WELL.m.visible = false; clearHeavy();
  G.dir = { drone: 0.6, dropship: 3, gunship: 12, striker: 20 }; document.documentElement.classList.remove('od');
}
function startGame() {
  unlock(); startMusic(); if (!windLoop) windLoop = loop('ambwind', 0.22);
  resetRun(); G.mode = 'play'; G.demo = false; setAim(PTR.x, PTR.y); window.jssCursor && jssCursor.play(true); $('title').classList.remove('on'); $('result').classList.remove('on'); $('hud').classList.add('on'); $('pbtn').classList.add('on'); callout('Hold The Line');
}
function endRun(win) {
  window.jssCursor && jssCursor.play(false); G.firing = false; $('pbtn').classList.remove('on'); const nb = G.score > G.best; G.best = Math.max(G.best, G.score); localStorage['bzBest' + (STAGE.id === 'coast' ? '' : '_' + STAGE.id)] = G.best;
  $('rt').textContent = win ? STAGE.win : 'Bunker Lost'; $('result').classList.toggle('win', !!win); $('rs').textContent = G.score.toLocaleString('en-US'); $('rk').textContent = nb ? 'New Best' : 'Best ' + G.best.toLocaleString('en-US');
  const row = (k, v) => `<div>${k}<b>${v}</b></div>`;
  $('rstat').innerHTML = '<p>' + (win ? (STAGE.side ? STAGE.side.stat(cowsLeft()) : 'All Three Bosses Destroyed') : 'Reached ' + SECT[G.sector].name + (BOSS.cur ? ', ' + BOSS.cur.b.name : '')) + '</p>' + row('Kills', G.killN) + row('Accuracy', Math.round(100 * G.hits / Math.max(1, G.shots)) + '%') + row('Time', Math.floor(G.runT / 60) + ':' + String(Math.floor(G.runT % 60)).padStart(2, '0')); cards();
}
function gameOver() {
  if (G.mode !== 'play') return; G.mode = 'over'; endRun(false); slowMo(0.25, 1.2, true); explosion(0, EYE - 1, -6, 1.2, { debris: true }); shake(1);
  setTimeout(() => { if (G.mode !== 'over') return; $('result').classList.add('on'); $('hud').classList.remove('on'); G.mode = 'result' }, 1400);
}
function victory() {
  if (G.mode !== 'play') return; G.score += Math.round(20000 + 20000 * G.hp / G.hpMax) + cowsLeft() * 5000; G.mode = 'over'; endRun(true); callout(STAGE.win); snd('shieldup', { vol: 0.8, rate: 0.8 });
  setTimeout(() => { if (G.mode !== 'over') return; $('result').classList.add('on'); $('hud').classList.remove('on'); G.mode = 'result' }, 1800);
}
/* ---------- pause: Esc, P, Start or the corner button; also when the window loses focus ---------- */
function pause() { if (G.mode !== 'play') return; G.mode = 'paused'; G.firing = false; $('pause').classList.add('on'); $('pbtn').classList.remove('on'); window.jssCursor && jssCursor.play(false); actx.suspend() }
function resume() { if (G.mode !== 'paused') return; G.mode = 'play'; setAim(PTR.x, PTR.y); $('pause').classList.remove('on'); $('pbtn').classList.add('on'); window.jssCursor && jssCursor.play(true); actx.resume(); last = performance.now() }
function toMenu() { actx.resume(); $('pause').classList.remove('on'); $('result').classList.remove('on'); $('hud').classList.remove('on'); $('pbtn').classList.remove('on'); resetRun(); G.mode = 'title'; $('title').classList.add('on') }
$('pbtn').addEventListener('click', e => { e.currentTarget.blur(); pause() }); $('presume').addEventListener('click', resume); $('prestart').addEventListener('click', () => { $('pause').classList.remove('on'); startGame() }); $('pmenu').addEventListener('click', toMenu); $('rmenu').addEventListener('click', toMenu);
const MIX = { music: localStorage.bzMusic !== '0', sfx: localStorage.bzSfx !== '0' };
function mix() { setMix(MIX.music, MIX.sfx); $('pmusic').firstChild.textContent = MIX.music ? 'On' : 'Off'; $('psfx').firstChild.textContent = MIX.sfx ? 'On' : 'Off'; localStorage.bzMusic = MIX.music ? 1 : 0; localStorage.bzSfx = MIX.sfx ? 1 : 0 }
$('pmusic').addEventListener('click', () => { MIX.music = !MIX.music; mix() }); $('psfx').addEventListener('click', () => { MIX.sfx = !MIX.sfx; mix() }); mix();
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() }); addEventListener('blur', () => { if (AUTO === null) pause() });
/* stage cards: the loaded stage starts at once, another one loads its own page state and starts by itself */
function goStage(id) { if (id === STAGE.id) return startGame(); sessionStorage.bzGo = '1'; const q = new URLSearchParams(location.search); q.set('stage', id); location.search = q.toString() }
const NEXT = Object.keys(STAGES)[(Object.keys(STAGES).indexOf(STAGE.id) + 1) % Object.keys(STAGES).length];
/* 0.9.0: the pictures are the way in. The loaded stage carries Play and starts at once; each card shows its own best score */
function cards() { $('stages').replaceChildren(...Object.values(STAGES).map(s => { const b = document.createElement('button'), cur = s.id === STAGE.id, best = +(localStorage['bzBest' + (s.id === 'coast' ? '' : '_' + s.id)] || 0); b.className = 'card' + (cur ? ' cur' : ''); if (cur) b.setAttribute('data-first', ''); b.dataset.stage = s.id; b.innerHTML = `<img src="assets/ui/pick_${s.id}.webp" alt="">${cur ? '<u>Play</u>' : ''}<div><b>${s.name}</b><span>${best ? 'Best ' + best.toLocaleString('en-US') : s.blurb}</span></div>`; b.addEventListener('click', () => goStage(s.id)); return b })) }
cards();
/* sheets (How To Play, Settings, What's New, Credits) open over the title or the pause screen; Back, B or Esc closes them */
function sheet() { const s = document.querySelector('.sheet.on'); if (!s) return false; s.classList.remove('on'); return true }
window.__sheet = sheet;
document.addEventListener('click', e => { const o = e.target.closest?.('[data-open]'); if (o) { sheet(); const s = $(o.dataset.open); s.classList.add('on'); const c = s.querySelector('.scroll'); if (c) c.scrollTop = 0 } else if (e.target.closest?.('[data-back]')) sheet() });
$('rnext').firstChild.textContent = STAGES[NEXT].name; $('rnext').addEventListener('click', () => goStage(NEXT)); $('again').addEventListener('click', startGame);
function startShowcase() { G.mode = 'demo'; G.demo = true; $('hud').classList.add('on'); resetRun(); if (!windLoop) windLoop = loop('ambwind', 0.22); window.parent?.postMessage({ jssCap: 'Hold the line against the machine army' }, '*') }

// ---------- demo pilot: aims at the nearest threat and works the lasers (title screen and showcase) ----------
const BOT = { tgt: null, t: 0, sx: 0, sy: 0 };
function bot(dt) {
  BOT.t -= dt;
  if (!BOT.tgt || !BOT.tgt.alive || BOT.tgt.dying || BOT.t <= 0) {
    let best = null, bs = 1e9; for (const e of E.list) { if (!e.alive || e.dying || e.state === 'pass') continue; const v = e.pos.clone().project(cam); if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9 || v.z > 1) continue;
      /* the demo pilot lets dropships land their troopers so the showcase shows the whole army */ if (e.kind === 'dropship' && e.state !== 'out' && e.cargo > 0) continue;
      const s = e.pos.length() - (e.kind === 'gunship' ? 80 : e.kind === 'raider' ? 60 : e.kind === 'striker' ? 60 : e.kind === 'boss' ? 118 : 0); if (s < bs) { bs = s; best = e } }
    BOT.tgt = best; BOT.t = rnd(1.2, 2.4);
  }
  if (BOT.tgt) { const v = aimAt(BOT.tgt).project(cam), h = HUMAN ? 2.6 : 9; if (HUMAN) { BOT.et = (BOT.et || 0) - dt; if (BOT.et <= 0) { BOT.et = 0.4; const er = 75 * innerHeight / 1080; BOT.ex = rnd(-er, er); BOT.ey = rnd(-er, er) } }
    BOT.sx = damp(BOT.sx, (v.x * 0.5 + 0.5) * innerWidth + (BOT.ex || 0), h, dt); BOT.sy = damp(BOT.sy, (-v.y * 0.5 + 0.5) * innerHeight + (BOT.ey || 0), h, dt); setAim(BOT.sx, BOT.sy);
    G.firing = true; }
  else { G.firing = false; setAim(damp(AIM.x, innerWidth / 2, 2, dt), damp(AIM.y, innerHeight * 0.45, 2, dt)) }
}

// ---------- frame ----------
let last = performance.now(), capAt = 0, shT = 1;
const CAP = +Q.get('cap') || 0; /* no lock: runs at the screen's refresh rate (Jacob, 21 Dec 2026); ?cap=60 is only for automated tests */ /* ?autoplay: the demo pilot plays a real run (survival tests) */
function frame(now) {
  requestAnimationFrame(frame);
  if (CAP) { if (now < capAt - 1) return; capAt = now - capAt > 100 ? now + 1000 / CAP : capAt + 1000 / CAP }
  if (!CAP && !document.hidden && G.mode !== 'paused') watchFrames(now - last);
  let rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.mode === 'paused') { pads(rdt); moveXh(); return }
  CLOCK.real += rdt;
  if (CLOCK.slowT > 0) { CLOCK.slowT -= rdt; if (CLOCK.slowT <= 0) CLOCK.slowK = 1 }
  const slow = CLOCK.slowT > 0 ? 1 - (1 - CLOCK.slowK) * Math.min(1, CLOCK.slowT / 0.4) : 1; /* slow motion eases back to full speed, it never snaps */
  let dt = rdt * slow; if (HS.t > 0) { HS.t -= rdt; dt *= 0.05 }
  step(dt, rdt); render(rdt);
}
function step(dt, rdt) {
  FR.k = dt * 60;
  CLOCK.t += dt; G.t += dt; if (G.mode === 'play') G.runT += rdt;
  pads(rdt); if (G.mode === 'paused') return;
  const live = G.mode === 'play' || G.mode === 'demo' || G.mode === 'title';
  if (G.mode === 'title' || G.mode === 'demo' || (G.mode === 'play' && AUTO !== null)) bot(dt);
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
  G.kills = G.kills.filter(k => G.t - k < 0.45); if (G.kills.length >= 3 && !G.multiT) { G.multiT = 0.6; callout(G.kills.length >= 5 ? 'Massacre' : G.kills.length >= 4 ? 'Quad Kill' : 'Chain Reaction'); musicDuck(0.6); setTimeout(() => musicDuck(1), 500) }
  if (G.multiT) { G.multiT -= dt; if (G.multiT <= 0) G.multiT = 0 }
  if (G.od >= 1 && G.odT <= 0) { G.odT = 7; G.od = 0; document.documentElement.classList.add('od'); callout('Overdrive'); snd('charge', { vol: 0.6 }); shake(0.2) }
  if (G.odT > 0) { G.odT -= dt; if (G.odT <= 0) { G.odT = 0; document.documentElement.classList.remove('od') } }
  if (G.mode === 'play') { G.lastHit += dt; G.shT += dt;
    if (G.shT > 2.4 && G.sh < G.shMax) { if (G.sh <= 0) { callout('Shields Up'); snd('shieldup', { vol: 0.6 }) || snd('charge', { vol: 0.35, rate: 1.3 }) } G.sh = Math.min(G.shMax, G.sh + G.shMax * 0.29 * dt) }
    if (G.lastHit > 6) G.hp = Math.min(G.hpMax, G.hp + dt * 1.5) }
  E.shieldUp = G.mode !== 'play' || G.sh > 0;
  E.cap = G.mode === 'play' ? 2 + G.sector : 3; E.capG = G.mode === 'play' ? 2 + Math.min(1, G.sector) : 2;
  stepShield(dt); locks();
  /* gunship engine drone: one shared loop, as loud as the nearest gunship */
  if (windLoop) { if (!G.rotor) G.rotor = loop('rotor', 0); let v = 0; for (const e of E.list) if (e.kind === 'gunship' && e.alive && !e.dying) v = Math.max(v, Math.min(0.6, 40 / e.pos.length())); G.rotor && G.rotor.set(v, 0.3) }
  E.fireOK = G.mode !== 'play' || G.t > 5; /* a few seconds of grace at the start */
  if (DRY) beacons(CLOCK.real, FX.glow); stepSet(dt); for (let i = 0; i < DISH.length; i++) DISH[i].rotation.y = 0.2 + i * 1.9 + Math.sin(CLOCK.t * 0.16 + i * 2) * 0.9; stepFX(dt); W.stepWater(dt);
  // crosshair
  moveXh(); xh.classList.toggle('od', G.odT > 0);
  if (xhT > 0) { xhT -= rdt; if (xhT <= 0) xh.classList.remove('hit') }
  hud(rdt);
}
function render(rdt) {
  shT += rdt; if (shT > 0.031) { shT = shT > 0.1 ? 0 : shT - 1 / 30; R.shadowMap.needsUpdate = true } /* shadows: 30 times a second at any frame rate */ R.info.reset();
  if (window.__dbgCam) { const v = window.__dbgCam; yawRig.rotation.set(0, 0, 0); yawRig.updateMatrixWorld(true); cam.position.set(v[0], v[1] - EYE, v[2]); cam.lookAt(v[3], v[4], v[5]) }
  comp.render(rdt);
}

// ---------- test hook ----------
window.__bz = { cutMs, gameOver, G, E, AIM, VIEW, T, spawn, setAim, startGame, cam, S, R, turret: () => turret, step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { step(dt, dt); cam.updateMatrixWorld(true) } }, render: () => comp.render(0.016), explosion, BOSS, pause, resume, victory, spawnBoss, hitBoss, SP, LITE, GPU, fire: launchSpecial, bigBlast, damage, comp,
  bb: o => { const b = new THREE.Box3().setFromObject(o), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; return [new THREE.Vector3(cx, b.max.y, cz), new THREE.Vector3(cx, b.min.y, cz)] } };
if (Q.get('cam')) { /* debug camera: ?cam=x,y,z,lx,ly,lz */ const v = Q.get('cam').split(',').map(Number); window.__dbgCam = v }

boot();
