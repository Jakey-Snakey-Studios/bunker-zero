// Every stage's world: sky band, light, sea or plain, the rise in each area, scanned cliffs, props and the player's gun.
import { THREE, R, S, RG, ROLL, cam, EYE, tex, MAN, clamp, LITE } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// turret placement: low and right of the eye, like a gun held at the hip of the slit
export const TUR = { w: 2.6, x: 0.0, y: -2.55, z: -1.7, py: EYE - 1.75 };
import { DRY, UFO, ICE, CITY, GRAVE, NIGHT, STAGE } from './stage.js';
import { streetMat, buildRain } from './city.js';
import { snowCap, snowOn, buildAurora, buildSnow } from './arctic.js';
export const GL = new GLTFLoader(MAN).setMeshoptDecoder(MeshoptDecoder);
export const W = { rollS: { value: 0 } }; ROLL.hooks.push(() => { W.rollS.value = ROLL.s });
const D2R = THREE.MathUtils.degToRad;
/* graveyard ground: the scanned forest floor, broken up by itself at two larger sizes so the tiling never shows, with a worn stony track down the middle */
function turf(rx, ry = rx) {
  const t = (k, srgb) => { const q = tex('assets/tex/forest_' + k + '.webp', { srgb, rep: 1, aniso: 16 }); q.repeat.set(rx, ry); return q }, path = tex('assets/tex/path_c.webp', { rep: 1, aniso: 16 }), m = new THREE.MeshStandardMaterial({ map: t('c', true), normalMap: t('n', false), roughnessMap: t('r', false), color: 0xffffff, normalScale: new THREE.Vector2(1.6, 1.6), envMapIntensity: 0.35 });
  m.onBeforeCompile = sh => { sh.uniforms.uP = { value: path }; sh.uniforms.uS = W.rollS; sh.vertexShader = 'varying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGp = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = 'uniform sampler2D uP; uniform float uS; varying vec3 vGp;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec2 q = vec2(vGp.x, vGp.z - uS); float f1 = dot(texture2D(map, q * .021).rgb, vec3(.33)), f2 = dot(texture2D(map, q * .0047 + .3).rgb, vec3(.33)); vec3 c = diffuseColor.rgb * clamp(.35 + (f1 * .5 + f2 * .5) * 5., .5, 1.5);
    float e = abs(q.x + 3. * sin(q.y * .031) + (f1 - .14) * 26.), k = 1. - smoothstep(8., 13., e); c = mix(c, texture2D(uP, q * .085).rgb * .8, k * .85); c = mix(vec3(dot(c, vec3(.33))), c, .6); diffuseColor.rgb = c * vec3(.4, .44, .46); }`).replace(SPEC, SNOWSPEC) }; m.customProgramCacheKey = () => 'turf'; return m;
}
/* snow never glares: the low sun's direct highlight is kept faint */
const SPEC = 'vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', SNOWSPEC = 'vec3 totalSpecular = min(reflectedLight.directSpecular * .1, vec3(.3)) + reflectedLight.indirectSpecular;';

// ---------- ground height: each area is a low rise that the tank crests, falling away to the plain or the sea on every side ----------
export const BEACH_TOP = -15, SHORE = -78; // z of the top of the rise and of the waterline, when the area is lined up with the tank
export function groundY(x, z) {
  if (CITY) return 0;
  const c = z - ROLL.s, h = c < BEACH_TOP ? 1 - clamp((BEACH_TOP - c) / (BEACH_TOP - SHORE + 12), 0, 1) : 1 - clamp((c - 25) / 75, 0, 1);
  if (h <= 0) return DRY ? 0 : -1.4; let w = clamp((Math.abs(x) - 110) / 90, 0, 1); w = 1 - w * w * (3 - 2 * w);
  const dune = 0.35 * Math.sin(x * 0.07 + 1.3) * Math.sin(c * 0.09) + 0.2 * Math.sin(x * 0.19 - c * 0.05);
  return DRY ? (3.2 + dune) * h * w : -1.4 + (4.6 + dune) * h * w;
}

// ---------- sky and light ----------
// the sun sits low, a few degrees right of straight ahead (its spot in the photo)
export const SUN_DIR = new THREE.Vector3(Math.sin(D2R(6)), Math.sin(D2R(2.5)), -Math.cos(D2R(6))).normalize();
export function buildWorld() {
  S.background = new THREE.Color(GRAVE ? 0x0e141b : CITY ? 0x140f12 : ICE ? 0x18213f : UFO ? 0x0c1a26 : 0x6f6a8e);
  S.fog = new THREE.FogExp2(GRAVE ? 0x35424c : CITY ? 0x3a231b : ICE ? 0x9b84b0 : UFO ? 0x2b7f88 : 0x9b7f8c, GRAVE ? 0.0042 : CITY ? 0.0023 : UFO ? 0.0019 : 0.0016);
  // the backdrop: 196 degrees wide, -1.5 to +60 degrees, cut sharp from the 8K tonemapped sky
  {
    const t = tex('assets/hdri/' + (NIGHT ? 'sky_night' : LITE ? 'sky_band' : 'sky_band_hq') + '.webp', { rep: 1, aniso: 8 }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.x = -1; t.offset.x = 1; // inside of the sphere: flip so the photo reads the right way round
    const w = 195.7, phi0 = 270 - w / 2;
    const g = new THREE.SphereGeometry(4200, 128, 48, D2R(phi0), D2R(w), D2R(30), D2R(61.5));
    const sky = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
    /* the photo's brightest streaks clip to a lemon yellow that reads green; pull them to gold */
    if (UFO) sky.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { float h = 1. - smoothstep(.12, .5, vMapUv.y); float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)); vec3 up = diffuseColor.rgb * .5 + pow(l * 9., 1.9) * vec3(.6, .8, 1.) * .55; diffuseColor.rgb = mix(up, diffuseColor.rgb * .85, h); }') };
    /* the same night sky graded for the pole: indigo overhead, a band of rose twilight on the horizon */
    if (ICE) sky.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = l * mix(vec3(.62, .82, 1.75), vec3(1.35, .95, 1.4), smoothstep(.06, .34, l)) * 1.25; }') };
    /* and for the city: low cloud, black overhead, lit from below by the fires */
    if (CITY) sky.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)), g = exp(-max(0., vMapUv.y - .02) * 7.5); diffuseColor.rgb = l * mix(vec3(.5, .6, .85), vec3(1.7, .8, .42), g) + vec3(.5, .15, .045) * g * .55 + vec3(.012, .013, .02); }') };
    /* and for the graveyard: slate overhead, the horizon glow turned into a pale moonrise behind the hill */
    if (GRAVE) sky.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = l * mix(vec3(.72, .9, 1.12), vec3(1.5, 1.42, 1.18), smoothstep(.08, .5, l)) * 1.05; }') };
    if (!NIGHT) sky.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { float yl = clamp((min(diffuseColor.r, diffuseColor.g) - diffuseColor.b) * 1.5, 0., 1.); diffuseColor.g = mix(diffuseColor.g, min(diffuseColor.g, diffuseColor.r * .40), yl); }') };
    sky.position.y = EYE; sky.renderOrder = -1; S.add(sky); W.sky = sky;
  }
  const pm = new THREE.PMREMGenerator(R);
  new RGBELoader(MAN).load(NIGHT ? 'assets/hdri/night_1k.hdr' : 'assets/hdri/sky_fire_1k.hdr', t => {
    t.mapping = THREE.EquirectangularReflectionMapping; S.environment = pm.fromEquirectangular(t).texture; t.dispose();
    S.environmentIntensity = GRAVE ? 0.6 : CITY ? 0.8 : ICE ? 1 : UFO ? 0.9 : 0.55; S.environmentRotation.y = D2R(NIGHT ? -130 : -143);
  });
  const sun = new THREE.DirectionalLight(GRAVE ? 0xc9d8f2 : CITY ? 0xff9a55 : ICE ? 0xffc4d8 : UFO ? 0x74e8f0 : 0xff9d5c, GRAVE ? 2.3 : CITY ? 1.9 : ICE ? 1.7 : UFO ? 2.1 : 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(400).add(new THREE.Vector3(GRAVE ? -170 : CITY ? -150 : ICE ? -190 : 0, GRAVE ? 150 : CITY ? 170 : UFO ? 150 : ICE ? 120 : 60, 0)); sun.target.position.set(0, 0, -60);
  sun.castShadow = true; sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
  const sc = sun.shadow.camera; sc.left = -140; sc.right = 140; sc.top = 120; sc.bottom = -120; sc.near = 50; sc.far = 900; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  S.add(sun, sun.target); W.sun = sun;
  // cool sky fill from behind the bunker so the machines' faces still read against the sunset
  const fill = new THREE.DirectionalLight(GRAVE ? 0x9fb2cc : CITY ? 0x9db4e6 : ICE ? 0x9fc0ff : UFO ? 0x8f9ce8 : 0xa9b4d8, GRAVE ? 1.5 : CITY ? 1.7 : ICE ? 1.3 : UFO ? 1.25 : 1.5); fill.position.set(-40, 60, 120); S.add(fill); W.fill = fill; if (!/[?&]look=0/.test(location.search)) fill.intensity *= 0.6; /* studio look: a weaker fill lets the sun shape things */
  if (ICE) { buildAurora(); buildSnow() } if (CITY) buildRain();
  S.add(GRAVE ? new THREE.HemisphereLight(0x6d7f94, 0x2a261f, 0.75) : CITY ? new THREE.HemisphereLight(0x5d6f9a, 0x5a3420, 0.8) : ICE ? new THREE.HemisphereLight(0x5f86c0, 0x4a5a80, 0.75) : UFO ? new THREE.HemisphereLight(0x4a7fa8, 0x2a1c1c, 0.9) : new THREE.HemisphereLight(0xb29ac8, 0x3a2a24, 0.55));

  // ---------- sea ----------
  const wn = new THREE.TextureLoader(MAN).load('assets/tex/waternormals.jpg', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping });
  /* cheap sea: one lit standard material reflecting the sky environment, with scrolling normals (the old planar reflector cost ~1.7 ms a frame) */
  wn.repeat.set(380, 380);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: 0x24100f, roughness: 0.09, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.32, 0.32), envMapIntensity: 1.7 }));
  /* keep the sun's direct highlight to a glitter path, not a blown-out blob under bloom */
  water.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', 'vec3 totalSpecular = min(reflectedLight.directSpecular * 0.22, vec3(1.6)) + reflectedLight.indirectSpecular;') };
  /* 0.5.0: far off, the ripples are smaller than a pixel and sparkled as grain. Fade the ripples and widen the highlight with distance */
  { const f0 = water.material.onBeforeCompile; water.material.onBeforeCompile = sh => { f0(sh); sh.fragmentShader = sh.fragmentShader.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * mix(1., .3, smoothstep(60., 420., length(vViewPosition)));').replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * mix(1., .3, smoothstep(60., 420., length(vViewPosition)));')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .3, smoothstep(50., 500., length(vViewPosition)));') } }
  if (CITY) water.material = streetMat();
  else if (GRAVE) water.material = turf(900);
  else if (ICE) { /* an inland snowfield: the same drifted snow as the slope, so the ground runs on unbroken under every building */
    const t = (k, srgb) => { const q = tex('assets/tex/sand_' + k + '.webp', { srgb, rep: 1, aniso: 16 }); q.repeat.set(729, 729); return q }, far = tex('assets/tex/aerial_ground_rock_c.webp', { rep: 1, aniso: 16 });
    water.material = new THREE.MeshStandardMaterial({ map: t('c', true), normalMap: t('n', false), roughnessMap: t('r', false), roughness: 0.95, color: 0xffffff, normalScale: new THREE.Vector2(1.5, 1.5) });
    water.material.onBeforeCompile = sh => { sh.uniforms.uF = { value: far }; sh.fragmentShader = 'uniform sampler2D uF;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float l = dot(diffuseColor.rgb, vec3(.33)) * .83, f1 = dot(texture2D(uF, vMapUv * .045).rgb, vec3(.33)), f2 = dot(texture2D(uF, vMapUv * .0091 + .3).rgb, vec3(.33)); float v = clamp((f1 * .4 + f2 * .6 - .158) * 5., -.3, .3) * smoothstep(60., 160., length(vViewPosition));
    diffuseColor.rgb = vec3(.62, .7, .82) * clamp(.5 + l * 1.3, .5, 1.15) * (1. + v) * mix(vec3(1.), vec3(.86, .95, 1.1), clamp(-v * 3., 0., 1.)); }`).replace(SPEC, SNOWSPEC) } }
  else if (DRY) { /* a cracked desert lake bed instead of the sea; two scales mixed so the tiling never shows */
    const t = k => { const q = tex('assets/tex/cracked_red_ground_' + k + '.webp', { srgb: k === 'c', rep: 1, aniso: 16 }); q.repeat.set(560, 560); return q }; water.material = new THREE.MeshStandardMaterial({ map: t('c'), normalMap: t('n'), roughnessMap: t('r'), roughness: 0.95, color: 0xf0cdb0, normalScale: new THREE.Vector2(1.5, 1.5), envMapIntensity: 0.3 });
    const far = tex('assets/tex/aerial_ground_rock_c.webp', { rep: 1, aniso: 16 }); water.material.onBeforeCompile = sh => { sh.uniforms.uF = { value: far }; sh.fragmentShader = 'uniform sampler2D uF;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { vec3 f1 = texture2D(uF, vMapUv * .071).rgb, f2 = texture2D(uF, vMapUv * .0113 + .3).rgb; float m = dot(f1, vec3(.33)) * .6 + dot(f2, vec3(.33)) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, f1 * vec3(1.05, .82, .7), .5) * clamp(m * 3.4, .45, 1.6); }').replace('#include <fog_fragment>', '{ float d = length(vViewPosition); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.115, .078, .068), 1. - exp(-pow(d * .0021, 2.))); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.09, .15, .16), smoothstep(900., 4200., d) * .6); }').replace(SPEC, 'vec3 totalSpecular = min(reflectedLight.directSpecular * .06, vec3(.2)) + reflectedLight.indirectSpecular * .25; totalDiffuse *= mix(vec3(1.), vec3(1.1, .92, .82), smoothstep(30., 90., length(vViewPosition)));').replace('#include <opaque_fragment>', 'outgoingLight = totalDiffuse + totalSpecular;\n#include <opaque_fragment>') /* land, not a lake: the far ground fades to dust, not to the teal of the sky */ } }
  water.rotation.x = -Math.PI / 2; water.position.y = 0; water.receiveShadow = CITY; RG.add(water); W.water = water;
  W.stepWater = dt => { if (W.stepSnow) W.stepSnow(dt); wn.offset.x += dt * 0.004; wn.offset.y += dt * 0.0025; if (W.uT) W.uT.value += dt };

  // ---------- beach: a displaced sand strip from the cliff foot into the surf ----------
  if (!CITY) {
    const g = new THREE.PlaneGeometry(420, 210, 210, 105).rotateX(-Math.PI / 2); g.translate(0, 0, 5);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let y = groundY(x, z);
      // ripples and a ragged waterline near the surf
      const t = clamp(1 - (y + (DRY ? 0 : 1.4)) / (DRY ? 3.2 : 4.6), 0, 1); y += 0.25 * t * Math.sin(x * 0.31 + z * 0.2) * Math.sin(x * 0.11); if (t > 0.985) y -= 0.35; /* the rim tucks under the plain */
      p.setY(i, y);
      // dry pale sand up top, dark wet sand toward the water
      const w = DRY ? 0 : THREE.MathUtils.smoothstep(t, 0.55, 0.9), n = 0.92 + 0.08 * Math.sin(x * 0.05 + z * 0.13);
      col[i * 3] = (1.0 - 0.5 * w) * n; col[i * 3 + 1] = (0.9 - 0.47 * w) * n; col[i * 3 + 2] = (0.8 - 0.4 * w) * n;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: tex('assets/tex/' + (DRY && !ICE ? 'aerial_ground_rock' : 'sand') + '_c.webp', { rep: 40 }), normalMap: tex('assets/tex/' + (DRY && !ICE ? 'aerial_ground_rock' : 'sand') + '_n.webp', { srgb: false, rep: 40 }),
      roughnessMap: tex('assets/tex/' + (DRY && !ICE ? 'aerial_ground_rock' : 'sand') + '_r.webp', { srgb: false, rep: 40 }), color: DRY && !ICE ? 0xc9a896 : 0xffffff, vertexColors: true, normalScale: new THREE.Vector2(2.2, 2.2), roughness: 0.95 });
    // the uv repeat is set per texture; plane uv runs 0..1 over 420 m
    for (const k of ['map', 'normalMap', 'roughnessMap']) m[k].repeat.set(ICE ? 34 : DRY ? 28 : 70, ICE ? 17 : DRY ? 14 : 35);
    /* the scanned wind-rippled sand, bleached: it reads as drifted snow */
    if (ICE) { m.normalScale.set(1.5, 1.5); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  { float l = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = vec3(.62, .7, .82) * clamp(.5 + l * 1.3, .5, 1.15); }').replace(SPEC, SNOWSPEC) } }
    else if (DRY) m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace(SPEC, 'vec3 totalSpecular = min(reflectedLight.directSpecular * .06, vec3(.2)) + reflectedLight.indirectSpecular * .25; totalDiffuse *= mix(vec3(1.), vec3(1.04, .85, .73), smoothstep(30., 90., length(vViewPosition)));') }; /* the slope warms toward the plain's red so the two meet unseen */
    /* surf: a foam line that breathes up and down the sand at the waterline */
    if (!DRY) m.onBeforeCompile = sh => { sh.uniforms.uT = W.uT = { value: 0 };
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = 'varying vec3 vWp; uniform float uT;\nfloat hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}\nfloat ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float tide = .16 + .13 * sin(uT * .55 + vWp.x * .035) + .1 * (ns(vWp.xz * .22) - .5); float d = vWp.y - tide; float lace = ns(vWp.xz * 1.7 + vec2(0., uT * .15)) * .6 + ns(vWp.xz * 4.3) * .4;
    float edge = smoothstep(.09, .0, abs(d)) ; float wash = smoothstep(.02, -.32, d) * smoothstep(.52, .7, lace); float f = clamp(edge * (.55 + lace) + wash * .7, 0., 1.);
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(.62, 1., smoothstep(0., .5, d)), vec3(.96, .9, .88), f * .85); }`) };
    const beach = new THREE.Mesh(g, GRAVE ? turf(42, 21) : m); beach.receiveShadow = true; RG.add(beach); W.beach = beach;
  }
}

// ---------- scanned cliffs and rocks (Poly Haven, CC0) ----------
export function fitModel(scene, { w, top, bottom = -3 }) {
  const box = new THREE.Box3().setFromObject(scene), sz = box.getSize(new THREE.Vector3());
  const s = (top - bottom) / sz.y; scene.scale.setScalar(s);
  const c = box.getCenter(new THREE.Vector3()); scene.position.set(-c.x * s, bottom - box.min.y * s, -c.z * s);
  const g = new THREE.Group(); g.add(scene); return g;
}
export function shadowy(o, cast = true) { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; if (m.material) m.material.envMapIntensity = 0.6 } }) }
const FAR = new Map();
function farLand(g) { g.traverse(o => { if (!o.isMesh) return; let m = FAR.get(o.material); if (!m) { m = new THREE.MeshStandardMaterial({ map: o.material.map, normalMap: o.material.normalMap, roughness: 1, color: GRAVE ? 0x39434f : ICE ? 0x6d80a8 : 0xd08a68, envMapIntensity: 0.5 }); if (ICE) snowCap(m, 0.72); const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.vertexShader = 'varying float vFy;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n  vFy = (modelMatrix * vec4(transformed, 1.)).y;'); sh.fragmentShader = 'varying float vFy;\n' + sh.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix', 'fogFactor *= mix(.97, ' + (ICE ? '.5' : '.66') + ', smoothstep(0., ' + (ICE ? '120.' : '70.') + ', vFy)); gl_FragColor.rgb = mix')) };
  m.customProgramCacheKey = () => 'far' + ICE; FAR.set(o.material, m) } o.material = m }) }
export async function buildCliffs() {
  if (CITY) return;
  const L = async f => (await GL.loadAsync('assets/models/' + f + '.glb')).scene;
  const [c2, c1, c4, r1, lr] = await Promise.all(['coastal_cliff_02', 'coastal_cliff_01', 'coastal_cliff_04', 'coast_rocks_01', 'coast_land_rocks_03'].map(L));
  /* the bluffs either side of the rise. Stretched to this size the rock is thin: add close-up grain and calm the moss green */
  { const seen = new Set(), grain = tex('assets/tex/aerial_ground_rock_c.webp', { rep: 1, aniso: 16 }); c2.traverse(o => { if (!o.isMesh || seen.has(o.material)) return; seen.add(o.material);
    o.material.onBeforeCompile = sh => { sh.uniforms.uG = { value: grain }; sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = 'varying vec3 vWp; uniform sampler2D uG;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { float a = dot(texture2D(uG, vWp.xz * .11).rgb, vec3(.33)), b = dot(texture2D(uG, vWp.xy * .13 + vWp.z * .07).rgb, vec3(.33)), c = dot(texture2D(uG, vWp.xz * .37).rgb, vec3(.33)); float g2 = (a * .4 + b * .3 + c * .3);
    float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l * 1.12, l * .98, l * .86), .55) * mix(1., clamp(pow(g2 * 6.2, 1.7), .3, 1.9), .85); }`) } }) }
  const home2 = fitModel(c2, { top: EYE - 2.5, bottom: -4 }); home2.position.set(-88, 0, -12); home2.rotation.y = (W.homeYaw ?? 0) + 0.12; shadowy(home2); RG.add(home2);
  const home3 = fitModel(c2.clone(), { top: EYE - 3, bottom: -4 }); home3.position.set(86, 0, -10); home3.rotation.y = (W.homeYaw ?? 0) - 0.1; shadowy(home3); RG.add(home3);
  // headlands running out to sea on both flanks
  const left = fitModel(c1, { top: 30, bottom: -6 }); left.scale.multiplyScalar(1); left.position.set(-175, 0, -150); left.rotation.y = D2R(70); shadowy(left, false); RG.add(left);
  const right = fitModel(c4, { top: 34, bottom: -6 }); right.position.set(185, 0, -170); right.rotation.y = D2R(-64); shadowy(right, false); RG.add(right);
  if (ICE) { const seen = new Set(); for (const o of [home2, home3, left, right]) o.traverse(m => { if (m.isMesh && !seen.has(m.material)) { seen.add(m.material); m.material.color.setRGB(0.62, 0.74, 0.95); snowCap(m.material, 0.62) } }); snowOn(lr, 0.7) }
  else if (DRY) { const seen = new Set(); for (const o of [home2, home3, left, right]) o.traverse(m => { if (m.isMesh && !seen.has(m.material)) { seen.add(m.material); m.material.color.setRGB(...(GRAVE ? [0.36, 0.42, 0.48] : [1.25, 0.78, 0.6])) } }) }
  /* inland stages close the horizon with land: snowy mountains at the pole, mesas in the desert */
  if (DRY) for (const [src, x, z, h, r] of ICE ? [[c1, -560, -900, 150, 1.1], [c4, -190, -1150, 170, -0.6], [c1, 150, -1250, 190, 0.2], [c1, 520, -1050, 170, 0.35], [c4, 830, -760, 140, -1.5], [c4, -900, -620, 130, 0.7]] : [[c1, -560, -820, 95, 0.9], [c4, -230, -1150, 84, 0.4], [c4, 330, -1050, 105, -0.9], [c1, 660, -780, 92, -0.8]]) {
    const q = src.clone(); q.scale.setScalar(1); q.position.set(0, 0, 0); /* undo the first fit or the size is wrong */ const o = fitModel(q, { top: h, bottom: -h * 0.4 }), g = new THREE.Group(); g.add(o); g.position.set(x, 0, z); g.rotation.y = r; shadowy(g, false); farLand(g); S.add(g) }
  // surf rocks and boulders along the beach
  const rk = fitModel(r1, { top: 2.2, bottom: -2.5 }); rk.position.set(70, 0, -92); rk.rotation.y = 0.6; shadowy(rk, false); if (!DRY) RG.add(rk);
  const rk2 = fitModel(r1.clone(), { top: 1.6, bottom: -2.5 }); rk2.position.set(-95, 0, -88); rk2.rotation.y = 2.4; shadowy(rk2, false); if (!DRY) RG.add(rk2);
  /* sea stacks out past the island and behind it, for the runs between areas */
  if (!DRY) for (const [x, z, h, r] of [[-62, -150, 9, 0.4], [48, -190, 12, 2.1], [-34, -245, 7, 3.3], [104, -262, 14, 1.2], [-120, -225, 15, 5], [-52, 138, 9, 1.4], [60, 122, 11, 0.2], [34, 176, 6, 2.6], [-110, 168, 14, 4.1], [128, 190, 13, 3]]) { const q = fitModel(r1.clone(), { top: h, bottom: -3 }); q.position.set(x, 0, z); q.rotation.y = r; shadowy(q, false); RG.add(q) }
  for (const [x, z, s, r] of [[-30, -19, 2.6, 0.3], [42, -20, 3.2, 1.9], [-70, -22, 2.2, 4], [27, -18, 1.8, 2.7], [95, -24, 2.6, 5.1]]) {
    const b = fitModel(lr.clone(), { top: groundY(x, z) + s, bottom: groundY(x, z) - 1 }); b.position.set(x, 0, z); b.rotation.y = r; shadowy(b); RG.add(b);
  }
}

/* desert base props, all from the studio's own library; red beacons blink on the tall ones */
/* red beacons, contact shadows and radar dishes that turn */
export const BEACON = [], CONTACT = [], DISH = [];
export async function buildProps() {
  if (!UFO) return; const L = async f => (await GL.loadAsync('assets/models/prop_' + f + '.glb')).scene, [silo, bk, sam, dish, cac, wt, pole] = await Promise.all(['silo', 'sbunker', 'sam', 'dish', 'cactus', 'water_tower', 'telegraph_pole'].map(L));
  const put = (src, h, x, z, r, cast = true) => { const g = groundY(x, z), o = fitModel(src.clone(true), { top: Math.max(0, g) + h, bottom: Math.max(0, g) - 0.15 }); o.position.set(x, 0, z); o.rotation.y = r; shadowy(o, cast); o.traverse(m => { if (m.isMesh) m.material.envMapIntensity = 0.7 }); RG.add(o); CONTACT.push([x, z, h * (src === silo ? 0.42 : src === bk || src === sam ? 0.85 : src === cac || src === pole ? 0.16 : 0.24)]); if (src === dish) DISH.push(o); return o };
  for (const [x, z, h, r] of [[-64, -92, 19, 0], [-80, -88, 16, 1.7], [-73, -108, 19, 3]]) { put(silo, h, x, z, r); BEACON.push([x, h + 1, z]) }
  put(bk, 8, 58, -80, -0.5); put(bk, 7, -38, -70, 0.7); put(sam, 7.5, 34, -58, 2.4); put(sam, 7.5, 76, -66, 2.7); put(sam, 7.5, -58, -52, -2.6);
  put(dish, 26, 82, -112, 0.4); BEACON.push([82, 27, -112]); put(dish, 21, 98, -96, -0.4); put(wt, 22, -100, -122, 0.4); BEACON.push([-100, 23, -122]);
  for (let i = 0; i < 9; i++) put(pole, 11, -150 + i * 38, -150 - (i % 2) * 2, 0.02, false);
  for (const [x, z, h] of [[-22, -34, 4], [26, -31, 3.4], [46, -42, 5], [-48, -40, 4.6], [12, -66, 5], [-14, -84, 4.4], [104, -50, 5], [-92, -58, 5]]) put(cac, h, x, z, x * 1.7);
}
export function beacons(t, glow) { BEACON.forEach(([x, y, z], i) => { const k = Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.1), 6); if (k > 0.05) glow.add({ x, y, z, life: 0.02, s0: 5 * k + 1, s1: 5 * k + 1, c: [1, 0.12, 0.08], a0: k, a1: k }) }) }

/* top of the tank's bow deck at x, for boarders; null off the edge (tank.js measures it once at load) */
export const DECK = { y: () => null, busy: false }; export const cliffTop = x => DECK.y(x);

/* ---------- things the tank flattens: any instance (in one or more meshes) at a spot on the road ---------- */
export const CRUSH = []; const _fl = new THREE.Matrix4().makeScale(1, 0.13, 1), _cm = new THREE.Matrix4();
export const RUNOVER = { z: -18.5, w: 14.6, hit: () => { } };
export function crushable(ims, i, x, z, big = false) { CRUSH.push({ ims, i, x, z, big, m: null }) }
export function uncrush() { for (const c of CRUSH) if (c.m) { c.ims.forEach((im, k) => { im.setMatrixAt(c.i, c.m[k]); im.instanceMatrix.needsUpdate = true }); c.m = null } }
/* after a cut straight to a spot on the road: what the tank would have rolled over is already flat, with no crash and no sound */
export function settle() { for (const c of CRUSH) { if (c.m || c.z + ROLL.s < RUNOVER.z || c.z + ROLL.s > 4 || Math.abs(c.x) > RUNOVER.w) continue; c.m = c.ims.map(im => { im.getMatrixAt(c.i, _cm); const o = _cm.clone(); im.setMatrixAt(c.i, _cm.premultiply(_fl)); im.instanceMatrix.needsUpdate = true; return o }); } }
ROLL.hooks.push((dz, jump) => { for (const b of BEACON) b[2] += dz; if (jump) { uncrush(); return }
  for (const c of CRUSH) { if (c.m || c.z + ROLL.s < RUNOVER.z || c.z + ROLL.s > 4 || Math.abs(c.x) > RUNOVER.w) continue; c.m = c.ims.map(im => { im.getMatrixAt(c.i, _cm); const o = _cm.clone(); im.setMatrixAt(c.i, _cm.premultiply(_fl)); im.instanceMatrix.needsUpdate = true; return o }); RUNOVER.hit(c.x, c.z + ROLL.s, c.big) } });

// ---------- beach defences: steel anti-tank hedgehogs (three crossed I-beams), instanced ----------
export function buildHedgehogs() {
  const m = new THREE.MeshStandardMaterial({ map: tex('assets/tex/rust_c.webp'), normalMap: tex('assets/tex/rust_n.webp', { srgb: false }), roughnessMap: tex('assets/tex/rust_r.webp', { srgb: false }), metalness: 0.55, color: 0xb0a49a }); if (ICE) snowCap(m, 0.45);
  // an I-beam: web plus two flanges, 3 m long
  const parts = [];
  const beamGeo = () => { const L = 3.1, g = []; const w = new THREE.BoxGeometry(L, 0.26, 0.05), f1 = new THREE.BoxGeometry(L, 0.05, 0.22), f2 = f1.clone(); f1.translate(0, 0.13, 0); f2.translate(0, -0.13, 0); g.push(w, f1, f2); return g };
  const axes = [new THREE.Euler(0, 0, 0.62), new THREE.Euler(0, Math.PI / 2, 0.62), new THREE.Euler(0.62, 0, Math.PI / 2)];
  for (const e of axes) for (const g of beamGeo()) { g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(e)); parts.push(g) }
  const geo = mergeGeos(parts); geo.translate(0, 0.95, 0);
  const spots = []; for (let i = 0; i < 26; i++) { const x = rnd2(i * 7.1) * 190 - 95, z = -26 - rnd2(i * 3.3 + 1) * 44; spots.push([x, z]) }
  const im = new THREE.InstancedMesh(geo, m, spots.length); im.castShadow = im.receiveShadow = true;
  const o = new THREE.Object3D(); spots.forEach(([x, z], i) => { o.position.set(x, groundY(x, z) - 0.15, z); o.rotation.set(rnd2(i) * 0.15, rnd2(i * 2.7) * 6.28, rnd2(i * 5.1) * 0.15); o.scale.setScalar(1.25 + rnd2(i * 9.3) * 0.4); o.updateMatrix(); im.setMatrixAt(i, o.matrix) });
  RG.add(im); W.hedgehogs = im; spots.forEach(([x, z], i) => crushable([im], i, x, z));
}
const rnd2 = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
function mergeGeos(list) {
  let n = 0; for (const g of list) n += g.index ? g.index.count : g.attributes.position.count;
  const pos = [], nor = [], uv = [];
  for (let g of list) { g = g.index ? g.toNonIndexed() : g; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array) }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return out;
}

/* the concrete pictures, loaded once and shared by every slab; tiled() writes the repeat into the slab's own uv */
let CONC = null;
export function concrete() { return CONC || (CONC = { map: tex('assets/tex/conc_c.webp'), normalMap: tex('assets/tex/conc_n.webp', { srgb: false }), roughnessMap: tex('assets/tex/conc_r.webp', { srgb: false }) }) }
export function tiled(g, rx, ry) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * rx, u.getY(i) * ry); return g }
// ---------- the turret (Sketchfab "Railgun turret" by Obi-Wanya, CC BY 4.0) ----------
export async function buildTurret() {
  const gl = await GL.loadAsync('assets/models/railgun.glb'), m = gl.scene;
  const box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3());
  const s = TUR.w / sz.x; m.scale.setScalar(s);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = 0.9; o.material.defines = { ...o.material.defines, JSS_WEAR: '0.12' } /* a jointed machine: takes the studio wear */ } } });
  const root = new THREE.Group(); root.add(m); S.add(root);
  root.position.set(TUR.x, EYE + TUR.y, TUR.z);
  const bones = {}; m.traverse(o => { if (o.isBone || o.type === 'Bone' || /UGN|UVN|Cannon|Base/.test(o.name)) bones[o.name] = o });
  return { root, model: m, bones, s, box };
}
