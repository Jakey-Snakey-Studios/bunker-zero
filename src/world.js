// Coastline Fort: sunset sky band (Poly Haven "the_sky_is_on_fire"), sea, beach, scanned cliffs, the bunker and its turret.
import { THREE, R, S, cam, EYE, tex, MAN, clamp, LITE } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// turret placement: low and right of the eye, like a gun held at the hip of the slit
export const TUR = { w: 2.6, x: 0.0, y: -2.55, z: -1.7, py: EYE - 1.75 };
import { DRY, UFO, ICE, CITY, NIGHT, STAGE } from './stage.js';
import { streetMat, buildWall, buildRain } from './city.js';
import { snowCap, snowOn, buildAurora, buildSnow } from './arctic.js';
export const GL = new GLTFLoader(MAN).setMeshoptDecoder(MeshoptDecoder);
export const W = {};
const D2R = THREE.MathUtils.degToRad;
/* snow never glares: the low sun's direct highlight is kept faint */
const SPEC = 'vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', SNOWSPEC = 'vec3 totalSpecular = min(reflectedLight.directSpecular * .1, vec3(.3)) + reflectedLight.indirectSpecular;';

// ---------- ground height: bunker plateau, cliff, beach sloping into the sea ----------
export const BEACH_TOP = -15, SHORE = -78; // z of the cliff foot and of the waterline
export function groundY(x, z) {
  if (z > -6) return EYE - 1.6;
  if (z > BEACH_TOP) return -1; // cliff face: nothing lands here
  const t = clamp((BEACH_TOP - z) / (BEACH_TOP - SHORE + 12), 0, 1);
  const dune = 0.35 * Math.sin(x * 0.07 + 1.3) * Math.sin(z * 0.09) + 0.2 * Math.sin(x * 0.19 - z * 0.05);
  if (CITY) return 3.2 * (1 - t); /* the avenue climbs gently to the wall */
  if (DRY) return 3.2 * (1 - t) + dune * (1 - t); /* desert: the slope runs out onto a flat lake bed at height 0 */
  return 3.2 * (1 - t) - 1.4 * t + dune * (1 - t);
}

// ---------- sky and light ----------
// the sun sits low, a few degrees right of straight ahead (its spot in the photo)
export const SUN_DIR = new THREE.Vector3(Math.sin(D2R(6)), Math.sin(D2R(2.5)), -Math.cos(D2R(6))).normalize();
export function buildWorld() {
  S.background = new THREE.Color(CITY ? 0x140f12 : ICE ? 0x18213f : UFO ? 0x0c1a26 : 0x6f6a8e);
  S.fog = new THREE.FogExp2(CITY ? 0x3a231b : ICE ? 0x9b84b0 : UFO ? 0x2b7f88 : 0x9b7f8c, CITY ? 0.0023 : UFO ? 0.0019 : 0.0016);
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
    if (!NIGHT) sky.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { float yl = clamp((min(diffuseColor.r, diffuseColor.g) - diffuseColor.b) * 1.5, 0., 1.); diffuseColor.g = mix(diffuseColor.g, min(diffuseColor.g, diffuseColor.r * .40), yl); }') };
    sky.position.y = EYE; sky.renderOrder = -1; S.add(sky); W.sky = sky;
  }
  const pm = new THREE.PMREMGenerator(R);
  new RGBELoader(MAN).load(NIGHT ? 'assets/hdri/night_1k.hdr' : 'assets/hdri/sky_fire_1k.hdr', t => {
    t.mapping = THREE.EquirectangularReflectionMapping; S.environment = pm.fromEquirectangular(t).texture; t.dispose();
    S.environmentIntensity = CITY ? 0.8 : ICE ? 1 : UFO ? 0.9 : 0.55; S.environmentRotation.y = D2R(NIGHT ? -130 : -143);
  });
  const sun = new THREE.DirectionalLight(CITY ? 0xff9a55 : ICE ? 0xffc4d8 : UFO ? 0x74e8f0 : 0xff9d5c, CITY ? 1.9 : ICE ? 1.7 : UFO ? 2.1 : 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(400).add(new THREE.Vector3(CITY ? -150 : ICE ? -190 : 0, CITY ? 170 : UFO ? 150 : ICE ? 120 : 60, 0)); sun.target.position.set(0, 0, -60);
  sun.castShadow = true; sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
  const sc = sun.shadow.camera; sc.left = -140; sc.right = 140; sc.top = 120; sc.bottom = -120; sc.near = 50; sc.far = 900; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  S.add(sun, sun.target); W.sun = sun;
  // cool sky fill from behind the bunker so the machines' faces still read against the sunset
  const fill = new THREE.DirectionalLight(CITY ? 0x9db4e6 : ICE ? 0x9fc0ff : UFO ? 0x8f9ce8 : 0xa9b4d8, CITY ? 1.7 : ICE ? 1.3 : UFO ? 1.25 : 1.5); fill.position.set(-40, 60, 120); S.add(fill); W.fill = fill;
  if (ICE) { buildAurora(); buildSnow() } if (CITY) buildRain();
  S.add(CITY ? new THREE.HemisphereLight(0x5d6f9a, 0x5a3420, 0.8) : ICE ? new THREE.HemisphereLight(0x5f86c0, 0x4a5a80, 0.75) : UFO ? new THREE.HemisphereLight(0x4a7fa8, 0x2a1c1c, 0.9) : new THREE.HemisphereLight(0xb29ac8, 0x3a2a24, 0.55));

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
  else if (ICE) { /* an inland snowfield: the same drifted snow as the slope, so the ground runs on unbroken under every building */
    const t = (k, srgb) => { const q = tex('assets/tex/sand_' + k + '.webp', { srgb, rep: 1, aniso: 16 }); q.repeat.set(729, 729); return q }, far = tex('assets/tex/aerial_ground_rock_c.webp', { rep: 1, aniso: 16 });
    water.material = new THREE.MeshStandardMaterial({ map: t('c', true), normalMap: t('n', false), roughnessMap: t('r', false), roughness: 0.95, color: 0xffffff, normalScale: new THREE.Vector2(1.5, 1.5) });
    water.material.onBeforeCompile = sh => { sh.uniforms.uF = { value: far }; sh.fragmentShader = 'uniform sampler2D uF;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float l = dot(diffuseColor.rgb, vec3(.33)) * .83, f1 = dot(texture2D(uF, vMapUv * .045).rgb, vec3(.33)), f2 = dot(texture2D(uF, vMapUv * .0091 + .3).rgb, vec3(.33)); float v = clamp((f1 * .4 + f2 * .6 - .158) * 5., -.3, .3) * smoothstep(60., 160., length(vViewPosition));
    diffuseColor.rgb = vec3(.62, .7, .82) * clamp(.5 + l * 1.3, .5, 1.15) * (1. + v) * mix(vec3(1.), vec3(.86, .95, 1.1), clamp(-v * 3., 0., 1.)); }`).replace(SPEC, SNOWSPEC) } }
  else if (DRY) { /* a cracked desert lake bed instead of the sea; two scales mixed so the tiling never shows */
    const t = k => { const q = tex('assets/tex/cracked_red_ground_' + k + '.webp', { srgb: k === 'c', rep: 1, aniso: 16 }); q.repeat.set(560, 560); return q }; water.material = new THREE.MeshStandardMaterial({ map: t('c'), normalMap: t('n'), roughnessMap: t('r'), roughness: 0.95, color: 0xf0cdb0, normalScale: new THREE.Vector2(1.5, 1.5), envMapIntensity: 0.3 });
    const far = tex('assets/tex/aerial_ground_rock_c.webp', { rep: 1, aniso: 16 }); water.material.onBeforeCompile = sh => { sh.uniforms.uF = { value: far }; sh.fragmentShader = 'uniform sampler2D uF;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  { vec3 f1 = texture2D(uF, vMapUv * .071).rgb, f2 = texture2D(uF, vMapUv * .0113 + .3).rgb; float m = dot(f1, vec3(.33)) * .6 + dot(f2, vec3(.33)) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, f1 * vec3(1.05, .82, .7), .5) * clamp(m * 3.4, .45, 1.6); }').replace('#include <fog_fragment>', '{ float d = length(vViewPosition); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.115, .078, .068), 1. - exp(-pow(d * .0021, 2.))); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.09, .15, .16), smoothstep(900., 4200., d) * .6); }').replace(SPEC, 'vec3 totalSpecular = min(reflectedLight.directSpecular * .06, vec3(.2)) + reflectedLight.indirectSpecular * .25; totalDiffuse *= mix(vec3(1.), vec3(1.1, .92, .82), smoothstep(30., 90., length(vViewPosition)));').replace('#include <opaque_fragment>', 'outgoingLight = totalDiffuse + totalSpecular;\n#include <opaque_fragment>') /* land, not a lake: the far ground fades to dust, not to the teal of the sky */ } }
  water.rotation.x = -Math.PI / 2; water.position.y = 0; water.receiveShadow = false; S.add(water); W.water = water;
  W.stepWater = dt => { if (W.stepSnow) W.stepSnow(dt); wn.offset.x += dt * 0.004; wn.offset.y += dt * 0.0025; if (W.uT) W.uT.value += dt };

  // ---------- beach: a displaced sand strip from the cliff foot into the surf ----------
  {
    const g = new THREE.PlaneGeometry(420, 90, 210, 45).rotateX(-Math.PI / 2); g.translate(0, 0, -55);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let y = groundY(x, z);
      // ripples and a ragged waterline near the surf
      const t = clamp((BEACH_TOP - z) / (BEACH_TOP - SHORE + 12), 0, 1); if (!CITY) y += 0.25 * t * Math.sin(x * 0.31 + z * 0.2) * Math.sin(x * 0.11);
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
    for (const k of ['map', 'normalMap', 'roughnessMap']) m[k].repeat.set(ICE ? 34 : DRY ? 28 : 70, ICE ? 7.3 : DRY ? 6 : 15);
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
    const beach = new THREE.Mesh(g, CITY ? streetMat() : m); beach.receiveShadow = true; S.add(beach); W.beach = beach;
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
function farLand(g) { g.traverse(o => { if (!o.isMesh) return; let m = FAR.get(o.material); if (!m) { m = new THREE.MeshStandardMaterial({ map: o.material.map, normalMap: o.material.normalMap, roughness: 1, color: ICE ? 0x6d80a8 : 0xd08a68, envMapIntensity: 0.5 }); if (ICE) snowCap(m, 0.72); const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.vertexShader = 'varying float vFy;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n  vFy = (modelMatrix * vec4(transformed, 1.)).y;'); sh.fragmentShader = 'varying float vFy;\n' + sh.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix', 'fogFactor *= mix(.97, ' + (ICE ? '.5' : '.66') + ', smoothstep(0., ' + (ICE ? '120.' : '70.') + ', vFy)); gl_FragColor.rgb = mix')) };
  m.customProgramCacheKey = () => 'far' + ICE; FAR.set(o.material, m) } o.material = m }) }
export async function buildCliffs() {
  if (CITY) return buildWall();
  const L = async f => (await GL.loadAsync('assets/models/' + f + '.glb')).scene;
  const [c2, c1, c4, r1, lr] = await Promise.all(['coastal_cliff_02', 'coastal_cliff_01', 'coastal_cliff_04', 'coast_rocks_01', 'coast_land_rocks_03'].map(L));
  // the bunker's own cliff, under and either side of us
  const home = fitModel(c2, { top: EYE - 1.2, bottom: -4 }); home.position.set(0, 0, -8); home.rotation.y = W.homeYaw ?? 0; shadowy(home); S.add(home); W.home = home;
  /* the ledge right under the gun is stretched thin at this size: add close-up rock grain and calm the moss green */
  { const seen = new Set(), grain = tex('assets/tex/aerial_ground_rock_c.webp', { rep: 1, aniso: 16 }); c2.traverse(o => { if (!o.isMesh || seen.has(o.material)) return; seen.add(o.material);
    o.material.onBeforeCompile = sh => { sh.uniforms.uG = { value: grain }; sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWp = (modelMatrix * vec4(position, 1.)).xyz;');
      sh.fragmentShader = 'varying vec3 vWp; uniform sampler2D uG;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { float a = dot(texture2D(uG, vWp.xz * .11).rgb, vec3(.33)), b = dot(texture2D(uG, vWp.xy * .13 + vWp.z * .07).rgb, vec3(.33)), c = dot(texture2D(uG, vWp.xz * .37).rgb, vec3(.33)); float g2 = (a * .4 + b * .3 + c * .3);
    float l = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l * 1.12, l * .98, l * .86), .55) * mix(1., clamp(pow(g2 * 6.2, 1.7), .3, 1.9), .85); }`) } }) }
  const home2 = fitModel(c2.clone(), { top: EYE - 2.5, bottom: -4 }); home2.position.set(-88, 0, -12); home2.rotation.y = (W.homeYaw ?? 0) + 0.12; shadowy(home2); S.add(home2);
  const home3 = fitModel(c2.clone(), { top: EYE - 3, bottom: -4 }); home3.position.set(86, 0, -10); home3.rotation.y = (W.homeYaw ?? 0) - 0.1; shadowy(home3); S.add(home3);
  // headlands running out to sea on both flanks
  const left = fitModel(c1, { top: 30, bottom: -6 }); left.scale.multiplyScalar(1); left.position.set(-175, 0, -150); left.rotation.y = D2R(70); shadowy(left, false); S.add(left);
  const right = fitModel(c4, { top: 34, bottom: -6 }); right.position.set(185, 0, -170); right.rotation.y = D2R(-64); shadowy(right, false); S.add(right);
  if (ICE) { const seen = new Set(); for (const o of [home, home2, home3, left, right]) o.traverse(m => { if (m.isMesh && !seen.has(m.material)) { seen.add(m.material); m.material.color.setRGB(0.62, 0.74, 0.95); snowCap(m.material, 0.62) } }); snowOn(lr, 0.7) }
  else if (DRY) { const seen = new Set(); for (const o of [home, home2, home3, left, right]) o.traverse(m => { if (m.isMesh && !seen.has(m.material)) { seen.add(m.material); m.material.color.setRGB(1.25, 0.78, 0.6) } }) }
  /* inland stages close the horizon with land: snowy mountains at the pole, mesas in the desert */
  if (DRY) for (const [src, x, z, h, r] of ICE ? [[c1, -560, -900, 150, 1.1], [c4, -190, -1150, 170, -0.6], [c1, 150, -1250, 190, 0.2], [c1, 520, -1050, 170, 0.35], [c4, 830, -760, 140, -1.5], [c4, -900, -620, 130, 0.7]] : [[c1, -560, -820, 95, 0.9], [c4, -230, -1150, 84, 0.4], [c4, 330, -1050, 105, -0.9], [c1, 660, -780, 92, -0.8]]) {
    const q = src.clone(); q.scale.setScalar(1); q.position.set(0, 0, 0); /* undo the first fit or the size is wrong */ const o = fitModel(q, { top: h, bottom: -h * 0.4 }), g = new THREE.Group(); g.add(o); g.position.set(x, 0, z); g.rotation.y = r; shadowy(g, false); farLand(g); S.add(g) }
  // surf rocks and boulders along the beach
  const rk = fitModel(r1, { top: 2.2, bottom: -2.5 }); rk.position.set(70, 0, -92); rk.rotation.y = 0.6; shadowy(rk, false); if (!DRY) S.add(rk);
  const rk2 = fitModel(r1.clone(), { top: 1.6, bottom: -2.5 }); rk2.position.set(-95, 0, -88); rk2.rotation.y = 2.4; shadowy(rk2, false); if (!DRY) S.add(rk2);
  for (const [x, z, s, r] of [[-30, -19, 2.6, 0.3], [42, -20, 3.2, 1.9], [-70, -22, 2.2, 4], [14, -18, 1.8, 2.7], [95, -24, 2.6, 5.1]]) {
    const b = fitModel(lr.clone(), { top: groundY(x, z) + s, bottom: groundY(x, z) - 1 }); b.position.set(x, 0, z); b.rotation.y = r; shadowy(b); S.add(b);
  }
}

/* desert base props, all from the studio's own library; red beacons blink on the tall ones */
/* red beacons, contact shadows and radar dishes that turn */
export const BEACON = [], CONTACT = [], DISH = [];
export async function buildProps() {
  if (!UFO) return; const L = async f => (await GL.loadAsync('assets/models/prop_' + f + '.glb')).scene, [silo, bk, sam, dish, cac, wt, pole] = await Promise.all(['silo', 'sbunker', 'sam', 'dish', 'cactus', 'water_tower', 'telegraph_pole'].map(L));
  const put = (src, h, x, z, r, cast = true) => { const g = groundY(x, z), o = fitModel(src.clone(true), { top: Math.max(0, g) + h, bottom: Math.max(0, g) - 0.15 }); o.position.set(x, 0, z); o.rotation.y = r; shadowy(o, cast); o.traverse(m => { if (m.isMesh) m.material.envMapIntensity = 0.7 }); S.add(o); CONTACT.push([x, z, h * (src === silo ? 0.42 : src === bk || src === sam ? 0.85 : src === cac || src === pole ? 0.16 : 0.24)]); if (src === dish) DISH.push(o); return o };
  for (const [x, z, h, r] of [[-64, -92, 19, 0], [-80, -88, 16, 1.7], [-73, -108, 19, 3]]) { put(silo, h, x, z, r); BEACON.push([x, h + 1, z]) }
  put(bk, 8, 58, -80, -0.5); put(bk, 7, -38, -70, 0.7); put(sam, 7.5, 34, -58, 2.4); put(sam, 7.5, 76, -66, 2.7); put(sam, 7.5, -58, -52, -2.6);
  put(dish, 26, 82, -112, 0.4); BEACON.push([82, 27, -112]); put(dish, 21, 98, -96, -0.4); put(wt, 22, -100, -122, 0.4); BEACON.push([-100, 23, -122]);
  for (let i = 0; i < 9; i++) put(pole, 11, -150 + i * 38, -150 - (i % 2) * 2, 0.02, false);
  for (const [x, z, h] of [[-22, -34, 4], [26, -31, 3.4], [46, -42, 5], [-48, -40, 4.6], [12, -66, 5], [-14, -84, 4.4], [104, -50, 5], [-92, -58, 5]]) put(cac, h, x, z, x * 1.7);
}
export function beacons(t, glow) { BEACON.forEach(([x, y, z], i) => { const k = Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.1), 6); if (k > 0.05) glow.add({ x, y, z, life: 0.02, s0: 5 * k + 1, s1: 5 * k + 1, c: [1, 0.12, 0.08], a0: k, a1: k }) }) }

/* top of the bunker's own cliff at (x, z), for troopers hopping up onto a ledge; null if no rock there */
const RC = new THREE.Raycaster(), DN = new THREE.Vector3(0, -1, 0);
export function cliffTop(x, z) {
  if (!W.home) return null;
  RC.set(new THREE.Vector3(x, 100, z), DN); RC.far = 140;
  const h = RC.intersectObject(W.home, true)[0];
  return h ? h.point.y : null;
}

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
  S.add(im); W.hedgehogs = im;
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
// ---------- the bunker: concrete slit, side walls, parapet ----------
export function buildBunker() {
  let CM = null; const conc = () => { if (CM) return CM;
    const m = CM = new THREE.MeshStandardMaterial({ ...concrete(), color: ICE ? 0x9aa6b8 : 0xb8b0a6 }); m.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vCp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCp = (modelMatrix * vec4(position, 1.)).xyz;'); sh.fragmentShader = 'varying vec3 vCp; float inK;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  { inK = smoothstep(-5.2, .5, vCp.z); float crn = smoothstep(0., 2.6, EYE_Y + 2. - vCp.y) * smoothstep(-3.6, -1.4, vCp.y - EYE_Y); diffuseColor.rgb *= mix(1., .13 + .2 * crn, inK); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .5, .2) * .55 * inK * smoothstep(5.5, .5, abs(vCp.y - EYE_Y - 1.4) + max(0., -vCp.z) * .7);').replace(/EYE_Y/g, EYE.toFixed(2)) }; if (ICE) snowCap(m, 0.42);
    return m;
  };
  const box = (w, h, d, x, y, z, rx = w / 3, ry = h / 3) => { const b = new THREE.Mesh(tiled(new THREE.BoxGeometry(w, h, d), rx, ry), conc()); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; S.add(b); return b };
  const g = new THREE.Group(); S.add(g);
  // roof slab: its front lip frames the top of the view
  box(22, 0.9, 6.6, 0, EYE + 2.3, -0.2, 7, 2);
  box(22, 0.5, 0.5, 0, EYE + 1.98, -3.3, 7, 0.3);
  // parapet: the sill at the bottom of the view, chamfered toward the sea
  box(22, 2.2, 1.4, 0, EYE - 4.1, -4.9, 7, 0.8);
  const ch = box(22, 0.5, 1.6, 0, EYE - 3.0, -4.7, 7, 0.4); ch.rotation.x = 0.32;
  // side walls with a slit angle so the far left and right are framed by concrete
  for (const s of [-1, 1]) {
    const wall = box(1.4, 5.6, 8.5, s * 10.2, EYE - 0.2, -0.4, 2.8, 1.8); wall.rotation.y = s * 0.55;
  }
  box(26, 1.2, 9, 0, EYE - 3.6, 0.5, 8, 3); // floor
}

// ---------- the turret (Sketchfab "Railgun turret" by Obi-Wanya, CC BY 4.0) ----------
export async function buildTurret() {
  const gl = await GL.loadAsync('assets/models/railgun.glb'), m = gl.scene;
  const box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3());
  const s = TUR.w / sz.x; m.scale.setScalar(s);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = 0.9 } } });
  const root = new THREE.Group(); root.add(m); S.add(root);
  root.position.set(TUR.x, EYE + TUR.y, TUR.z);
  const bones = {}; m.traverse(o => { if (o.isBone || o.type === 'Bone' || /UGN|UVN|Cannon|Base/.test(o.name)) bones[o.name] = o });
  return { root, model: m, bones, s, box };
}
