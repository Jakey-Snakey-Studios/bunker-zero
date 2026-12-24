/* A lighter triangle list for the scanned rock (same points and pictures), for the 105 small rocks round the bomb pits.
   MESHOPT=<folder of meshoptimizer> node tools/rock_far.mjs [share of triangles kept] */
import fs from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const mod = f => import(pathToFileURL(path.resolve(process.env.MESHOPT, f))), { MeshoptDecoder: D } = await mod('meshopt_decoder.mjs'), { MeshoptSimplifier: S } = await mod('meshopt_simplifier.js'); await D.ready; await S.ready;
const d = fs.readFileSync('assets/models/rock_lo.glb'), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n), keep = +process.argv[2] || 0.25;
const view = i => { const e = j.bufferViews[j.accessors[i].bufferView].extensions.EXT_meshopt_compression, out = new Uint8Array(e.count * e.byteStride); D.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength), e.mode, e.filter); return { out, st: e.byteStride, count: e.count } };
const p = j.meshes[0].primitives[0], I = view(p.indices), P = view(p.attributes.POSITION), ix = I.st === 2 ? Uint32Array.from(new Uint16Array(I.out.buffer)) : new Uint32Array(I.out.buffer), pos = new Float32Array(P.count * 3), dv = new DataView(P.out.buffer);
for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = dv.getInt16(i * P.st + k * 2, true) / 32767;
const [r, err] = S.simplify(ix, pos, 3, Math.round(ix.length * keep / 3) * 3, 0.05, []); fs.writeFileSync('assets/models/rock_far.bin', Uint16Array.from(r)); console.log(ix.length / 3, '->', r.length / 3, 'triangles, error', (err * 100).toFixed(2) + '% of its size');
