// Bunker Zero 0.4.0: three sectors, each closed by a mega ship. First-person laser turret against the machine army.
import { THREE, R, S, ROLL, rollBy, cam, EYE, CLOCK, HS, SH, FR, every, MAN, LOADED, showLoad, rnd, clamp, damp, shake, hitStop, slowMo, LITE, GPU } from './core.js';
import { createLook } from '../lib/jss-look-080.js';
import { DISH, buildProps, beacons, buildWorld, buildCliffs, buildTurret, buildHedgehogs, groundY, W, TUR, RUNOVER, settle } from './world.js';
import { cannonMuzzle, shell, flakBurst, FX, initFX, stepFX, explosion, sparks, beam, beamHit, muzzle, flash, setGround, bolt, flak, impact, bigBlast, later, heavy, clearHeavy, arc, molten, SCREEN, fxReady, warmFX, clearNew, oil, fxCover } from './fx.js';
import { E, KIND, loadEnemies, spawn, stepEnemies, resetCows, cowsLeft, hitTest, damage, setCallbacks, clearEnemies, blastRadius, wound, deadBodies } from './enemies.js';
import { stepDishes } from './signal.js';
import { H, MEDALS, STOPS, clock, par, resetHunt, earned, hunts, saveHunt, pips } from './hunt.js';
import { BOSS, BOSSES, loadBosses, spawnBoss, hitBoss, finishBoss, dieBoss, clearBoss, gunPos } from './boss.js';
import { cutMs, clearDebris, warmDebris } from './debris.js';
import { STAGE, STAGES, DRY, UFO, ICE, CITY, GRAVE } from './stage.js';
import { buildGrave, HOLES, LANT, prey, douse, lampsOut, hillLit, hillDark, dropAll, thick } from './grave.js';
import { buildCity, CITY as SIEGE, mirror, warmCity } from './city.js';
import { buildArctic } from './arctic.js';
import { buildSet, buildShore, buildContacts, stepSet, resetDrums, clearUnder, RAM, boost, salute } from './set.js';
import { retarget, TANK, UP, stow, holster, CINE, SHOTS, buildTank, stepTank, stepMain, dirMain, deploy, initMissiles, missile, stepMissiles, clearMissiles, missilesUp, cine, stopCine, stepCine, applyCine, muzRail, muzMain, muzMort, setLaserTip, aimRail, kickRail, kickMort, aimMain, fireMain, startEngine, engineMute } from './tank.js';
import { ROAD, loadRoad, stepRoad, hitProp, roadblock, supplyDrop, clearRoad, warmRoad } from './drive.js';
import { initShield, shieldHit, stepShield, warmShield } from './shield.js';
import { actx, setMix, loadAudio, unlock, snd, snd3, loop, startMusic, setListener, musicDuck } from './audio.js';

const Q = new URLSearchParams(location.search), AUTO = Q.get('autoplay') ?? null, SKILL = { weak: [1.5, 170, 0.6], human: [2.6, 75, 0.4], strong: [5, 32, 0.3] }[AUTO] /* simulated players for tests: how fast they aim, how far off in pixels, how often the error moves */, HUMAN = !!SKILL, SHOWCASE = location.hash === '#showcase';
const $ = id => document.getElementById(id), txt = (id, v) => { const e = $(id); if (e.t !== v) e.textContent = e.t = v }; /* text that is set every frame only touches the page when it only touches the page when it changes */
/* bars slide instead of resizing: they are painted once, during loading, and never again */
const bar = (id, k) => { $(id).firstChild.style.transform = `translateX(${(clamp(k, 0, 1) - 1.01) * 100}%)` };const D2R = THREE.MathUtils.degToRad;

// ---------- post: bloom so the lasers and fire burn ----------
/* 0.12.0: the shared studio look (lib/jss-look.js): contact shadows, surface wear, sharpening and grain. Only the mood is set here. Neutral tone keeps the green sunset; the page already draws its own vignette */
const LOOK = createLook({ R, S, cam, lite: LITE, mood: { tone: R.toneMapping, exposure: R.toneMappingExposure, bloom: [0.6, 0.5, 0.96], scale: 3, vignette: 0 } }), comp = LOOK.comp;
function resize() { R.setSize(innerWidth, innerHeight); comp.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }
addEventListener('resize', () => { fitPR(); resize() });
/* 0.4.0: never draw more pixels than the GPU can hold at 60 fps. Start from a pixel budget, then step down if frames run long */
/* 0.15.3: the glow is soft anyway, so it starts from a half-size picture: same look, about a third of the work. bloomK 1 = as before (tests) */
const BLOOM = comp.passes.find(p => p.bloomTintColors || /Bloom/.test(p.constructor.name)); let bloomK = 0.5; if (BLOOM) { const f = BLOOM.setSize.bind(BLOOM); BLOOM.setSize = (w, h) => f(Math.round(w * bloomK), Math.round(h * bloomK)); comp.setSize(innerWidth, innerHeight) }
let prK = 1; const BUDGET = LITE ? 1.3e6 : (LOOK.on ? (CITY || ICE ? 2.0736e6 : 2.7e6) : 3.7e6); /* the look's sharpening makes up for the smaller picture */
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
const G = { mode: 'title', score: 0, best: +(localStorage['bzBest' + (STAGE.id === 'coast' ? '' : '_' + STAGE.id)] || 0), hp: 100, hpMax: 100, sh: 150, shMax: 150, shT: 9, lastHit: 9, combo: 0, comboT: 0, mult: 1, t: 0,
  fin: null, sk: 2, ups: 0, over: 0, split: 0, lost: 0, shield: 0, firing: false, fireCd: 0, kills: [], dir: { drone: 1.5, dropship: 6, gunship: 18, striker: 30 }, demo: true };
const AIM = { x: 0, y: 0, nx: 0, ny: 0, out: false, last: 0 };
const VIEW = { yaw: 0, pitch: D2R(-3), sway: 0, swayY: 0, kick: 0 };
let turret = null;
const yawRig = new THREE.Group(); yawRig.position.set(0, EYE, 0); S.add(yawRig); yawRig.add(cam);

if (ICE) document.documentElement.classList.add('ice'); /* white HUD over snow: a soft dark band behind it */
// ---------- loading ----------
async function boot() {
  const mk = n => performance.mark('bz:' + n); mk('scripts'); /* read by tools/qa/loadprof.mjs */ LOADED.of = STAGE.files; showLoad(0.04, 'Loading Stage'); await new Promise(r => setTimeout(r)); /* let the bar draw */
  initFX(); initShield(); buildWorld(); buildHedgehogs(); setGround(groundY); mk('world');
  const [tt] = await Promise.all([buildTurret(), buildTank(), loadRoad(), buildCliffs(), buildProps(), ICE && buildArctic(), CITY && buildCity(), GRAVE && buildGrave(), !DRY && buildShore(), buildSet(), loadEnemies(), loadBosses(), loadAudio(() => { LOADED.n++; showLoad() }), fxReady()].map((q, i) => q && q.then(v => (mk('part ' + ['turret', 'tank', 'road', 'cliffs', 'props', 'arctic', 'city', 'grave', 'shore', 'set', 'enemies', 'bosses', 'audio', 'effects'][i]), v)))); mk('all parts');
  turret = tt; setupTurret(); buildContacts(); initMissiles();
  for (const t = performance.now(); MAN.pending > 0 && performance.now() - t < 15000;) await new Promise(r => setTimeout(r, 30));
  mk('textures'); LOADED.found = LOADED.n; showLoad(0.7, 'Preparing Graphics'); await warmUp(mk); mk('warm-up draw'); buildHUD(); try { await warmHud() } catch (e) { console.warn('hud warm-up', e) } mk('hud');
  showLoad(1, 'Ready'); await new Promise(r => setTimeout(r, AUTO !== null || SHOWCASE ? 0 : 260)); /* long enough to see it fill */ $('load').classList.add('done');
  if (SHOWCASE) { document.documentElement.classList.remove('sc-wait'); $('title').classList.remove('on'); startShowcase() }
  window.__ready = true; if (sessionStorage.bzGo && !SHOWCASE) { const hunt = sessionStorage.bzGo === 'hunt'; delete sessionStorage.bzGo; startGame(hunt) }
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
['cbar', 'shbar', 'spbar', 'bhp', 'secfill'].forEach((b, i) => bar(b, 0.2 + i * 0.13)); txt('sc', '1,234,567,890'); txt('cx', 'x10'); $('combo').classList.add('on');
  const lk = document.createElement('div'); lk.className = 'lk'; lk.style.cssText = 'display:block;width:180px;height:180px;transform:translate(300px,300px)'; $('locks').appendChild(lk);
  /* full, then half faded: a fading group is drawn a different way and needs its own preparation */
  for (let i = 0; i < 20; i++) { if (i === 9) { for (const e of [...on, $('pause'), $('result'), $('title')]) e.style.opacity = 0.5; $('shbar').classList.remove('down') } if (i === 13) { $('pause').classList.remove('on'); $('result').classList.remove('on'); $('hud').style.opacity = 1 } lk.style.width = lk.style.height = 180 - i * 6 + 'px'; showLoad(0.93 + 0.06 * i / 19); await new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); render(0.016); r() }) }) }
  for (const b of ['cbar', 'spbar', 'bhp', 'secfill']) bar(b, 0); lk.remove(); $('title').style.opacity = ''; for (const c of ['shbar', 'sp', 'xh']) $(c).classList.remove('down', 'go', 'hit');
  for (const [e, c] of hold) e.style.cssText = c; for (const e of [...on, $('pause'), $('result')]) e.classList.remove('on'); $('call').classList.remove('on'); $('pops').textContent = '';
}
async function warmUp(mk) {
  SIEGE.crush = (x, z) => blastRadius(new THREE.Vector3(x, 2, z), 30, 24);
  const all = ['drone', 'gunship', 'dropship', 'raider', 'striker', ...(CITY ? ['striker'] : []), ...(GRAVE ? [...deadBodies(), { spider: 1 }, { big: 1 }] : [])].map(k => { const e = typeof k === 'string' ? spawn(k) : spawn('raider', k); e.pos.set(rnd(-6, 6), EYE + 2, -30); e.obj.position.copy(e.pos); return e });
  const bs = BOSSES.map((b, i) => { const e = spawnBoss(i); e.pos.set(0, EYE + 20, -170); e.obj.position.copy(e.pos); return e });
  /* same step the game takes: draws the drone batch and fills the effect pools */
  stepEnemies(0.0001, 0);
  warmDebris(new THREE.Vector3(0, EYE, -20)); warmShield(true); if (!/[?&]cold/.test(location.search)) warmCity(true); /* ?cold: as before 0.16.4, for the start-gap test */
  bigBlast(0, EYE, -25, 1); flak(0, EYE, -25); impact(0, EYE, -25); bolt(0, EYE, -20, 0, EYE, -40, [0.3, 0.9, 1]); beam(0, EYE, -20, 0, EYE, -40, [0.3, 0.9, 1], 1); FX.ebolts.add({ A: [0, EYE, -20], B: [0, EYE, -30], life: 1, w: 1, c: [1, 0, 0] }); FX.scorch.add(0, -30, 2);
  warmRoad(true); for (const k of ['las', 'rail', 'mort', 'pod', 'main']) deploy(k, 9); for (let i = 0; i < 3; i++) { stepTank(0.4); stepMain(0.4) } missile({ n: 0, to: new THREE.Vector3(0, EYE, -40) }); stepMissiles(0.3);
  WELL.m.position.set(0, EYE, -30); WELL.m.visible = true; for (let i = 0; i < 3; i++) heavy({ A: new THREE.Vector3(i, EYE, -10), B: new THREE.Vector3(i, EYE, -40), w0: 1, w1: 1, col: [0, 1, 1], life: 9 });
  stepFX(0.001); warmDebris(new THREE.Vector3(0, EYE, -20));
  warmFX(); if (FX.slick) FX.slick.add(0, -30, 2); FX.rings.add(0, -30, 2, 0, 1, new THREE.Color(1, 0.4, 0.1)); /* the ground shockwave, tinted as in play: undrawn here, the first big crash stalled on it */
  const cull = []; S.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o) } });
  /* 0.15.5: the first draw used to prepare every shader one after another with the page frozen, 20 s in the city. Ask for all of them first, aimed at the
     same kind of target the game draws into (else they are the wrong versions), and the browser builds them side by side. */
  if (!/slowload/.test(location.search)) { const n0 = R.info.programs.length; R.setRenderTarget(comp.readBuffer); const iv = setInterval(() => { const P = R.info.programs, ok = P.filter(p => p.isReady()).length; if (P.length > n0) showLoad(0.7 + 0.2 * ok / P.length) }, 80); try { await Promise.race([R.compileAsync(S, cam), new Promise(r => setTimeout(r, 30000))]) } catch (e) { console.warn('shaders', e) } clearInterval(iv); R.setRenderTarget(null); showLoad(0.9, 'Rolling Out'); await new Promise(r => setTimeout(r, 40)); mk('shaders ' + n0 + '>' + R.info.programs.length) }
  R.shadowMap.needsUpdate = true; comp.render(0.016); R.shadowMap.needsUpdate = true; comp.render(0.016); mk('drawn, shaders ' + R.info.programs.length);
  const gl = R.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  cull.forEach(o => { o.frustumCulled = true }); warmShield(false); warmCity(false); warmRoad(false); clearMissiles(); stow(); stepTank(0); stepMain(0); WELL.m.visible = false; clearHeavy(); clearEnemies(); clearBoss(); clearDebris(); for (const k of ['boom', 'fire', 'smoke', 'puff', 'flashS', 'glow', 'lines', 'beams', 'ebolts', 'pbeam']) FX[k].clear(); clearNew(); FX.scorch.clear(); FX.rings.clear();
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
  if (T.tipBone.name) setLaserTip(T.tipBone.name, T.tipLocal);
  T.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glow.mesh.material.uniforms.map.value, color: 0xff8a3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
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
  T.recoil = damp(T.recoil, 0, 9, dt);
  turret.root.rotation.set(0, Math.PI + T.yaw, 0);
  if (T.uvn) { _e.set(-T.pitch, 0, 0); T.uvn.quaternion.copy(T.uvn0).multiply(_q.setFromEuler(_e)) }
  turret.root.position.set(TUR.x + Math.sin(T.yaw) * T.recoil * 0.5, TUR.y - T.recoil * 0.05, TUR.z + Math.cos(T.yaw) * T.recoil * 0.5);
  turret.root.updateMatrixWorld(true); turret.root.visible = T.glow.visible = !JSSGun.on || CINE.on; /* light gun mode: the gun is in the player's hand */
  T.muz.copy(T.tipLocal); T.tipBone.localToWorld(T.muz);
  T.glow.position.copy(T.muz); T.glow.material.opacity = Math.min(1, T.heat * 0.7);
  T.heat = damp(T.heat, 0, 6, dt);
}

// ---------- weapon: the flak cannon, one trigger. Hold it and it keeps loading ----------
/* 0.16.0 (Jacob: Demo Blaster's blast with more flak, like a real tank but better). What it hits is decided on the trigger, so a light gun never has to lead;
   the shell then flies for up to 0.17 s and everything happens where it lands. Same strength on one target as the old laser, wider against a crowd */
/* 0.21.0 on the X-Gunner's beat (10 clicks a second): a shell every beat. 0.22.0 (Jacob): no more Overdrive, its speed is the gun's own speed. Each shell carries 2.2 where it was 3, so a minute of fire is worth what it was with Overdrive counted in */
const GUN = { rate: JSSGun.RAPID, hit: 2.2, r: 10, splash: 1.4, drum: 1.5, chain: 0.9 };
/* a near miss counts: the nearest enemy within reach of the aim that the ground does not hide */
function nearMiss(ray) { const L = []; for (const e of E.list) { if (!live(e) || e.kind === 'boss') continue; const p = aimAt(e), d = p.distanceTo(ray.origin), v = _o2.copy(p).project(cam); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
    L.push([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, (e.k.ring || 1.5) * 0.5 / (d * Math.tan(cam.fov * Math.PI / 360)) * innerHeight / 2, { e, p, d }]) }
  for (let i = 0; i < 3; i++) { const h = JSSGun.near(AIM.x, AIM.y, L); if (!h) return null; if (groundHit(ray.origin, _o2.copy(h.p).sub(ray.origin).normalize()) > h.d - 4) return h; L.splice(L.findIndex(q => q[3] === h), 1) } return null }
/* the studio's impact star where a shell hits something */
function hitStar(p) { const v = _o2.copy(p).project(cam); if (v.z < 1) JSSGun.impact((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight) }
/* the fuse: a shell that would miss goes off beside a flyer it passes close to */
function fuse(o, d, maxT) { let best = null, bs = 1; for (const e of E.list) { if (!FLY[e.kind] || !live(e)) continue; const q = _o.copy(e.pos).sub(o), t = q.dot(d); if (t < 12 || t > maxT) continue; const s = Math.sqrt(Math.max(0, q.lengthSq() - t * t)) / (5 + t * 0.018); if (s < bs) { bs = s; best = { e, t } } } return best }
function land(q) {
  if (q.run !== G.runId) return; const { e, off, gun, weak, drum, air, low } = q, k = 1 + 0.3 * G.over, p = e && !e.gone ? off.clone().add(e.pos) : q.p;
  const dist = Math.hypot(p.x, p.y - EYE, p.z), size = clamp(dist / 62, 0.45, 1.3) * 0.9, wet = !DRY && p.y < 0.6 && p.z < -60;
  flakBurst(p.x, p.y, p.z, size * (air ? 0.7 : 1), GUN.r * clamp(dist / 75, 0.45, 1.1), low); shake(clamp(9 / dist, 0.03, 0.16) * 0.5);
  snd3('flak' + (1 + (Math.random() * 3 | 0)), p.x, p.y, p.z, { vol: 0.6, rate: rnd(0.72, 0.86), ref: 60 }); if (!air) snd3('boomclose' + (1 + (Math.random() * 3 | 0)), p.x, p.y, p.z, { vol: 0.42, rate: rnd(1, 1.15), ref: 60 });
  if (air) return; if (e || drum || q.fused) hitStar(p);
  if (drum && drum.hurt(GUN.drum) && G.mode === 'play') { const pts = drum.pts * G.mult * G.sk; G.score += pts; popAt(p, '+' + pts, false) }
  if (e && e.alive && !e.dying) { impact(p.x, p.y, p.z, e.kind === 'boss' ? 3 : 1.6); wound(e, p); BOSS.at = p; score(e, damage(e, (weak ? 1.6 : 1) * GUN.hit * k, 'pulse', gun), weak); BOSS.at = null; if (G.split) splitShot(e) }
  if (SP.warn > 0 && SP.i === 2) for (const o of E.list) if (live(o) && (o === e || o.pos.distanceTo(p) < GUN.r)) paint(o);
  blastRadius(p, GUN.r, (q.fused ? GUN.hit : GUN.splash) * k, e);
  if (wet) for (let i = 0; i < 9; i++) FX.puff.add({ x: p.x + rnd(-2.5, 2.5), y: 0.3, z: p.z + rnd(-1.5, 1.5), vx: rnd(-3, 3), vy: rnd(12, 24), vz: rnd(-3, 3), life: rnd(0.9, 1.5), s0: 2, s1: 8, c: [0.95, 0.97, 1], a0: 0.6, a1: 0, drag: 1, grav: 18 }); else if (low) { groundFX(p, 1.5); FX.scorch.add(p.x, p.z, rnd(3.4, 5)) }
}
let windLoop = null;
function fireStep(dt, ray) {
  const hit = hitTest(ray.origin, ray.direction);
  const gT = groundHit(ray.origin, ray.direction);
  let drum = hitProp(ray.origin, ray.direction); if (drum && drum.t > Math.min(gT, hit ? hit.t : 1e9)) drum = null;
  const tHit = drum ? drum.t : hit && hit.t < gT ? hit.t : gT; _p.copy(ray.origin).addScaledVector(ray.direction, tHit);
  stepTurret(dt, CINE.on && CINE.shot === SHOTS.guns && TANK.mainAt ? TANK.mainAt : _p); T.far = Math.min(tHit, 420); /* in the finisher the main gun looks where the twins fire */
  G.fireCd -= dt;
  if ((G.firing || performance.now() - G.tap < 110) && G.fireCd <= 0 && !CINE.on) { G.tap = 0; /* a click shorter than a frame still fires */
    G.fireCd = Math.max(G.fireCd, -dt) + GUN.rate; G.shots++; G.shotN = (G.shotN || 0) + 1;
    let e = !drum && hit && hit.t < gT ? hit.e : null, air = false, fused = false; const p = _p.clone(), nm = !e && !drum && G.mode === 'play' ? nearMiss(ray) : null; if (nm) { e = nm.e; p.copy(nm.p) }
    if (drum || e) { G.hits++; xhHit() } else { const f = fuse(ray.origin, ray.direction, Math.min(gT, 420)); if (f) { fused = true; p.copy(ray.origin).addScaledVector(ray.direction, f.t).lerp(f.e.pos, 0.45); G.hits++; xhHit() } else if (tHit > 900) { p.copy(ray.origin).addScaledVector(ray.direction, 240); air = true } }
    const n = p.clone().sub(T.muz).normalize(), q = { run: G.runId, p, e, off: e && p.clone().sub(e.pos), gun: e && !nm && hit.gun, weak: e && !nm && hit.weak, fused, drum, air, low: !e && !air && p.y < Math.max(0, groundY(p.x, p.z)) + 2.5 };
    cannonMuzzle(T.muz, n, 1.1); later(shell(T.muz, p, 2.8), () => land(q));
    T.recoil = 1; T.heat = Math.min(1, T.heat + 0.4); VIEW.kick += 0.0042; shake(0.055); if (G.mode === 'play' && !SHOWCASE) JSSGun.shot('auto');
    snd('howitzer', { vol: 0.3, rate: rnd(1.1, 1.21) }); snd('blast' + (1 + G.shotN % 4), { vol: 0.22, rate: rnd(0.6, 0.66) });
  }
  return _p;
}

// ---------- specials: charge on their own, call out, then fire themselves. The game picks the one that suits the screen ----------
const SPECIALS = ['Twin Lasers', 'Side Railguns', 'Missile Barrage', 'Gravity Mortar'], RACK = ['main', 'rail', 'pod', 'mort'], OUT = [2.5, 1.9, 2.5, 1.2]; /* which weapon comes out, and how long it stays out once it starts firing */
/* what you hit while the racks are opening gets marked, and marked machines take the extra missiles */
const MARK = new Set(); function paint(e) { if (MARK.has(e) || MARK.size >= 8) return; MARK.add(e); snd('servo', { vol: 0.35, rate: 1.7 }) }
function splitShot(hitE) { const nb = E.list.filter(e => e !== hitE && live(e) && e.kind !== 'boss' && onScreen(e.pos)).sort((a, b) => a.pos.distanceTo(hitE.pos) - b.pos.distanceTo(hitE.pos)).slice(0, 2), run = G.runId; for (const e of nb) { const p = aimAt(e); later(shell(T.muz, p, 1), () => { if (run !== G.runId) return; const q = e.gone ? p : aimAt(e); flakBurst(q.x, q.y, q.z, 0.5, 3); damage(e, GUN.chain, 'chain') }) } }
const SP = { i: 0, k: 0, warn: 0, run: 0, q: [], t: 0, fn: null, last: -1 };
const live = e => e.alive && !e.dying && e.state !== 'pass', FLY = { drone: 1, gunship: 1, dropship: 1, rocket: 1 };
const _o2 = new THREE.Vector3(), onScreen = p => { const v = _o.copy(p).project(cam); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.1 };
function pickSpecial() {
  let air = 0, dr = 0, gr = 0, hv = 0, bs = 0; for (const e of E.list) { if (!live(e) || !onScreen(e.pos)) continue; if (FLY[e.kind]) air++; if (e.kind === 'drone') dr++; if (e.kind === 'raider') gr++; if (e.kind === 'striker') { gr += 2; hv++ } if (e.kind === 'gunship' || e.kind === 'dropship') hv++; if (e.kind === 'boss') bs = 1 }
  const w = [air + bs * 3, hv * 2.6 + bs * 6, gr * 2 + air * 0.7 + bs * 5, dr >= 5 ? dr * 1.15 : 0]; let b = 0, m = -1; w.forEach((v, n) => { v = v * rnd(0.85, 1.15) + (n === SP.last ? -100 : 0); if (v > m || !n && m < 0) { m = v; b = n } }); return b;
}
/* the run is over: whatever was firing stops here, or the gravity star would hang in the sky as a black ball */
function endSpecials() { SP.run = SP.warn = 0; SP.q.length = 0; SP.fn = null; WELL.m.visible = false }
function stepSpecials(dt) {
  if (G.mode !== 'play' && G.mode !== 'demo') return;
  /* never over a camera shot or the finisher: the special waits, fully charged */ if ((CINE.on || G.fin || BOSS.cur && BOSS.cur.dying) && SP.run <= 0) { if (SP.warn > 0) { SP.warn = 0; SP.k = 1 } return }
  if (SP.warn > 0) { SP.warn -= dt; if (SP.warn <= 0) launchSpecial(); return }
  if (SP.run > 0) { SP.run -= dt; SP.t += dt; if (SP.fn) SP.fn(Math.min(1, SP.t / SP.dur), dt); while (SP.q.length && SP.q[0].at <= SP.t) SP.q.shift().fn(); if (SP.run <= 0) { SP.q.length = 0; SP.fn = null; SP.last = SP.i; WELL.m.visible = false; SP.i = pickSpecial() } return }
  SP.k = Math.min(1, SP.k + dt / 14 * boost());
  if (SP.k >= 1 && !(BOSS.cur && BOSS.cur.state === "in" && (BOSS.cur.b.burst || BOSS.cur.b.drop)) /* a charged special waits for the entrance to finish */ && E.list.some(e => live(e) && onScreen(e.pos))) { SP.k = 0; SP.i = pickSpecial(); SP.warn = SP.i === 2 ? 1.7 : 1; MARK.clear(); deploy(RACK[SP.i], SP.warn + OUT[SP.i]); callout(SP.i === 2 ? 'Mark Targets' : SPECIALS[SP.i]); snd('charge', { vol: 0.5, rate: 1.2 }); snd('alarm', { vol: 0.25 }) }
}
function aimAt(e) { if (e.lampAt) return e.pos.clone(); if (e.prop) return e.pos.clone().setY(e.pos.y + 3.5 * (e.kind === 'block')); if (e.kind === 'boss') { const g = e.guns.find(q => q.st === 'wind' && !q.dead) || e.guns.find(q => q.open && !q.dead); return g ? gunPos(e, g) : e.pos.clone() } const p = e.pos.clone(); p.y += e.spider ? 1.6 : e.kind === 'raider' ? 3 * e.scale / 2.45 : e.kind === 'striker' ? 5.5 * e.scale / 4.4 : 0.6; return p }
const WELL = { m: new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0x05010c, toneMapped: false })) }; WELL.m.visible = false; S.add(WELL.m);
function launchSpecial() {
  const name = SPECIALS[SP.i]; SP.t = 0; SP.q = []; SP.fn = null; musicDuck(0.6); setTimeout(() => musicDuck(1), 1800);
  const at = (t, fn) => SP.q.push({ at: t, fn }), run = d => { SP.run = SP.dur = d }, vol = { vol: 0.85 };
  if (name === 'Twin Lasers') {
    /* 0.19.0: the twin barrels point where the main gun points and their beams go there too: aim, and they cut through everything on that line, flyers and ground alike */
    run(2.4); snd('sweep', vol); snd('mega', { vol: 0.45, rate: 0.9 }); shake(0.3); const em = [0, 1].map(i => ({ i, p: muzMain(i), d: new THREE.Vector3() })), cut = new Map(), col = [0.5, 0.3, 1], o = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Vector3(); let scar = 0;
    for (const m of em) { muzzle(m.p.x, m.p.y, m.p.z, col, 1.3); flash(m.p.x, m.p.y, m.p.z, 8, 0.3, 0xa070ff, 40) }
    SP.fn = (u, dt) => { shake(0.02 * FR.k); const k = Math.min(1, u * 9, (1 - u) * 9), yaw = yawRig.rotation.y + T.yaw, c0 = Math.cos(T.pitch); let len = 420;
      /* what counts as hit is measured from the main gun's own line, so whatever the crosshair is on is cut, near or far */ yawRig.localToWorld(o.set(TUR.x, TUR.py - EYE, TUR.z)); dir.set(-Math.sin(yaw) * c0, Math.sin(T.pitch), -Math.cos(yaw) * c0); const reach = Math.min(420, groundHit(o, dir)) + 14, bh = BOSS.cur && hitTest(o, dir, 420, true).find(h => h.e === BOSS.cur); /* a boss is only hit where its body is */
      for (const e of E.list) { if (!live(e)) continue; const boss = e.kind === 'boss', p = boss ? e.pos : aimAt(e); q.copy(p).sub(o); const dist = q.length(), along = q.dot(dir); if (along < 6 || (!boss && dist > reach)) continue;
        /* how far off the line it is, 1 is a miss: small targets get a little help */ const off = boss ? (bh ? 0 : 1) : Math.acos(clamp(along / dist, -1, 1)) / (0.075 + e.k.size * 1.6 / dist); if (off >= 1) continue;
        if (boss) len = Math.min(len, bh.t); if (cut.has(e) && !(boss && SP.t - cut.get(e) > 1.1)) continue; cut.set(e, SP.t); /* held on a boss, they bite twice */ const c = p.clone(); for (const s of [0, 0.06]) later(s, () => { if (!live(e)) return; impact(c.x, c.y, c.z, 2); flash(c.x, c.y, c.z, 8, 0.2, 0xa070ff, 50); damage(e, e.kind === 'drone' ? 99 : boss ? 60 : 38, 'special') }) }
      for (const m of em) { muzMain(m.i, m.p); dirMain(m.i, m.d); const L = Math.min(len < 420 ? Math.max(1, len - q.copy(m.p).sub(o).dot(dir)) : 420, groundHit(m.p, m.d)), B = m.p.clone().addScaledVector(m.d, L); heavy({ A: m.p.clone(), B, w0: 1.1 * k, w1: clamp(L / 60, 1.4, 7) * k, col, k, s: 1.6 }); FX.glow.add({ x: m.p.x, y: m.p.y, z: m.p.z, life: 0.02, s0: 5 * k, s1: 5 * k, c: [0.7, 0.5, 1], a0: 1, a1: 1, tank: 1 });
        if (L < 400 && scar <= 0 && k > 0.5) { impact(B.x, B.y + 0.5, B.z, 1.6); const gy = groundY(B.x, B.z); if (gy > -0.5 && B.y < Math.max(0, gy) + 2) FX.scorch.add(B.x, B.z, rnd(3, 5)) } } scar = scar <= 0 ? 0.09 : scar - dt };
  } else if (name === 'Side Railguns') {
    /* six piercing lances at the heaviest machines on screen; each one arcs on to the neighbours */
    run(1.7); const w = { boss: 9, striker: 5, gunship: 4, dropship: 3, raider: 2, drone: 1 };
    const tg = E.list.filter(e => live(e) && onScreen(e.pos)).sort((a, b) => w[b.kind] - w[a.kind] || a.pos.length() - b.pos.length()).slice(0, 6);
    /* against a mega ship half the volley goes into it */ if (tg[0] && tg[0].kind === 'boss') tg.splice(1, 0, tg[0], tg[0]); tg.length = Math.min(6, tg.length); while (tg.length && tg.length < 6) tg.push(tg[tg.length % Math.max(1, tg.length)]);
    tg.forEach((e, n) => at(0.05 + n * 0.25, () => { const t = live(e) ? e : E.list.find(q => live(q) && onScreen(q.pos)); if (t) lanceAt(aimAt(t), n & 1) })); tg.slice(0, 2).forEach((e, n) => aimRail(n, aimAt(e)));
  } else if (name === 'Gravity Mortar') {
    /* a black star opens in the flock, drags every flier in, then collapses */
    const LOB = 0.55; run(2.5 + LOB); const f = E.list.filter(e => live(e) && FLY[e.kind] && onScreen(e.pos)), c = f.reduce((a, e) => a.add(e.pos), new THREE.Vector3()).divideScalar(Math.max(1, f.length)); if (!f.length) c.set(0, EYE + 12, -70); c.set(clamp(c.x, -38, 38), clamp(c.y, EYE + 8, EYE + 24), clamp(c.z, -85, -50));
    const m0 = muzMort(); kickMort(); muzzle(m0.x, m0.y, m0.z, [0.7, 0.4, 1], 1.4); flash(m0.x, m0.y, m0.z, 8, 0.3, 0xa070ff, 40); shake(0.35); snd('howitzer', { vol: 0.55, rate: 1.35 }); snd('bcharge', { vol: 0.9, rate: 0.6 }); WELL.m.position.copy(c);
    SP.fn = (u0, dt) => { if (SP.t < LOB) { const q = SP.t / LOB, x = m0.x + (c.x - m0.x) * q, y = m0.y + (c.y - m0.y) * q + Math.sin(q * Math.PI) * 9, z = m0.z + (c.z - m0.z) * q; WELL.m.position.set(x, y, z); WELL.m.scale.setScalar(1.1); WELL.m.visible = true; FX.glow.add({ x, y, z: z + 1.5, life: 0.02, s0: 11, s1: 11, c: [0.6, 0.25, 1], a0: 1, a1: 1 }); FX.glow.add({ x, y, z, life: 0.35, s0: 5, s1: 1, c: [0.6, 0.25, 1], a0: 0.7, a1: 0 }); return }
      WELL.m.position.copy(c); const u = Math.min(1, (SP.t - LOB) / 2.5), k = Math.min(1, u * 5) * (u > 0.88 ? Math.max(0.05, (1 - u) / 0.12) : 1), r = 5.2 * k * (1 + 0.05 * Math.sin(SP.t * 40)); WELL.m.visible = true; WELL.m.scale.setScalar(r); shake(0.018 * FR.k);
      const V = _o.copy(cam.getWorldPosition(new THREE.Vector3())).sub(c).normalize(), bx = c.x - V.x * r * 1.3, by = c.y - V.y * r * 1.3, bz = c.z - V.z * r * 1.3; FX.glow.add({ x: bx, y: by, z: bz, life: 0.02, s0: r * 5.6, s1: r * 5.6, c: [0.55, 0.2, 1], a0: 1, a1: 1 }); FX.glow.add({ x: bx, y: by, z: bz, life: 0.02, s0: r * 3.1, s1: r * 3.1, c: [1, 0.85, 1], a0: 1, a1: 1 });
      for (let i = 0; i < 5; i++) { if (!every(1)) continue; const a = rnd(0, 6.28), b = rnd(-0.8, 0.8), R0 = rnd(18, 44), d = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), p = c.clone().addScaledVector(d, R0), sp = rnd(60, 95); FX.lines.add({ p: [p.x, p.y, p.z], v: [-d.x * sp + d.z * 18, -d.y * sp, -d.z * sp - d.x * 18], len: 4, life: R0 / sp * 0.85, w: 0.22, c: [0.75, 0.5, 1] }) }
      for (const e of E.list) { if (!live(e) || !FLY[e.kind]) continue; const d = e.pos.distanceTo(c), R = 95; if (d > R || d < 1) continue; const g = (e.kind === 'drone' ? 3.4 : 1.1) * dt * Math.min(1, u * 4); _d.copy(c).sub(e.pos); e.pos.addScaledVector(_d, Math.min(0.5, g)); e.pos.x += -_d.z / d * 26 * dt; e.pos.z += _d.x / d * 26 * dt; if (Math.random() < dt * 5) arc(e.pos.clone(), c, [0.7, 0.4, 1], 0.25); if (d < 7 && e.kind === 'drone') damage(e, 99, 'special') } };
    at(2.42 + LOB, () => { WELL.m.visible = false; bigBlast(c.x, c.y, c.z, 2.8); FX.glow.add({ x: c.x, y: c.y, z: c.z, life: 0.5, s0: 90, s1: 30, c: [0.6, 0.3, 1], a0: 1, a1: 0 }); snd('strikeslam', { vol: 0.8, rate: 0.75 }); shake(0.8);
      for (const e of E.list.slice()) if (live(e)) { const d = e.pos.distanceTo(c); if (d < 62) damage(e, e.kind === 'boss' ? 90 : 60 * (1 - d / 90), 'special') } });
  } else {
    /* both racks: marked machines first, then whatever is heaviest, then the ground in front of it */
    run(2.2); barrage(16 + 8 * UP.racks, 1.5, 24);
  }
}
/* n missiles over t seconds. wall: a full-stage strike that also walks a line of blasts from one side to the other */
function barrage(n, t, dmg, wall = false) {
  const w = { boss: 6, striker: 5, gunship: 5, dropship: 4, raider: 3, drone: 2, rocket: 3 }, all = E.list.filter(e => live(e) && (wall || onScreen(e.pos))).sort((a, b) => (MARK.has(b) - MARK.has(a)) * 20 + w[b.kind] - w[a.kind]), marks = all.filter(e => MARK.has(e)), dir = Math.random() < 0.5 ? -1 : 1, B = BOSS.cur, open = B && !B.fin ? B.guns.filter(g => g.open && !g.dead) : [];
  for (let i = 0; i < n; i++) { const o = { n: i, delay: i / n * t, dmg, big: i % (wall ? 4 : 5) === 0 }, pool = marks.length && i % 5 < 3 ? marks : all;
    if (pool.length && (!wall || i % 3 === 0)) { const e = o.e = pool[i % pool.length]; if (e.kind === 'boss' && open.length) { const g = open[i % open.length]; o.gun = g; o.spot = v => gunPos(e, g, v); o.dmg = 11 } }
    else { const u = i / n; o.to = new THREE.Vector3(dir * (-75 + 150 * u) + rnd(-6, 6), 0, wall ? rnd(-78, -34) : rnd(-66, -32)); o.dur = 1.5; o.to.y = Math.max(0, groundY(o.to.x, o.to.z)) } missile(o) }
  MARK.clear();
}
function lanceAt(target, i = 0) {
  const col = [0.1, 0.8, 1], o = muzRail(i), d = target.clone().sub(o).normalize(); aimRail(i, target); kickRail(i);
  const gT = Math.min(groundHit(o, d), 900), hits = hitTest(o, d, gT, true), end = o.clone().addScaledVector(d, gT);
  heavy({ A: o, B: end, w0: 0.5, w1: Math.min(8, 1.6 + gT * 0.02), col, life: 0.42, s: 2 }); muzzle(o.x, o.y, o.z, col, 0.6); flash(o.x, o.y, o.z, 8, 0.25, 0x7fe8ff, 30);
  VIEW.kick += 0.012; shake(0.34);
  snd('lance', { vol: 0.8, rate: rnd(0.92, 1.02) }) || snd('mega', { vol: 0.6 }); snd('bigboom', { vol: 0.25, rate: 1.3 }); snd('zap', { vol: 0.4, rate: rnd(0.8, 1.1) });
  let n = 0; const seen = new Set(); for (const h of hits) { const pt = o.clone().addScaledVector(d, h.t); seen.add(h.e); impact(pt.x, pt.y, pt.z, h.e.kind === 'boss' ? 4 : 2); sparks(pt.x, pt.y, pt.z, 12, [0.7, 0.95, 1], 20, 1); if (damage(h.e, 52 * (h.weak ? 1.5 : 1), 'special', h.gun)) n++;
    let from = pt; E.list.filter(q => live(q) && !seen.has(q) && q.kind !== 'boss' && q.pos.distanceTo(pt) < 48).sort((a, b) => a.pos.distanceTo(pt) - b.pos.distanceTo(pt)).slice(0, 3).forEach(q => { seen.add(q); const t = aimAt(q); arc(from, t, [0.5, 0.95, 1], 0.6); from = t; if (damage(q, 18, 'special')) n++ }) }
  if (gT < 899) { explosion(end.x, end.y, end.z, 0.8, { debris: false }); blastRadius(end, 8, 7) }
  if (n >= 2) callout(n >= 3 ? 'Skewered x' + n : 'Double Pierce');
}
function groundFX(p, k) {
  if (Math.random() > k) return;
  if (p.y < 0.6 && p.z < -60) FX.puff.add({ x: p.x, y: 0.3, z: p.z, vx: rnd(-1, 1), vy: rnd(4, 9), vz: rnd(-1, 1), life: 0.9, s0: 0.8, s1: 3, c: STAGE.wet, a0: 0.6, a1: 0, drag: 1, grav: 12 });
  else FX.puff.add({ x: p.x, y: p.y + 0.3, z: p.z, vx: rnd(-1, 1), vy: rnd(1, 3), vz: rnd(-1, 1), life: 0.8, s0: 0.6, s1: 2.6, c: STAGE.dust || [0.7, 0.62, 0.54], a0: 0.55, a1: 0, drag: 2 });
}

// ---------- scoring, combo ----------
function score(e, killed, weak) {
  if (!killed) return false;
  return true;
}
const CBK = {
  onKill(e, src) {
    if (G.mode === 'over') return;
    G.killN++;
    G.combo++; G.comboT = 2.4; G.mult = Math.min(10, 1 + Math.floor(G.combo / 5));
    const pts = e.k.score * G.mult * G.sk; G.score += pts;
    popAt(e.pos, '+' + pts, e.k.score >= 500); G.kills.push(G.t); if (SP.warn <= 0 && SP.run <= 0) SP.k = Math.min(1, SP.k + e.k.score / 6000);
    if (src === 'chain') { G.chains = (G.chains || 0) + 1 }
    if (e.kind === 'gunship') callout('Gunship Down'); else if (e.kind === 'dropship') callout(e.cargo > 0 ? 'Dropship Down, No Survivors' : 'Dropship Down'); else if (e.kind === 'striker') callout(e.tank ? 'Tank Down' : 'Walker Down'); else if (e.kind === 'boss') callout(e.b.name + ' Going Down');
  },
  onBunkerHit(dmg, p, lite) {
    /* 0.3.0 Void Ace shields: the barrier soaks every hit first; the hull only takes damage while the shield is down */
    if (G.mode !== 'play') { shieldHit(p, false); shake(0.03); return }
    if (G.shield > 0) return; /* nothing lands while the camera is away */ if (p) G.hitP = p.clone(); dmg *= HARD * (1 + 0.25 * G.sector + WAR.dmg) * (G.hunt ? HUNT_DMG : 1); /* one attack can cost about a full shield, never the whole run: the more has landed in the last seconds, the less the next hit does */ { const was = G.burst || 0, b = Math.max(0, was - 12 * (G.t - (G.burstT || 0))); dmg *= Math.max(0.06, 1 - b / 115); G.burst = b + dmg; G.burstT = G.t }
    if (lite && G.sh < G.shMax * 0.12 && (G.sh > 0 || G.shT > REGEN[0])) return; /* a shield that is just coming back is not knocked down again by a stray shot */
    if (!lite) { G.lastHit = 0; G.shT = 0 } /* the small turrets sting, but they never hold the shield down */
    if (G.sh > 0) {
      G.sh = Math.max(0, G.sh - dmg); shieldHit(p, false, lite ? 0.3 : 1); shake(lite ? 0.012 : 0.035 + dmg * 0.005);
      snd('shieldhit', { vol: 0.45, rate: rnd(0.92, 1.08) }) || snd('impact', { vol: 0.22, rate: 1.7 });
      if (G.sh <= 0) { G.shT = 0; shieldHit(p, true); callout('Shields Down'); snd('vo_shieldsdown', { vol: 0.9 }); snd('shielddown', { vol: 0.7 }) || snd('alarm', { vol: 0.45 }); shake(0.25) }
      return;
    }
    shieldHit(p, true);
    G.hp = Math.max(0, G.hp - dmg * 0.6); /* armoured hull: hits land softer than on the barrier */ shake(0.12 + dmg * 0.03); $('dmg').style.opacity = Math.min(0.9, +($('dmg').style.opacity || 0) + 0.25 + dmg * 0.06);
    snd('hullclang', { vol: 0.6, rate: rnd(0.9, 1.05) }) || snd(['hitmetal1', 'hitmetal2', 'hitmetal3'][(Math.random() * 3) | 0], { vol: 0.5, rate: rnd(0.8, 1) }); snd('impact', { vol: 0.35 });
    if (G.hp <= 0) gameOver();
  },
  hitBoss, dieBoss,
  /* left alone on the deck, boarders tear at the hull itself, shield or no shield */
  onTear(e, dt) { if (every(0.35)) FX.lines.add({ p: [e.pos.x + rnd(-1, 1), e.pos.y + 1, e.pos.z + 1.5], v: [rnd(-6, 6), rnd(4, 11), rnd(0, 6)], len: 0.25, grav: 18, life: rnd(0.3, 0.6), w: 0.07, c: [1, 0.75, 0.35] }); if (G.mode !== 'play' || G.shield > 0) return; const seen = onScreen(_o2.copy(e.pos).setY(e.pos.y + 3.2)); if (!e.tore) { e.tore = 1; callout('Boarders Tearing The Hull') } G.lastHit = 0; /* 0.16.5: looking up at a giant you cannot see the deck, so what claws there out of sight does a quarter of the harm */ G.hp = Math.max(0, G.hp - (seen ? 1.7 : 0.42) * dt); if (seen) e.unseen = 0; else if (G.hp > 0 && (e.unseen = (e.unseen || 0) + dt) > 6) { /* and the tank shocks it off */ flash(e.pos.x, e.pos.y + 2, e.pos.z, 5, 0.3, 0x9fd0ff, 60); snd('hullclang', { vol: 0.6, rate: 1.3 }); damage(e, 999, 'special'); return } if (Math.random() < dt * 2) snd('hullclang', { vol: 0.4, rate: rnd(0.9, 1.2) }); if (G.hp <= 0) gameOver() },
  onCow(c, saved) { if (G.mode !== 'play') return; if (saved) { const pts = 2500 * G.mult * G.sk; G.score += pts; popAt(c.o.position, '+' + pts, true); callout(STAGE.side.saved); c.lit = true } else callout(STAGE.side.lost) },
  onCall(t) { if (G.mode === 'play' || SHOWCASE) callout(t) },
};
setCallbacks(CBK);

// ---------- director: three sectors. Each is a rolling fight, a boss, a choice of road, then a breakthrough drive into the next area ----------
const SECT = [{ t: 80, name: 'Sector 1' }, { t: 90, name: 'Sector 2' }, { t: 95, name: 'Sector 3' }];
const JUMP = 205, ENTRY = -185; /* how far past an area the tank drives before the cut, and where the next one picks it up */
/* 0.15.1 difficulty: how hard everything hits on this stage, and the shield's refill (seconds without a hit, share a second). ?hard= scales it for tests */
const HARD = (STAGE.hard || 1) * (+Q.get('hard') || 1), REGEN = [4, 0.09];
/* 0.16.0: every stage is the old War Road from the first second: more machines, harder hits, double score (Jacob, 24 Dec 2026). There is no road to pick */
/* Titan Run has no shield refill inside a fight and few upgrades, so hits land softer, and equally hard on every stage. ?hd= tries others in tests */
const HUNT_DMG = (+Q.get('hd') || 0.8) / HARD;
const WAR = { push: +Q.get('push') || 1.7, dmg: 0.5 }; /* above the old road's 1.35 and 0.2: the flak clears crowds faster than the laser did */
const DV = { at: {} }; const once = (k, on = true) => on && !DV.at[k] ? (DV.at[k] = 1) : 0;
/* roll toward ground position s, easing off as it gets there */
function rollTo(s, max) { ROLL.want = clamp((s - ROLL.s) * 0.7, 0, max); if (s - ROLL.s < 0.15) ROLL.want = 0 }
function stepRoll(dt) { ROLL.v = damp(ROLL.v, ROLL.want, ROLL.want > ROLL.v ? 1.1 : 2.6, dt); if (ROLL.v < 0.02 && !ROLL.want) ROLL.v = 0; if (ROLL.v) rollBy(ROLL.v * dt); ROLL.tilt = damp(ROLL.tilt, ROLL.tiltTo, ROLL.tiltTo ? 4 : 3, dt) }
function director(dt) {
  const D = G.dir, lim = k => E.list.filter(e => e.kind === k && !e.dying).length, sec = G.sector, demo = G.mode === 'demo', title = G.mode === 'title';
  G.secT += dt; const len = demo ? 38 : title ? 1e9 : SECT[sec].t, u = Math.min(1, G.secT / len);
  if (G.phase === 'wave' && G.secT >= len) { G.phase = 'warn'; G.phT = 2.6; callout(BOSSES[sec].name + ' Incoming'); snd('alarm', { vol: 0.5 }); snd('charge', { vol: 0.4, rate: 0.6 }) }
  if (G.phase === 'warn') { G.phT -= dt; if (G.phT <= 0) { G.phase = 'boss'; if (G.hunt) TAKE.at = -99; const b = spawnBoss(sec, demo ? 0.4 : 1 + 0.1 * G.ups); b.t = 0 } }
  if (G.phase === 'boss') { rollTo(ROLL.s, 0); if (G.hunt && BOSS.cur && !BOSS.cur.dying) H.t += dt; { const b = BOSS.cur, h = b && b.b.h; if (b && !b.dying && (b.giant ? (b.b.burst ? b.t > 1.5 : b.b.burrow ? b.t > 2.2 : b.b.drop ? b.t > 2.6 : Math.abs(b.gz - b.bz) < h * (b.b.sprint ? 0.9 : 0.5)) && (b.state === 'in' || b.t - (b.arr ??= b.t) < 3) : b.t > 3.6) && SP.run <= 0 && SP.warn <= 0 && !CINE.on /* waits for a special to finish, rather than losing its one chance */ && once('tBoss')) { /* 0.16.5: a giant is caught as it breaks out or takes its last steps, tilting from the ground to the face. With a crowd still on you the lens leans in instead */ const t0 = b.t, rise = () => clamp((b.t - t0) / 1.1, 0, 1); if ((!b.b.burst && /* a climb out of the ground always gets its shot */ (E.list.some(o => !o.dying && (o.state === 'ledge' || o.state === 'hop')) || E.list.filter(o => o !== b && live(o)).length > 3)) || !take(b.b.burst ? 5.4 : b.giant ? 2.4 : 1.8, SHOTS.push(() => b.b.burst ? new THREE.Vector3(b.hole.x, b.hole.y + h * (0.08 + 0.2 * clamp((b.t - 2.9) / 1.6, 0, 1)), b.hole.z) : b.giant ? new THREE.Vector3(b.pos.x, b.b.drop ? Math.max(h * 0.5, Math.min(b.pos.y, h * 1.5)) : 20 + (h * 0.62 - 20) * rise(), b.pos.z) : b.pos, b.b.burst ? () => { const p = b.b.peek || 0, k = clamp((b.t - 2.9) / 1.6, 0, 1); return h * (0.2 - p + (0.2 + p) * k) } : b.giant ? h * 0.42 : (b.b.len || 110) * 0.46), b.b.burst)) lens() } } /* one lifeline a boss fight, only when it is going badly */ if (!demo && !G.hunt && !G.fin && G.sh <= 0 && once('powB')) supplyDrop('shield'); if (G.fin) { G.fin.t -= dt; if (G.fin.t <= 0) finisher(G.fin.e) } return }
  if (G.phase === 'clear') { rollTo(ROLL.s, 0); G.phT -= dt; if (G.hunt && sec < 2 && G.phT < 6.2 && once('offer')) offer(); if (G.phT <= 0) { if (sec >= 2 && !demo) { victory(); return } if (G.hunt) { nextFoe(); return } G.phase = 'drive'; DV.at = {}; DV.t = -0.6 } return }
  if (G.phase === 'drive') { drive(dt, lim); return }
  if (G.phase !== 'wave') return;
  /* the tank rolls in, then pushes forward twice as the fight goes on */
  const push = u > 0.68 ? 30 : u > 0.34 ? 15 : 0; if (push && once('push' + push) && !title) CB_call('Advancing'); rollTo(title ? 0 : push, 5.5);
  if (!title) for (const k of [0.42]) if (u > k && once('drop' + k)) { supplyDrop(); CB_call('Supply Drop') }
  if (!title) for (const k of [0.12, 0.31, 0.53, 0.79]) if (u > k && once('pow' + k)) supplyDrop(pickPower());
  const war = WAR.push, t = (sec * 55 + u * 60) * war; /* pressure: rises through a sector and from sector to sector */
  /* drone flocks arrive in beats; the next comes when the last is thinned out (or after a short wait) */
  const liveDrones = E.list.filter(e => e.kind === 'drone' && !e.dying && e.state !== 'pass').length;
  D.drone -= dt * war; const gap = Math.max(4, 8 - t / 45); if (D.drone <= 0 || (liveDrones < 3 && D.drone < gap - 2.2)) { D.drone = gap; if (liveDrones < 20) flock(Math.min(9, 4 + Math.floor(t / 40) + (Math.random() < 0.5 ? 1 : 0))) }
  if (GRAVE) { horde(D, dt * war, t, u, sec, lim); return }
  D.dropship -= dt * war; if (D.dropship <= 0) { D.dropship = Math.max(8, 13 - t / 40) * rnd(0.85, 1.15); if (lim('dropship') < 2 && lim('raider') < 9) { D.n = (D.n || 0) + 1; if (D.n % 3 === 0) boarders(2); else spawn('dropship', { cargo: 3 + Math.min(2, sec) }) } }
  D.gunship -= dt * war; if (D.gunship <= 0) { D.gunship = Math.max(13, 20 - t / 20) * rnd(0.85, 1.15); if (lim('gunship') < 1 + (sec > 0 ? 1 : 0)) spawn('gunship', { hpK: 1 + sec * 0.15 }) }
  D.striker -= dt * war; if (D.striker <= 0 && u < 0.85) { D.striker = Math.max(18, 28 - t / 20) * rnd(0.85, 1.15); if (lim('striker') < 1 + (sec > 1 ? 1 : 0)) { const w = spawn('striker', { hpK: 1 + sec * 0.12 }); CB_call('Walker Surfacing'); if (once('tWalk')) later(1.7, () => { if (w.alive && !w.dying && onScreen(w.pos)) lens() }) } }
}
LANT.saved = l => { if (G.mode !== 'play') return; popAt(new THREE.Vector3(l.x, LANT.H, l.z), 'Lit', true); callout(STAGE.side.saved) };
/* the dead come in packs: up out of the graves close by, or running over the hill in a crowd. The next pack starts when this one is thinned out */
function horde(D, dt, t, u, sec, lim) {
  /* the first seconds teach the rule without a word of it: one of them stops where the lamplight ends, right beside the road */
  if (sec === 0 && G.mode === 'play' && once('teach')) { const l = LANT.list[2]; D.pack = 6.5 * WAR.push; if (l) { spawn('raider', { x: l.x + 9.5, z: l.z - 3, far: 1, wait: 9, lamp: l }); later(2.3, () => CB_call('Shoot The Lantern')) } }
  if (sec === 2 && G.mode === 'play' && once('dark')) later(2.4, () => { if (lampsOut()) CB_call('Light The Dark Lanterns') });
  /* the crypt: spiders go for the lanterns, and the big ones throw the graves at you. The hill has more of both */
  const alive = f => E.list.filter(e => e.alive && !e.dying && e[f]).length, hole = () => { const h = HOLES.filter(q => q.z > -96 && q.z < -40); return h[(Math.random() * h.length) | 0] || { x: rnd(-30, 30), z: -60 } };
  if (sec > 0) { D.spid = (D.spid ?? 5) - dt; if (D.spid <= 0) { D.spid = sec > 1 ? 13 : 10; const k = Math.min(LITE ? 2 : 3, (LITE ? 3 : 6) - alive('spider')); for (let i = 0; i < k; i++) { const q = hole(); spawn('raider', { spider: 1, x: q.x + rnd(-4, 4), z: q.z - i * 4, snuff: i < 2 ? prey() : null }) } if (k > 0 && once('tSpid')) CB_call('Spiders') }
    D.big = (D.big ?? 12) - dt; if (D.big <= 0) { D.big = sec > 1 ? 21 : 24; if (alive('big') < (sec > 1 && !LITE ? 2 : 1)) { const s = Math.random() < 0.5 ? -1 : 1; spawn('raider', { big: 1, x: s * rnd(18, 40), z: -rnd(66, 84) }); if (once('tBig')) CB_call('Shoot The Stones') } } }
  D.pack = (D.pack ?? 0.8) - dt; const n = lim('raider'), max = LITE ? 14 : 25; if (D.pack > 0 && !(n < 3 && D.pack < 3.4)) return; if (n > max - 5) { D.pack = 1; return }
  D.pack = Math.max(4.6, 7.4 - t / 45); D.packN = (D.packN || 0) + 1; const size = Math.min(max - n, 5 + Math.min(1, sec) + Math.floor(u * 3)), near = D.packN % 3 !== 0, run = G.runId;
  if (near) { const h = HOLES.filter(q => q.z > -92 && q.z < -34).sort(() => Math.random() - 0.5); for (let i = 0; i < size; i++) { const q = h[i % Math.max(1, h.length)] || { x: rnd(-30, 30), z: rnd(-80, -40) }; later(i * 0.17, () => { if (G.phase === 'wave' && G.runId === run) spawn('raider', { x: q.x + rnd(-2, 2), z: q.z + rnd(-2, 2), snuff: i === 0 && D.packN > 2 ? prey() : null }) }) } }
  else if (sec === 2) { /* the last hill: from both sides at once */ for (let i = 0; i < size + 2; i++) { const s = i & 1 ? 1 : -1; later(i * 0.06, () => { if (G.phase === 'wave' && G.runId === run) spawn('raider', { x: s * rnd(56, 84), z: -rnd(92, 128), far: 1, snuff: i === 0 ? prey() : null }) }) } snd('zhorde', { vol: 0.5 }); if (once('tSides')) CB_call('From Both Sides') }
  else { const c = rnd(-42, 42); for (let i = 0; i < size + 2; i++) later(i * 0.06, () => { if (G.phase === 'wave' && G.runId === run) spawn('raider', { x: c + rnd(-13, 13), z: -142 - rnd(0, 26), far: 1 }) }); snd('zhorde', { vol: 0.5 }); if (once('tHorde')) CB_call('They Are Coming Over The Hill') }
}
/* ---------- camera moments: one or two seconds from your own seat, zooming in on what matters, then straight back to where you were looking ----------
   Only at natural beats, never twice within 14 s, never over a special or the finisher. Nothing can hurt you meanwhile, time runs at about half speed, and a fresh pull of the trigger ends it */
const TAKE = { at: -99, on: localStorage.bzCam !== '0' };
/* 0.16.5: in the middle of a fight the lens leans in a little instead, with the gun live and nothing turned: 50 to 44 degrees and back */
const LENS = { t: 9, f: 0 }; function lens() { if (!TAKE.on || (G.mode !== 'play' && G.mode !== 'demo') || CINE.on || LENS.t < 1.3) return; LENS.t = 0; LENS.f = cam.fov }
function stepLens(rdt) { if (LENS.t >= 1.3) return; LENS.t += rdt; const s = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }; cam.fov = LENS.f - 6 * s(LENS.t / 0.35) * (1 - s((LENS.t - 0.85) / 0.45)); if (LENS.t >= 1.3) cam.fov = LENS.f; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true) }
function take(dur, view, must) { if (!TAKE.on || (G.mode !== 'play' && G.mode !== 'demo') || CINE.on || G.fin || SP.run > 0 || SP.warn > 0 || (!must && CLOCK.real - TAKE.at < 14)) return false; if (LENS.t < 1.3) { LENS.t = 9; cam.fov = LENS.f; cam.updateProjectionMatrix() } TAKE.at = CLOCK.real; G.shield = Math.max(G.shield, dur + 1.2); cine(dur, view, null); CINE.skip = true; CINE.rel = false; G.takes = (G.takes || 0) + 1; return true }
/* the side objective nearest the middle of the view: a shore gun, a radar, a tower or the cows */
function landmark() { let b = null, bs = 1e9; if (CITY) b = { x: 0, z: -240 }; /* the towers stand too close to frame: look down the burning avenue */ else if (GRAVE) b = LANT.list.find(l => l.lit && l.z < -50 && l.z > -110) || null; else for (const c of E.cows || []) { if (c.st === 'gone' || !isFinite(c.x + c.z)) continue; const s = Math.abs(c.x) + Math.abs(c.z + 95) * 0.5; if (c.z < -30 && s < bs) { bs = s; b = c } } if (!b) return;
  const h = GRAVE ? 8 : CITY ? 30 : ICE ? 9 : UFO ? 3 : 4, r = GRAVE ? 14 : CITY ? 42 : ICE ? 17 : UFO ? 13 : 9; take(1.5, SHOTS.push(() => new THREE.Vector3(b.x, Math.max(0, groundY(b.x, b.z)) + h, b.z), r)) }
/* a lander swings in over the bow and drops machines onto the deck */
function boarders(n) {
  /* among the graves nobody comes by ship: they break out right in front of the bow */
  if (GRAVE) { const run = G.runId; for (let i = 0; i < n * 2 + 1; i++) later(i * 0.14, () => { if (G.runId === run && G.mode !== 'over') spawn('raider', { x: (i & 1 ? 1 : -1) * rnd(9, 26), z: -rnd(34, 50) }) }); CB_call('Under Your Tracks'); return }
  const e = spawn('dropship', { cargo: n, x: rnd(-14, 14) }); e.deck = true; e.cow = null; e.drop.z = -31; CB_call('Boarders Incoming') }
/* the breakthrough: flat out through whatever is in the way. At the far end the racks empty over the whole stage, and that shot is the cut into the next area */
function drive(dt, lim) {
  const s = ROLL.s; DV.t = (DV.t || 0) + dt;
  if (!DV.at.jump) { rollTo(JUMP + 60, 18);
    if (once('go', DV.t > 0)) { callout('Breakthrough'); snd('ghorn', { vol: 0.5, rate: 1.3 }); flock(6); roadblock(-150) } if (once('b1', DV.t > 2.4)) boarders(2); if (once('f2', DV.t > 5)) flock(6);
    if (once('barrage', s > JUMP - 26)) { deploy('pod', 6); MARK.clear(); G.shield = 3; const slow = 0.55; barrage(LITE ? 34 : 60, 1.9 * slow, 40, true); snd('hatch', { vol: 0.8 }); callout('Full Barrage'); cine(1.9, SHOTS.racks, nextArea) } }
  else { rollTo(0, 18); if (once('f3', DV.t > 2.6)) { flock(7); roadblock(-160) } if (once('b2', DV.t > 3.2)) { spawn('gunship', { hpK: 1 }); boarders(3) } if (once('c1', DV.t > 4)) { supplyDrop(); CB_call('Supply Drop') }
    if (s > -2) { G.sector = (G.sector + 1) % 3; G.secT = 0; G.phase = 'wave'; DV.at = {}; const D = G.dir; callout(SECT[G.sector].name); later(1.2, landmark); D.drone = 1.5; D.dropship = 3; D.gunship = 9; D.striker = 14 } }
}
/* ---------- Titan Run (Jacob, 25 Dec 2026; "hunt" in the code and saves, rules in hunt.js): boss, a short calm with a choice of two upgrades, boss ---------- */
function foe(t) { G.phase = 'warn'; G.phT = t; later(t - 2.6, () => { if (!G.hunt || G.phase !== 'warn') return; callout(BOSSES[G.sector].name + ' Incoming'); snd('alarm', { vol: 0.5 }); snd('charge', { vol: 0.4, rate: 0.6 }) }) }
function nextFoe() { endOffer(); G.sector++; G.secT = 0; DV.at = {}; mood(G.sector); foe(2.7) }
/* two crates come down side by side with their names on them. Shoot one, the other flies off */
const OFFER = []; function endOffer(keep) { for (const o of OFFER) { o.el.remove(); if (o.p !== keep && o.p.alive) { o.p.alive = false; o.p.fly = 0.01 } } OFFER.length = 0 }
function offer() {
  const a = UPS.filter(q => q[1]()); callout('Shoot One Upgrade');
  for (const s of [-1, 1]) { const q = a.splice((Math.random() * a.length) | 0, 1)[0], p = supplyDrop(), el = document.createElement('div'); p.pos.set(s * 15, 36, -50); p.t = s * 1.7 + 1.7; el.className = 'pick'; el.textContent = q[0]; $('pops').appendChild(el); OFFER.push({ p, el });
    p.pick = () => { endOffer(p); q[2](); G.ups++; callout(q[0]); popAt(p.pos, q[0], true); shake(0.2); G.phT = Math.min(G.phT, 2.2) } }
}
function stepOffer() { for (const o of OFFER) { const v = _o2.copy(o.p.pos); v.y -= 4.6; v.project(cam); o.el.style.opacity = o.p.alive && v.z < 1 ? 1 : 0; o.el.style.transform = `translate(-50%,0) translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)` } }
E.onStop = () => { if (!G.hunt || G.mode !== 'play') return; if (++H.stops === STOPS) later(1.2, () => { if (G.hunt && G.mode === 'play') callout('Silencer Target Met') }) };
function nextArea() { G.lost += areaLost(); rollBy(ENTRY - ROLL.s, true); resetCows(); mood((G.sector + 1) % 3); if (GRAVE) { dropAll(); const s = (G.sector + 1) % 3; thick(s === 2 ? 1.5 : 1 + s * 0.15); if (s === 2) for (const i of [2, 3]) douse(LANT.list[i]) } DV.at.jump = 1; DV.t = 0; VIEW.yaw = VIEW.pitch = 0; G.calm = CLOCK.real + 0.8; shake(0.2);
  /* an army is waiting there, and the barrage already in the air comes down on it */ flock(9); flock(7); spawn('gunship', { hpK: 0.8 }); retarget(E.list.filter(live)) }
const areaLost = () => GRAVE ? lampsOut() : (E.cows ? E.cows.length : 0) - cowsLeft(), saved = () => GRAVE ? LANT.list.length * 3 - G.lost - areaLost() : E.cows ? E.cows.length * 3 - G.lost - areaLost() : 0;
/* each area has its own weather: the air thickens and the light shifts as you push deeper */
const MOOD = {}; function mood(i) { const f = S.fog, L = W.sun; if (!MOOD.f) Object.assign(MOOD, { f: f.density, c: f.color.clone(), l: L.color.clone(), i: L.intensity }); const war = i > 0 && !GRAVE; /* the graveyard keeps its moonlight: red haze turned the hills into a flat crimson band */ f.density = MOOD.f * [1, 1.25, 1.5][i] * (war ? 1.15 : 1); f.color.copy(MOOD.c); L.color.copy(MOOD.l); L.intensity = MOOD.i * [1, 0.92, 0.84][i]; if (war) { f.color.lerp(new THREE.Color(0x8a2c18), CITY ? 0.35 : 0.28); L.color.lerp(new THREE.Color(0xff5a30), 0.35) } else if (i) f.color.lerp(new THREE.Color(0x39506a), 0.12 * i) }
/* ---------- supply drops: upgrades that apply themselves and show on the tank ---------- */
const UPS = [['Side Guns', () => UP.guns < 2, () => { UP.guns++; deploy('las', 0.5) }], ['Missile Racks', () => UP.racks < 2, () => { UP.racks++; deploy('pod', 2) }], ['Split Shot', () => !G.split, () => { G.split = 1 }], ['Overcharge', () => G.over < 3, () => { G.over++ }], ['Reinforced Armor', () => true, () => { G.shMax += 30; G.sh = G.shMax; G.hp = G.hpMax }]];
ROAD.onCrate = p => { const a = UPS.filter(q => q[1]()), first = !G.ups, q = first ? UPS[0] : a[(Math.random() * a.length) | 0]; q[2](); G.ups++; callout(q[0]); popAt(p, q[0], true); shake(0.2) };
/* 0.15.0 power crates: they work on their own the moment they are shot (one trigger, nothing to hold or pick) */
const POWERS = {
  shield: ['Shield Refill', () => { G.sh = G.shMax; G.shT = 9; snd('shieldup', { vol: 0.9 }) }],
  storm: ['Missile Storm', () => { deploy('pod', 3); snd('hatch', { vol: 0.7 }); barrage(LITE ? 14 : 24, 1.3, 40) }],
  shock: ['Shockwave', p => { const o = new THREE.Vector3(p.x, p.y, p.z); snd('mega', { vol: 0.8, rate: 0.7 }); SCREEN.flash(0.25); shake(0.5); for (const e of [...E.list]) { if (!live(e) || !/drone|raider|rocket/.test(e.kind)) continue; const d = e.pos.distanceTo(o); later(0.05 + Math.min(0.7, d / 160), () => { if (!live(e)) return; const q = aimAt(e); if (d < 90) arc(o, q, [0.75, 0.4, 1], 0.5); damage(e, 999, 'special') }) } }],
};
let lastPow = '';
function pickPower() { if (G.sh < G.shMax * 0.4 && lastPow !== 'shield') return lastPow = 'shield'; const a = ['storm', 'shock'].filter(k => k !== lastPow); return lastPow = a[(Math.random() * a.length) | 0] }
ROAD.onPower = (k, p) => { const q = POWERS[k]; G.pows = (G.pows || 0) + 1; callout(q[0]); popAt(p, q[0], true); q[1]({ x: p.x, y: p.y, z: p.z }) };
ROAD.onRam = p => { CBK.onBunkerHit(38, new THREE.Vector3(0, 12, -6.6)); if (G.mode === 'play') callout('Rammed Through') };
ROAD.onBlock = (rammed) => { if (!rammed && G.mode === 'play') callout('Road Clear') };
RAM.bomb = s => CBK.onBunkerHit(20, new THREE.Vector3(s.x * 0.4, 11, -6.6));
RUNOVER.hit = (x, z, big) => { snd('crush', { vol: big ? 0.65 : 0.3, rate: rnd(0.85, 1.15), pan: x / 20 }); shake(big ? 0.22 : 0.07); for (let i = 0; i < (big ? 6 : 2); i++) FX.chunks.add({ x: x + rnd(-2, 2), y: groundY(x, z) + 1, z, vx: rnd(-9, 9), vy: rnd(5, 13), vz: rnd(-14, -2), s: [0.7, 0.4, 0.9], life: 3 }); if (big) { sparks(x, groundY(x, z) + 1.5, z, 14, [1, 0.7, 0.3], 14, 1); if (G.mode === 'play') { G.score += 100 * G.mult * G.sk; popAt(new THREE.Vector3(x, 6, z - 6), 'Crushed', false) } } };
/* ---------- the finisher: the boss hangs open, you mark the core, the main guns do the rest ---------- */
BOSS.onFin = e => { G.fin = { e, t: 7 }; const g = e.guns.find(q => q.core); aimMain(gunPos(e, g).clone()); deploy('main', 12); callout('Main Gun Ready: Shoot The ' + (e.b.giant && !e.b.android ? 'Heart' : 'Core')); snd('charge', { vol: 0.7, rate: 0.8 }); snd('alarm', { vol: 0.3 }) };
BOSS.onMark = e => finisher(e);
function finisher(e) { if (!G.fin || G.fin.go) return; G.fin.go = 1; hush(); /* the order is carried out: nothing over the picture */ /* the blast of the main guns sweeps the deck, and the camera sits there */ for (const r of E.list) if (live(r) && (r.state === 'ledge' || r.state === 'hop')) damage(r, 999, 'special'); const g = e.guns.find(q => q.core), at = () => gunPos(e, g).clone(); aimMain(at()); { const f = e.b.giant && e.guns.find(q => q.at === 'face'); TANK.headAt = f ? gunPos(e, f).clone() : null; if (f) TANK.headAt.y += e.b.h * 0.07 } deploy('main', 4); G.shield = 3; snd('bcharge', { vol: 1, rate: 0.7 }); cine(2.05, SHOTS.guns, () => { const p = at(); for (let i = 0; i < 3; i++) later(i * 0.1, () => bigBlast(p.x + rnd(-8, 8), p.y + rnd(-6, 6), p.z + 8, 3.4)); SCREEN.flash(0.7); shake(1); finishBoss(e); G.fin = null; /* back inside at once: nothing stands in front of the fall */ holster('main') });
  CINE.q = [[0.95, () => fireMain(0, at())], [1.35, () => fireMain(1, at())]] }
function flock(n, from) { const a = rnd(-0.9, 0.9); for (let i = 0; i < n; i++) { const e = spawn('drone', { ang: a + rnd(-0.22, 0.22), dist: rnd(100, 125) }); if (from) { e.pos.copy(from).add(new THREE.Vector3(rnd(-10, 10), -8, 12)); e.vel.set(rnd(-14, 14), rnd(-8, 4), 24) } } }
BOSS.launch = (e, n) => { if (E.list.filter(q => q.kind === 'drone' && !q.dying).length < 9) flock(n, e.pos) };
E.call = t => CB_call(t);
E.beamHit = (dmg, p) => { SH.k = Math.min(SH.k, 0.7); CBK.onBunkerHit(dmg, p) };
BOSS.onTur = p => { if (G.mode !== 'play') return; const pts = 250 * G.mult * G.sk; G.score += pts; popAt(p, '+' + pts, false) };
BOSS.onGun = (e, p) => { if (G.mode !== 'play') return; const pts = 1000 * G.mult * G.sk; G.score += pts; popAt(p, '+' + pts, true) };
BOSS.onDead = () => { if (G.phase !== 'boss') return; G.phase = 'clear'; G.phT = G.mode === 'demo' ? 4 : G.hunt && G.sector < 2 ? 9.2 : 5.5;
  /* the blast takes the rest of the wave with it */
  E.list.filter(e => e.alive && !e.dying && e.kind !== 'boss').forEach((e, i) => later(0.15 + i * 0.07, () => { if (e.alive && !e.dying) damage(e, 999, 'chain') }));
  later(1.6, () => { if (G.mode === 'play') { callout(G.hunt ? 'Boss ' + (G.sector + 1) + ' Of 3 Down' : SECT[G.sector].name + ' Clear'); snd('shieldup', { vol: 0.7 }); G.sh = G.shMax; if (!G.hunt) G.hp = Math.min(G.hpMax, G.hp + 30) } }) };
function CB_call(t) { if (G.mode === 'play' || SHOWCASE) callout(t) }

// ---------- HUD ----------
let hpCells = [];
function buildHUD() {
  const hb = $('hpbar'); for (let i = 0; i < 12; i++) { const c = document.createElement('i'); hb.appendChild(c) } hpCells = [...hb.children];
}
let shownScore = 0;
function hud(dt) {
  shownScore = G.score < shownScore ? G.score : Math.ceil(shownScore + (G.score - shownScore) * Math.min(1, dt * 12)); txt('sc', G.hunt ? clock(H.t) : shownScore.toLocaleString('en-US'));
  const c = $('combo'); c.classList.toggle('on', G.mult >= 2); txt('cx', 'x' + G.mult); bar('cbar', G.comboT / 2.4);
  bar('shbar', G.sh / G.shMax); $('shbar').classList.toggle('down', G.sh <= 0 && G.mode === 'play');
  const k = G.hp / G.hpMax, lit = Math.ceil(k * 12); hpCells.forEach((h, i) => { h.className = i >= lit ? 'off' : k < 0.25 ? 'crit' : k < 0.5 ? 'lo' : '' });
  /* one warning when the hull drops under a quarter; it can come again after a repair */
  if (k < 0.25 && k > 0 && !G.crit && G.mode === 'play') { G.crit = true; callout('Hull Critical') } else if (k > 0.45) G.crit = false;
  const dm = $('dmg'); dm.style.opacity = Math.max(0, +(dm.style.opacity || 0) - dt * 1.6);
  /* sector progress, or the mega ship's bar with its cannons */
  const B = BOSS.cur; $('bossbar').classList.toggle('on', !!B); $('hud').classList.toggle('boss', !!B); $('secbar').classList.toggle('on', !B && G.mode === 'play');
  if (B) { $('bname').textContent = B.b.name; bar('bhp', B.hp / B.hpMax); const gs = B.guns.filter(g => !g.core); $('bguns').textContent = gs.some(g => !g.dead) ? gs.map(g => g.dead ? '\u25C7' : '\u25C6').join(' ') : B.giant && !B.b.android ? 'Heart Exposed' : 'Core Exposed' }
  else if (G.mode === 'play') { txt('secname', (G.hunt ? 'Boss ' + (G.sector + 1) : SECT[G.sector].name) + ' Of 3'); bar('secfill', G.hunt ? (G.sector + (G.phase === 'clear' ? 1 : 0)) / 3 : G.secT / SECT[G.sector].t) }
  /* next special: name and charge */
  const busy = SP.warn > 0 || SP.run > 0; txt('spname', SPECIALS[SP.i]); bar('spbar', busy ? 1 : SP.k); $('sp').classList.toggle('go', busy);
}
/* closing lock-on rings on every enemy winding up a shot (studio light-gun telegraph) */
const LK = [];
function locks() {
  let n = 0; const TANH = Math.tan(cam.fov * Math.PI / 360), put = (p, R, k) => { const v = p.clone().project(cam); if (v.z > 1 || n >= 10) return;
    let el = LK[n]; if (!el) { el = document.createElement('div'); el.className = 'lk'; $('locks').appendChild(el); LK.push(el) }
    const d = Math.max(4, p.distanceTo(cam.getWorldPosition(_o))), px = Math.max(16, R / (d * TANH) * innerHeight / 2) * (1 + 1.6 * k) * 2;
    el.style.display = 'block'; el.style.width = el.style.height = px.toFixed(0) + 'px';
    el.style.transform = `translate(${((v.x * 0.5 + 0.5) * innerWidth - px / 2).toFixed(0)}px,${((-v.y * 0.5 + 0.5) * innerHeight - px / 2).toFixed(0)}px)`; n++ };
  for (const e of E.list) { if (!e.alive || e.dying) continue; if (e.guns) { for (const g of e.guns) if (g.st === 'wind' || g.held) put(gunPos(e, g), g.held ? 4.5 : 8, g.held ? 0.3 : Math.max(0, 1 - g.t / 1.7)) } else if (e.wind > 0) put(aimAt(e), e.k.ring, e.wind / e.windMax) }
  for (const e of MARK) { if (!e.alive || e.dying) MARK.delete(e); else put(aimAt(e), e.k.ring * 0.8, 0) } if (G.fin && !G.fin.go) put(gunPos(G.fin.e, G.fin.e.guns.find(g => g.core)), 11, 0.5 + 0.5 * Math.sin(G.t * 9));
  for (let i = n; i < LK.length; i++) LK[i].style.display = 'none';
}
let xhT = 0; function xhHit() { xhT = 0.08; $('xh').classList.add('hit') }
SCREEN.flash = k => { const f = $('sflash'); f.style.transition = 'none'; f.style.opacity = k; void f.offsetWidth; f.style.transition = 'opacity .35s ease-out'; f.style.opacity = 0 };
/* 0.16.2 three kinds of message. A warning gets a hazard frame, a tag and an alarm; an order (what to shoot now) a cyan frame; the rest is plain. A warning or an order holds the screen for a moment before anything else replaces it */
const WARN = /Incoming$|^(Shields Down|Hull Critical|Boarders Tearing The Hull|It Is Furious|It Is Reaching For Us|It Is Closing In|It Has The Tank|Point Blank|Blown Clear|Thrown Clear|Rammed Through|Walker Surfacing|Walker Ashore|Gunship Inbound)$/, ORDER = /^(Mark Targets|Main Gun Ready|Shoot One Upgrade)/;
/* 0.23.0: a boss's name stays up until it has been read, and the main gun order until it is obeyed. What comes meanwhile waits its turn, or is dropped once it is old news */
const SAY = { at: -9e9, hold: 0, id: 0, alarm: -9e9, lock: 0, q: [] }, ARRIVES = t => BOSSES.some(b => t === b.name + ' Incoming'), FINAL = /^Main Gun Ready/;
function sayNext() { SAY.id = 0; const now = performance.now(); SAY.q = SAY.q.filter(m => m.till > now); const m = SAY.q.shift(); if (m && (G.mode === 'play' || SHOWCASE)) callout(m.t, 1) }
function hush() { clearTimeout(SAY.id); SAY.id = 0; SAY.q.length = 0; SAY.hold = SAY.lock = 0; $('call').className = '' }
function callout(t, late) {
  if (t === 'Shields Up' && G.fin && G.fin.go) return; /* not across the finisher */
  const order = ORDER.test(t), warn = !order && (WARN.test(t) || t === STAGE.side.up || t === STAGE.side.lost), now = performance.now(), wait = SAY.at + SAY.hold - now, boss = ARRIVES(t), final = FINAL.test(t); clearTimeout(SAY.id);
  if (wait > 0 && !boss && !final && (SAY.lock || !warn && !order && !late)) { SAY.q = SAY.q.filter(m => m.t !== t); SAY.q[warn || order ? 'unshift' : 'push']({ t, till: now + (order ? 1500 : warn ? 4000 : 2600) }); SAY.q.length = Math.min(SAY.q.length, 3); SAY.id = setTimeout(sayNext, wait); return }
  const c = $('call'); $('calltx').textContent = STAGE.say[t] || t; $('calltag').textContent = order ? 'Fire' : 'Warning'; SAY.at = now; SAY.hold = boss ? 2300 : final ? 7000 : warn || order ? 900 : SAY.q.length ? 700 : 0; SAY.lock = boss || final ? 1 : 0; if (SAY.q.length) SAY.id = setTimeout(sayNext, SAY.hold); c.className = boss ? 'warn boss' : final ? 'order stay' : warn ? 'warn' : order ? 'order' : ''; void c.offsetWidth; c.classList.add('on');
  if (warn && G.mode === 'play' && now - SAY.alarm > 2500) { SAY.alarm = now; snd('alarm', { vol: 0.22, rate: 1.1 }) }
}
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
  if (G.mode === 'over') G.pull = performance.now(); /* skips the winning shot */
  if (G.mode !== 'play' || e.target.closest('button')) return;
  if (e.button === 0) { G.firing = true; G.tap = performance.now() }
});
addEventListener('pointerup', e => { if (e.button === 0) G.firing = false });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'b' || e.key === 'B') JSSGun.set(!JSSGun.on);
  if (e.code === 'Space' && G.mode === 'over' && !e.repeat) { G.pull = performance.now(); e.preventDefault() }
  if (e.code === 'Space' && G.mode === 'play') { G.firing = true; e.preventDefault() }
  if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && !e.repeat) { if (sheet()) ; else if (G.mode === 'play') pause(); else if (G.mode === 'paused') resume() }
});
addEventListener('keyup', e => { if (e.code === 'Space') G.firing = false });
/* 0.21.0 the studio's one light gun mode: lib/jss-lightgun.js */
JSSGun.hook({ playing: () => G.mode === 'play' && !SHOWCASE, own: '#xh', grow: '.btn,.hb' });
let padPrev = {}, hov = null, padKey = false; const dpad = [];
/* controller rumble follows the screen shake. Only a pad that was used in the last 20 s, so one lying on the desk stays quiet */
let rumK = 0, rumAt = 0, padAt = -99;
function rumble(p) { const now = performance.now() / 1000, k = SH.k, up = k - rumK; rumK = k; if (up < 0.07 || now - padAt > 20 || now - rumAt < 0.07 || G.mode !== 'play') return; rumAt = now; const v = p.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { startDelay: 0, duration: 90 + 260 * Math.min(1, k), strongMagnitude: Math.min(1, up * 1.1), weakMagnitude: Math.min(1, 0.15 + up * 0.8) }).catch(() => { }) }
function pads(dt) {
  const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of ps) { if (!p) continue;
    const ax = p.axes[2] ?? 0, ay = p.axes[3] ?? 0, lx = p.axes[0] ?? 0, ly = p.axes[1] ?? 0, rad = (x, y) => { const l = Math.hypot(x, y); if (l < 0.14) return [0, 0]; const n = Math.min(1, (l - 0.14) / 0.82) / l; return [x * n, y * n] }, [sx, sy] = rad(ax, ay), [tx, ty] = rad(lx, ly);
    const mx = sx || sy ? sx : tx, my = sx || sy ? sy : ty, ml = Math.hypot(mx, my); if (mx || my) { JSSGun.pad(true); const p = MENU() ? PTR : AIM; setPtr(p.x + mx * ml * 1500 * dt, p.y + my * ml * 1500 * dt) }
    const rtb = (p.buttons[7]?.value || 0) > 0.3 || p.buttons[0]?.pressed; 
    const st = p.buttons[9]?.pressed;
    /* menus: the crosshair is the pointer. A or RT presses what is under it, B goes back, Start resumes or starts */
    if (G.mode === 'play') { if (rtb !== padPrev.rt) G.firing = rtb; if (st && !padPrev.st) pause() }
    else { if (G.mode === 'over' && rtb && !padPrev.rt) G.pull = performance.now(); const b = document.elementFromPoint(PTR.x, PTR.y)?.closest('button') || null; if ((mx || my) && b !== hov) { hov && hov.classList.remove('hov'); hov = b; b && b.classList.add('hov') }
      /* the D-pad steps from button to button like the arrow keys; A then presses the lit one. Moving a stick goes back to the crosshair */
      if (mx || my) padKey = false; ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach((k, i) => { const d = !!p.buttons[12 + i]?.pressed; if (d && !dpad[i]) { padKey = true; hov && hov.classList.remove('hov'); hov = null; window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) } dpad[i] = d });
      if (p.buttons[1]?.pressed && !padPrev.b) { if (!sheet() && G.mode === 'paused') resume() }
      if (st && !padPrev.st) { if (sheet()) ; else if (G.mode === 'paused') resume(); else if (G.mode === 'title' || G.mode === 'result') startGame(G.hunt) }
      else if (rtb && !padPrev.rt) { const f = padKey && document.activeElement?.closest?.('button'); if (f) f.click(); else if (b) b.click() } }
    if (mx || my || rtb || st) padAt = performance.now() / 1000; rumble(p);
    padPrev = { rt: rtb, st, b: p.buttons[1]?.pressed }; break }
}

// ---------- flow ----------
function resetRun() {
  hush(); $('lost').classList.remove('on'); frameOff(); G.hitP = null;
  G.runId = (G.runId || 0) + 1; TAKE.at = -99;
  if (GRAVE) { dropAll(); hillDark(); thick(1) } clearEnemies(); resetCows(); resetDrums(); clearBoss(); clearDebris(); G.burst = G.burstT = 0; G.sector = 0; G.secT = 0; G.phase = 'wave'; G.phT = 0; G.shots = G.hits = G.killN = 0; G.runT = 0; G.score = 0; shownScore = 0; G.hp = G.hpMax; G.combo = 0; G.mult = 1; G.comboT = 0; G.t = 0; G.kills = []; G.firing = false; G.sh = G.shMax; G.shT = 9; SP.i = 0; SP.k = 0.47; SP.warn = 0; SP.run = 0; SP.q.length = 0; SP.fn = null; SP.last = -1; WELL.m.visible = false; clearHeavy();
  endOffer(); resetHunt(); G.fin = null; G.sk = 2; G.ups = 0; G.over = 0; G.split = 0; G.shMax = 150; G.sh = 150; G.lost = 0; G.shield = 0; UP.guns = UP.racks = 0; TANK.hurt = 0; MARK.clear(); clearRoad(); clearMissiles(); stopCine(false); stow(); aimMain(null); ROLL.v = ROLL.want = ROLL.tilt = ROLL.tiltTo = 0; DV.at = {}; rollBy(-46 - ROLL.s, true); mood(0);
  VIEW.yaw = VIEW.pitch = 0; G.calm = 0; G.dir = { drone: 0.6, dropship: 3, gunship: 12, striker: 20 };
}
function startGame(hunt = false) {
  G.hunt = hunt === true;
  unlock(); startMusic(); if (!windLoop) windLoop = loop('ambwind', 0.22);
  startEngine(); resetRun(); G.mode = 'play'; G.demo = false; setAim(PTR.x, PTR.y); window.jssCursor && jssCursor.play(true); $('title').classList.remove('on'); $('result').classList.remove('on'); $('hud').classList.add('on'); $('pbtn').classList.add('on'); callout('Roll Out'); take(1.9, SHOTS.open);
  if (G.hunt) { /* where a stage's own boss fights stand, past the first bend */ rollBy(30 - ROLL.s, true); settle(); clearUnder(); foe(4.8) }
}
function endRun(win) {
  if (G.hunt) return endHunt(win);
  window.jssCursor && jssCursor.play(false); G.firing = false; $('pbtn').classList.remove('on'); const nb = G.score > G.best; G.best = Math.max(G.best, G.score); localStorage['bzBest' + (STAGE.id === 'coast' ? '' : '_' + STAGE.id)] = G.best;
  $('rt').textContent = win ? STAGE.win : 'Tank Lost'; $('result').classList.toggle('win', !!win); $('rs').textContent = G.score.toLocaleString('en-US'); $('rk').textContent = nb ? 'New Best' : 'Best ' + G.best.toLocaleString('en-US');
  const row = (k, v) => `<div>${k}<b>${v}</b></div>`;
  $('rstat').innerHTML = '<p>' + (win ? (STAGE.side ? STAGE.side.stat(saved()) : 'All Three Bosses Destroyed') : 'Reached ' + SECT[G.sector].name + (BOSS.cur ? ', ' + BOSS.cur.b.name : '')) + '</p>' + row('Kills', G.killN) + row('Accuracy', Math.round(100 * G.hits / Math.max(1, G.shots)) + '%') + row('Time', Math.floor(G.runT / 60) + ':' + String(Math.floor(G.runT % 60)).padStart(2, '0')); cards(); topScores();
}
/* a hunt keeps its own times and medals and leaves the high scores alone */
function endHunt(win) {
  window.jssCursor && jssCursor.play(false); G.firing = false; endOffer(); $('pbtn').classList.remove('on'); const a = win ? saveHunt() : hunts(), got = earned(), best = a.top[0], beat = !win && (G.phase === 'clear' || !!BOSS.cur?.dying), n = G.sector + (beat ? 1 : 0);
  $('rt').textContent = win ? 'Titan Run Complete' : 'Tank Lost'; $('result').classList.toggle('win', !!win); $('rs').textContent = win ? clock(H.t) : n + ' Of 3'; $('rk').textContent = win && a.best ? 'New Best Time' : best ? 'Best ' + clock(best.t) : 'No Finished Run Yet';
  const say = ['Under ' + clock(par()).slice(0, -2), 'Hull Never Touched', 'Attacks Stopped: ' + H.stops + ' Of ' + STOPS], row = (k, v, on) => `<div${on ? ' class="got"' : ''}>${k}<b>${v}</b></div>`;
  $('rstat').innerHTML = '<p>' + (win ? 'All Three Bosses Destroyed' : (beat ? 'Lost After ' : 'Lost To ') + BOSSES[G.sector].name) + '</p>' + MEDALS.map((m, i) => row(m, win && got[i] ? 'Medal' : say[i], win && got[i])).join('');
  $('rtop').innerHTML = '<h3>Best Times</h3>' + a.top.map((r, i) => `<div${r === a.me ? ' class="me"' : ''}><i>${i + 1}</i><span>${r === a.me ? 'This Run' : r.d ? new Date(r.d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }) : 'Earlier'}</span><b>${clock(r.t)}</b></div>`).join(''); cards();
}
/* 0.15.1: the five best runs on this stage, this one lit up */
function topScores() {
  const key = 'bzTop_' + STAGE.id; let a = []; try { a = JSON.parse(localStorage[key] || '[]') } catch (e) { } if (!Array.isArray(a)) a = []; a = a.filter(r => r && isFinite(r.s));
  const old = +(localStorage[key + '_was'] || 0), me = { s: G.score, d: Date.now() }; if (!a.length && !old && G.best > G.score) a.push({ s: G.best, d: 0 }); a.push(me); a.sort((x, y) => y.s - x.s); a = a.slice(0, 5); try { localStorage[key] = JSON.stringify(a); localStorage[key + '_was'] = 1 } catch (e) { }
  $('rtop').innerHTML = '<h3>Best Scores</h3>' + a.map((r, i) => `<div${r === me ? ' class="me"' : ''}><i>${i + 1}</i><span>${r === me ? 'This Run' : r.d ? new Date(r.d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }) : 'Earlier'}</span><b>${r.s.toLocaleString('en-US')}</b></div>`).join('');
}
function gameOver() {
  if (G.mode !== 'play') return; G.mode = 'over'; endSpecials(); endRun(false); slowMo(0.25, 1.2, true); shake(1); hush();
  /* 0.23.0: the last blow bursts where it landed, out on the armour and small enough to see past, then the picture goes dark. It used to be a fireball right against the lens, which turned the whole screen white */
  { const p = _o2.copy(G.hitP || _o.set(0, 12, -6.6)).sub(_o.set(0, EYE, 0)); p.z = Math.min(p.z, -4); p.normalize().multiplyScalar(15); p.y = clamp(p.y + EYE, 8, 13.5); const { x, y, z } = p; explosion(x, y, z, 0.6, { debris: true }); sparks(x, y + 1, z, 26, [1, 0.6, 0.25], 15, 1.2); snd('hullclang', { vol: 0.8, rate: 0.7 }); snd('bigboom', { vol: 0.5, rate: 0.8 }) } $('lost').classList.add('on');
  setTimeout(() => { if (G.mode !== 'over') return; $('lost').classList.remove('on'); $('result').classList.add('on'); $('hud').classList.remove('on'); G.mode = 'result' }, 1400);
}
function victory() {
  if (G.mode !== 'play') return; G.score += Math.round(20000 + 20000 * G.hp / G.hpMax) + saved() * 1700; G.mode = 'over'; endSpecials(); endRun(true); callout(G.hunt ? 'Titan Run Complete' : STAGE.win); snd('shieldup', { vol: 0.8, rate: 0.8 }); { const id = G.runId; salute(() => G.runId === id) } if (GRAVE) hillLit();
  /* 0.16.5: the last look: up and back over the tank, across the ground you held. A fresh pull of the trigger goes straight to the score */
  const long = TAKE.on && !CINE.on, T0 = performance.now(); if (long) cine(4.2, SHOTS.win, null);
  const iv = setInterval(() => { if (G.mode !== 'over') { clearInterval(iv); return } const s = (performance.now() - T0) / 1000; if (s < (long ? 4.3 : 1.8) && !(long && G.pull > T0 + 1600)) return; clearInterval(iv); stopCine(); $('result').classList.add('on'); $('hud').classList.remove('on'); G.mode = 'result' }, 50);
}
/* ---------- pause: Esc, P, Start or the corner button; also when the window loses focus ---------- */
function pause() { if (G.mode !== 'play') return; G.mode = 'paused'; G.firing = false; $('pause').classList.add('on'); $('presume').focus({ preventScroll: true }); $('pbtn').classList.remove('on'); window.jssCursor && jssCursor.play(false); actx.suspend() }
function resume() { if (G.mode !== 'paused') return; G.mode = 'play'; setAim(PTR.x, PTR.y); $('pause').classList.remove('on'); $('pbtn').classList.add('on'); window.jssCursor && jssCursor.play(true); actx.resume(); last = performance.now() }
function toMenu() { actx.resume(); $('pause').classList.remove('on'); $('result').classList.remove('on'); $('hud').classList.remove('on'); $('pbtn').classList.remove('on'); G.hunt = false; resetRun(); G.mode = 'title'; $('title').classList.add('on') }
$('pbtn').addEventListener('click', e => { e.currentTarget.blur(); pause() }); $('presume').addEventListener('click', resume); $('prestart').addEventListener('click', () => { $('pause').classList.remove('on'); startGame(G.hunt) }); $('pmenu').addEventListener('click', toMenu); $('rmenu').addEventListener('click', toMenu);
{ const say = () => { $('pcam').firstChild.textContent = TAKE.on ? 'On' : 'Off' }; say(); $('pcam').addEventListener('click', () => { TAKE.on = !TAKE.on; localStorage.bzCam = TAKE.on ? 1 : 0; say() }) }
const MIX = { music: localStorage.bzMusic !== '0', sfx: localStorage.bzSfx !== '0' };
function mix() { setMix(MIX.music, MIX.sfx); $('pmusic').firstChild.textContent = MIX.music ? 'On' : 'Off'; $('psfx').firstChild.textContent = MIX.sfx ? 'On' : 'Off'; localStorage.bzMusic = MIX.music ? 1 : 0; localStorage.bzSfx = MIX.sfx ? 1 : 0 }
$('pmusic').addEventListener('click', () => { MIX.music = !MIX.music; mix() }); $('psfx').addEventListener('click', () => { MIX.sfx = !MIX.sfx; mix() }); mix();
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() }); addEventListener('blur', () => { if (AUTO === null) pause() });
/* stage cards: the loaded stage starts at once, another one loads its own page state and starts by itself */
function goStage(id, hunt = false) { if (id === STAGE.id) return startGame(hunt); sessionStorage.bzGo = hunt ? 'hunt' : '1'; const q = new URLSearchParams(location.search); q.set('stage', id); window.__loadScreen && __loadScreen(id); setTimeout(() => { location.search = q.toString() }, 200) }
const NEXT = Object.keys(STAGES)[(Object.keys(STAGES).indexOf(STAGE.id) + 1) % Object.keys(STAGES).length];
/* 0.9.0: the pictures are the way in. The loaded stage carries Play and starts at once; each card shows its own best score */
function cards() { $('stages').replaceChildren(...Object.values(STAGES).map(s => { const b = document.createElement('button'), cur = s.id === STAGE.id, best = +(localStorage['bzBest' + (s.id === 'coast' ? '' : '_' + s.id)] || 0); b.className = 'card' + (cur ? ' cur' : ''); if (cur) b.setAttribute('data-first', ''); b.dataset.stage = s.id; b.innerHTML = `<img src="assets/ui/pick_${s.id}.webp" alt="">${cur ? '<u>Play</u>' : ''}<div><b>${s.name}</b><span>${best ? 'Best ' + best.toLocaleString('en-US') : s.blurb}</span></div>`; b.addEventListener('click', () => goStage(s.id));
  /* the second way in: only the bosses */ const h = document.createElement('button'), a = hunts(s.id), c = document.createElement('div'); h.className = 'hb'; h.dataset.hunt = s.id; h.innerHTML = `<span>Titan Run</span><div class="hr"><em>${a.top[0] ? clock(a.top[0].t) : ''}</em>${pips(a.m)}</div>`; h.addEventListener('click', () => goStage(s.id, true)); c.className = 'cell'; c.append(b, h); return c })) }
cards();
/* sheets (How To Play, Settings, What's New, Credits) open over the title or the pause screen; Back, B or Esc closes them */
let opener = null; function sheet() { const s = document.querySelector('.sheet.on'); if (!s) return false; s.classList.remove('on'); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); opener = null; return true }
window.__sheet = sheet;
document.addEventListener('click', e => { const o = e.target.closest?.('[data-open]'); if (o) { sheet(); opener = o; const s = $(o.dataset.open); s.classList.add('on'); s.querySelector('[data-first]')?.focus({ preventScroll: true }); const c = s.querySelector('.scroll'); if (c) c.scrollTop = 0 } else if (e.target.closest?.('[data-back]')) sheet() });
$('rnext').firstChild.textContent = 'Next: ' + STAGES[NEXT].name; $('rnext').addEventListener('click', () => goStage(NEXT, G.hunt)); $('again').addEventListener('click', () => startGame(G.hunt));
function startShowcase() { G.mode = 'demo'; G.demo = true; $('hud').classList.add('on'); resetRun(); if (!windLoop) windLoop = loop('ambwind', 0.22); window.parent?.postMessage({ jssCap: 'Roll a giant tank through the machine army' }, '*') }

// ---------- demo pilot: aims at the nearest threat and works the lasers (title screen and showcase) ----------
const BOT = { tgt: null, t: 0, sx: 0, sy: 0 };
function bot(dt) {
  BOT.t -= dt;
  if (!BOT.tgt || !BOT.tgt.alive || BOT.tgt.dying || BOT.t <= 0) {
    let best = null, bs = 1e9; for (const e of E.list) { if (!e.alive || e.dying || e.state === 'pass') continue; const v = aimAt(e).project(cam); if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9 || v.z > 1) continue;
      /* the demo pilot lets dropships land their troopers so the showcase shows the whole army */ if (e.kind === 'dropship' && e.state !== 'out' && e.cargo > 0) continue;
      const s = e.pos.length() - (e.kind === 'gunship' ? 80 : e.kind === 'raider' ? 60 : e.kind === 'striker' ? 60 : e.kind === 'boss' ? 118 : 0); if (s < bs) { bs = s; best = e } }
    for (const p of ROAD.props) if (p.alive && p.pos.z > -130 && Math.random() < 0.8) { p.prop = 1; best = p } if (GRAVE && Math.random() < 0.45) { /* it lights dark lanterns, and sets one off when a few of them stand close */ const l = LANT.list.find(q => q.z < -28 && q.z > -115 && (q.out || q.lit && E.list.filter(e => e.kind === 'raider' && live(e) && Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < 12).length > 2)); if (l) { const was = l.out; best = { lampAt: 1, get alive() { return was ? l.out : l.lit }, get pos() { return new THREE.Vector3(l.x, groundY(l.x, l.z) + LANT.H, l.z + 0.6) } } } } if (G.fin && !G.fin.go) best = G.fin.e;
    BOT.tgt = best; BOT.t = rnd(1.2, 2.4);
  }
  if (BOT.tgt) { const v = aimAt(BOT.tgt).project(cam), h = HUMAN ? SKILL[0] : 9; if (HUMAN) { BOT.et = (BOT.et || 0) - dt; if (BOT.et <= 0) { BOT.et = SKILL[2]; const er = SKILL[1] * innerHeight / 1080; BOT.ex = rnd(-er, er); BOT.ey = rnd(-er, er) } }
    BOT.sx = damp(BOT.sx, (v.x * 0.5 + 0.5) * innerWidth + (BOT.ex || 0), h, dt); BOT.sy = damp(BOT.sy, (-v.y * 0.5 + 0.5) * innerHeight + (BOT.ey || 0), h, dt); setAim(BOT.sx, BOT.sy);
    G.firing = true; }
  else { G.firing = false; setAim(damp(AIM.x, innerWidth / 2, 2, dt), damp(AIM.y, innerHeight * 0.45, 2, dt)) }
}

// ---------- boss framing ----------
/* 0.23.0: a giant's head stood at the very top of the picture, behind the score and its own health bar. While one is up the seat tips back and the lens opens a little, so head and hands
   are in view without aiming high. It eases, and only follows when the head has really moved, so the view never nods along. Pushing at the screen's edge still looks wherever you want */
const FRAME = { goal: 0, lift: 0, fov: 50, wide: 0 }; const HOME = -3, FOV = 50;
function frameOff() { FRAME.goal = FRAME.lift = 0; FRAME.fov = FOV; LENS.t = 9; cam.fov = FOV; cam.updateProjectionMatrix() }
function frameBoss(rdt) {
  const B = BOSS.cur, on = B && B.b.giant && (G.mode === 'play' || G.mode === 'demo'); let want = 0;
  if (on) { const f = B.guns.find(g => g.at === 'face'), p = gunPos(B, f, _o2), top = Math.max(Math.min(p.y, B.b.h) + B.b.h * 0.07, ...B.guns.filter(g => (g.at === 'L' || g.at === 'R') && g.st === 'wind' && B.state === 'fight').map(g => Math.min(B.pos.y + g.s[1], B.b.h * 1.05) + B.b.h * 0.04)) - EYE, half = Math.atan(0.76 * Math.tan(D2R(28))); want = clamp(Math.atan2(top, Math.hypot(p.x, p.z)) / D2R(1) - half / D2R(1) - HOME, 0, B.fin ? 20 : 13) }
  if (!on || Math.abs(want - FRAME.goal) > 1.6) FRAME.goal = want;
  const was = FRAME.lift; FRAME.lift = damp(was, FRAME.goal, 1.7, rdt); const d = FRAME.lift - was;
  /* on the way down it never drops the view below where it rests */ if (d > 0) VIEW.pitch = Math.min(VIEW.pitch + D2R(d), D2R(Math.max(8, HOME + FRAME.lift + 2))); else if (VIEW.pitch > D2R(HOME)) VIEW.pitch = Math.max(D2R(HOME), VIEW.pitch + D2R(d));
  const wide = on ? 56 : FOV; if (LENS.t >= 1.3 && Math.abs(FRAME.fov - wide) > 0.01) { FRAME.fov = damp(FRAME.fov, wide, 1.7, rdt); cam.fov = FRAME.fov; cam.updateProjectionMatrix() }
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
  let dt = rdt * slow * (CINE.on ? 0.55 : 1); if (HS.t > 0) { HS.t -= rdt; dt *= 0.05 }
  step(dt, rdt); render(rdt);
}
function step(dt, rdt) {
  FR.k = dt * 60;
  CLOCK.t += dt; G.t += dt; if (G.mode === 'play') G.runT += rdt;
  pads(rdt); if (G.mode === 'paused') return;
  const live = G.mode === 'play' || G.mode === 'demo' || G.mode === 'title';
  if (G.mode === 'title' || G.mode === 'demo' || (G.mode === 'play' && AUTO !== null)) bot(dt);
  if (CINE.on && CINE.skip) { if (!G.firing) CINE.rel = true; else if (CINE.rel) stopCine() }
  if (CINE.on) { const q = CINE.q; stepCine(rdt); if (q) while (q.length && (q[0][0] <= CINE.t || !CINE.on)) q.shift()[1](); if (!CINE.on) CINE.q = null } G.shield = Math.max(0, G.shield - rdt);
  if (live) { director(dt); stepRoll(dt) } stepRoad(dt); stepOffer(); stepMissiles(dt); TANK.hurt = 1 - G.hp / G.hpMax; engineMute(!live); stepTank(dt, T);
  /* 0.16.5: nothing new is wound up during a camera moment or for a second after it. What is already coming still comes */
  if (CINE.on) G.calm = CLOCK.real + 1; E.hold = G.mode === 'play' && CLOCK.real < (G.calm || 0);
  stepEnemies(dt, G.t);
  // view: slides toward the screen edge the crosshair is pushing on (light-gun style), leans a little toward the aim
  const edge = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.72) / 0.28;
  /* 0.16.5: not during a camera moment, or it ended somewhere the player never chose */
  if (!CINE.on) { VIEW.yaw = clamp(VIEW.yaw - edge(AIM.nx) * D2R(62) * rdt, D2R(-45), D2R(45));
    frameBoss(rdt); VIEW.pitch = clamp(VIEW.pitch + edge(AIM.ny) * D2R(30) * rdt, D2R(-16), D2R(Math.max(8, HOME + FRAME.lift + 2))) }
  VIEW.sway = damp(VIEW.sway, -AIM.nx * D2R(2.2), 4, rdt); VIEW.swayY = damp(VIEW.swayY, AIM.ny * D2R(1.4), 4, rdt); VIEW.kick = damp(VIEW.kick, 0, 9, rdt);
  SH.k = Math.max(0, SH.k - rdt * 1.6); /* 0.20.1: about a third of what it was, with a ceiling, so a crowded fight can't keep the view shaking (Jacob, 29 Dec, on the phone). The controller's rumble still reads SH.k */ const sk = Math.min(0.3, SH.k * SH.k * 0.35), tt = CLOCK.real * 40;
  yawRig.rotation.y = VIEW.yaw + VIEW.sway + Math.sin(tt * 1.1) * sk * 0.012;
  cam.rotation.set(VIEW.pitch + VIEW.swayY + VIEW.kick + Math.sin(tt * 1.37) * sk * 0.01, 0, Math.sin(tt * 0.9) * sk * 0.008 + ROLL.tilt);
  cam.position.set(Math.sin(tt * 1.7) * sk * 0.06, Math.sin(tt * 2.1) * sk * 0.05, 0);
  yawRig.updateMatrixWorld(true); setListener(-(VIEW.yaw));
  stepLens(rdt);
  // fire
  if (turret) { fireStep(dt, aimRay()); stepMain(dt, yawRig.rotation.y, yawRig.rotation.y + T.yaw, T.pitch, T.far) }
  stepSpecials(dt);
  // combo
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.mult = 1 } }
  G.kills = G.kills.filter(k => G.t - k < 0.45); if (G.kills.length >= 3 && !G.multiT) { G.multiT = 0.6; callout(G.kills.length >= 5 ? 'Massacre' : G.kills.length >= 4 ? 'Quad Kill' : 'Chain Reaction'); musicDuck(0.6); setTimeout(() => musicDuck(1), 500) }
  if (G.multiT) { G.multiT -= dt; if (G.multiT <= 0) G.multiT = 0 }
  if (G.mode === 'play') { G.lastHit += dt; G.shT += dt;
    if (G.shT > REGEN[0] && G.sh < G.shMax && !(G.hunt && G.phase === 'boss')) { if (G.sh <= 0) { callout('Shields Up'); snd('shieldup', { vol: 0.6 }) || snd('charge', { vol: 0.35, rate: 1.3 }) } G.sh = Math.min(G.shMax, G.sh + G.shMax * REGEN[1] * dt) }
    if (G.hunt && G.hp < G.hpMax - 0.01) H.hurt = true; if (G.lastHit > 6 && !G.hunt) G.hp = Math.min(G.hpMax, G.hp + dt * 1.5) }
  E.shieldUp = G.mode !== 'play' || G.sh > 0;
  E.cap = G.mode === 'play' ? 2 + G.sector : 3; E.capG = G.mode === 'play' ? 2 + Math.min(1, G.sector) : 2;
  stepShield(dt); locks();
  /* gunship engine drone: one shared loop, as loud as the nearest gunship */
  if (windLoop) { if (!G.rotor) G.rotor = loop('rotor', 0); let v = 0; for (const e of E.list) if (e.kind === 'gunship' && e.alive && !e.dying) v = Math.max(v, Math.min(0.6, 40 / e.pos.length())); G.rotor && G.rotor.set(v, 0.3) }
  E.fireOK = G.mode !== 'play' || G.t > 5; /* a few seconds of grace at the start */
  if (DRY) beacons(CLOCK.real, FX.glow); stepSet(dt); stepDishes(dt, BOSS.cur); stepFX(dt); W.stepWater(dt);
  // crosshair
  moveXh();
  if (xhT > 0) { xhT -= rdt; if (xhT <= 0) xh.classList.remove('hit') }
  hud(rdt);
}
function render(rdt) {
  shT += rdt; if (shT > 0.031) { shT = shT > 0.1 ? 0 : shT - 1 / 30; R.shadowMap.needsUpdate = true } /* shadows: 30 times a second at any frame rate */ R.info.reset();
  if (window.__dbgCam) { const v = window.__dbgCam; yawRig.rotation.set(0, 0, 0); yawRig.updateMatrixWorld(true); cam.position.set(v[0], v[1] - EYE, v[2]); cam.lookAt(v[3], v[4], v[5]) }
  if (CINE.on) { const f = cam.fov; applyCine(cam); if (CINE.low && turret) { turret.root.position.y = TUR.y - 5 * CINE.low; turret.root.updateMatrixWorld(true) } comp.render(rdt); cam.fov = f; cam.updateProjectionMatrix(); W.sky.rotation.y = 0; return }
  comp.render(rdt);
}

// ---------- test hook ----------
window.__bz = { FRAME, SAY, callout, LANT, DISH, BOSSES, H, OFFER, hunts, LENS, lens, VIEW_FREE: () => !CINE.on, LOADED, take, TAKE, landmark, GUN, land, flakBurst, SHOTS, bloomK: k => { bloomK = k; comp.setSize(innerWidth, innerHeight); return !!BLOOM }, LOOK, FX, mirror, fxCover, fxt: { explosion, bigBlast, oil, flak, impact }, TANK, finishBoss, cineRacks: () => cine(1.9, SHOTS.racks, null), ROLL, rollBy, UP, CINE, DV, ROAD, roadblock, supplyDrop, boarders, barrage, finisher, deploy, THREE, cutMs, gameOver, G, E, AIM, VIEW, T, spawn, setAim, startGame, cam, S, R, turret: () => turret, step: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { CLOCK.real += dt; step(dt, dt); cam.updateMatrixWorld(true) } }, render: () => { shT = 1; render(0.016) }, explosion, BOSS, pause, resume, victory, spawnBoss, hitBoss, SP, LITE, GPU, fire: launchSpecial, bigBlast, damage, comp,
  bb: o => { const b = new THREE.Box3().setFromObject(o), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; return [new THREE.Vector3(cx, b.max.y, cz), new THREE.Vector3(cx, b.min.y, cz)] } };
if (Q.get('cam')) { /* debug camera: ?cam=x,y,z,lx,ly,lz */ const v = Q.get('cam').split(',').map(Number); window.__dbgCam = v }

boot().catch(e => window.__bootFail ? __bootFail(e) : console.error(e));
