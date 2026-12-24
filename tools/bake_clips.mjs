// Bakes Mixamo clips into one small file the giants play: node tools/bake_clips.mjs   (needs three + FBXLoader from dead-mans-hand/tools/retarget)
// Each frame holds, per bone, how far it has turned in the world from the T-pose, so any humanoid giant can play any clip whatever its own bone axes are. Hips are in hip heights.
import fs from 'node:fs'; const N = 'file:///C:/Users/jayda/Downloads/Claude/repos/dead-mans-hand/tools/retarget/node_modules/three/';
globalThis.window = globalThis.self = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() { }, removeEventListener() { } }) };
const T = await import(N + 'build/three.module.js'), { FBXLoader } = await import(N + 'examples/jsm/loaders/FBXLoader.js'), A = 'C:/Users/jayda/Downloads/Game Assets/Mixamo/', C = A + 'Packs/Creature NPC Pack/', Z = A + 'Major Invasion/Zombies/Not So Scary Zombie Pack/';
const SRC = { idle: C + 'mutant breathing idle', walk: C + 'mutant walking', run: C + 'mutant run', roar: C + 'mutant flexing muscles', swipe: C + 'mutant swiping', leap: C + 'mutant jumping', die: C + 'mutant dying', hit: Z + 'zombie reaction hit', gut: A + 'Packs/Pro Melee Axe Pack/standing react large gut' };
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'], FPS = 20, out = { fps: FPS, bones: BONES, clips: {} };
const warn = console.warn; console.warn = () => { };
for (const [name, f] of Object.entries(SRC)) {
  const b = fs.readFileSync(f + '.fbx'), r = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), clip = r.animations.sort((x, y) => y.duration - x.duration)[0], bn = {}; r.traverse(o => { const k = o.name.replace(/^mixamorig\d*:?/, ''); if (BONES.includes(k) && !bn[k]) bn[k] = o }); r.updateMatrixWorld(true);
  const wq = o => o.getWorldQuaternion(new T.Quaternion()), wp = o => o.getWorldPosition(new T.Vector3()), R0 = BONES.map(k => wq(bn[k]).invert()), foot = Math.min(wp(bn.LeftFoot).y, wp(bn.RightFoot).y), H = wp(bn.Hips).y - foot;
  const mx = new T.AnimationMixer(r); mx.clipAction(clip).play(); const n = Math.round(clip.duration * FPS) + 1, q = new Int16Array(n * BONES.length * 4), p = [], hands = []; let prev = [];
  for (let i = 0; i < n; i++) { mx.setTime(Math.min(clip.duration - 1e-4, i / (n - 1) * clip.duration)); r.updateMatrixWorld(true);
    BONES.forEach((k, j) => { const d = wq(bn[k]).multiply(R0[j]).normalize(); if (prev[j] && prev[j].dot(d) < 0) d.set(-d.x, -d.y, -d.z, -d.w); prev[j] = d; d.toArray().forEach((v, m) => { q[(i * BONES.length + j) * 4 + m] = Math.round(v * 32767) }) }); const h = wp(bn.Hips); p.push(h.x / H, (h.y - foot) / H, h.z / H); hands.push([wp(bn.LeftHand), wp(bn.RightHand)].map(v => v.toArray().map(x => +(x / H).toFixed(2)))) }
  const x0 = p[0], z0 = p[2]; for (let i = 0; i < p.length; i += 3) { p[i] = +(p[i] - x0).toFixed(4); p[i + 1] = +p[i + 1].toFixed(4); p[i + 2] = +(p[i + 2] - z0).toFixed(4) }
  out.clips[name] = { n, dur: +clip.duration.toFixed(3), p, q: Buffer.from(q.buffer).toString('base64') };
  if (process.argv.includes('-v')) { console.log(name, clip.duration.toFixed(2)); for (let i = 0; i < n; i += 3) console.log('  ', (i / (n - 1) * clip.duration).toFixed(2), 'hips', p.slice(i * 3, i * 3 + 3).map(v => v.toFixed(2)).join(), 'L', hands[i][0].join(), 'R', hands[i][1].join()) }
}
fs.mkdirSync('assets/anim', { recursive: true }); fs.writeFileSync('assets/anim/creature.json', JSON.stringify(out)); console.log('creature.json', (fs.statSync('assets/anim/creature.json').size / 1024).toFixed(0) + ' KB');
