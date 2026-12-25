// Bunker Zero core: renderer, scene, camera, clock and the small shared helpers the effects module expects.
import * as THREE from 'three';
export { THREE };

import { HANDHELD } from './lowmem.js';
export const TOUCH = HANDHELD;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, powerPreference: 'high-performance' });
/* GPU tier: integrated or software GPUs get Lite (pixel ratio 1, smaller shadows and particle pools, no MSAA). ?tier=full|lite forces it. */
export const GPU = (() => { try { const gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) } catch (e) { return '' } })();
const WEAK = /Intel|Iris|UHD|HD Graphics|SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR/i;
const QT = (location.search.match(/tier=(full|lite)/) || [])[1];
export const LITE = QT ? QT === 'lite' : (TOUCH || WEAK.test(GPU));
R.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio, 1.5));
R.info.autoReset = false;
R.setSize(innerWidth, innerHeight);
R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.0;
if (location.search.includes('tm=0')) R.toneMapping = THREE.NoToneMapping; if (location.search.includes('tm=aces')) R.toneMapping = THREE.ACESFilmicToneMapping;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;

/* a pinpoint glint can be hundreds of times brighter than white and bloom turns it into a square: cap it */
THREE.ShaderChunk.opaque_fragment = 'outgoingLight = min(outgoingLight, vec3(2.4));\n' + THREE.ShaderChunk.opaque_fragment;
export const S = new THREE.Scene();
/* 0.10.0 the tank rolls: it never leaves the origin, the ground and everything standing on it slide past instead, so aiming, enemies and shields
   keep their numbers. RG holds the scenery. rollBy() moves it and tells every list of ground positions; hooks get (dz, jump) */
export const RG = new THREE.Group(); RG.userData.still = 1; S.add(RG);
export const ROLL = { s: 0, v: 0, want: 0, tilt: 0, tiltTo: 0, hooks: [] };
export function rollBy(dz, jump = false) { if (!dz) return; ROLL.s += dz; RG.position.z = ROLL.s; for (const h of ROLL.hooks) h(dz, jump) }
export const EYE = 15.5; // eye height above the ground: the top of the giant tank's turret
export const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.15, 6000);

// game clock: real dt scaled by slow motion, paused by hit-stop
export const CLOCK = { t: 0, real: 0, scale: 1, slowT: 0, slowK: 1 };
export const HS = { t: 0 };
/* 0.5.1: the game runs at the screen's own rate. FR.k is this frame's length in 60ths of a second. Anything done "once per frame" goes through
   every(p), a chance per 60th, so 60, 144 and 240 fps look and shake the same */
export const FR = { k: 1 };
export const every = p => Math.random() < p * FR.k;
/* 0.4.0: freeze frames and slow motion are rare on purpose. Stacked on every kill they read as stutter and low frame rate (76% of a run was in slow motion). */
let hsAt = -9, smAt = -99;
export function hitStop(t) { if (CLOCK.real - hsAt < 1.6) return; hsAt = CLOCK.real; HS.t = Math.min(0.05, t) }
export function slowMo(k, t, force) { if (!force && CLOCK.real - smAt < 14) return; smAt = CLOCK.real; CLOCK.slowK = Math.min(CLOCK.slowK, k); CLOCK.slowT = Math.max(CLOCK.slowT, t) }

// camera shake (trauma model: offset = trauma^2)
export const SH = { k: 0 };
export function shake(k) { SH.k = Math.min(1.1, SH.k + k) }

const TL = new THREE.TextureLoader();
export const MAN = new THREE.LoadingManager();
/* three.js keeps its own file counters private, so count files still loading here (the boot wait used to run its full 8 s every time) */
MAN.pending = 0; { const a = MAN.itemStart, b = MAN.itemEnd; MAN.itemStart = u => { MAN.pending++; a(u) }; MAN.itemEnd = u => { MAN.pending--; LOADED.n++; showLoad(); b(u) } }
/* the loading bar shows real work: files that have arrived out of the number this stage needs, then graphics programs the card has finished, then the first draws. It never runs backwards */
export const LOADED = { n: 0, of: 1, k: 0, base: 0.04, span: 0.66 };
export function showLoad(k, what) { if (k === undefined) k = LOADED.base + LOADED.span * Math.min(1, LOADED.n / LOADED.of); LOADED.k = Math.max(LOADED.k, k); if (window.__load) __load(LOADED.k, what) }
export const TLM = new THREE.TextureLoader(MAN);
export function fxTex(p) { const t = TLM.load(p); t.colorSpace = THREE.SRGBColorSpace; return t }
export function tex(p, { srgb = true, rep = 1, aniso = 8 } = {}) {
  const t = TLM.load(p); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep); t.anisotropy = aniso; return t;
}
// soft round falloff used as a glow mask for additive sprites
/* steady lamps: a small hot middle and a long soft fall-off, no visible edge (?light=0 keeps the old disc) */
export const HALO = /[?&]light=0/.test(location.search) ? 1 : 2.2;
export const haloTex = () => {
  if (HALO === 1) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 32; i++) { const r = i / 32, w = 1 - r * r; g.addColorStop(r, `rgba(255,255,255,${(w * w / (1 + 40 * r * r)).toFixed(4)})`) }
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
};
export const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
