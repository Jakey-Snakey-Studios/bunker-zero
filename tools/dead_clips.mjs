/* The graveyard's dead: takes the five moves this game needs out of Hollis Street's Rocketbox clip pack and writes assets/models/dead/dead.bin.
   node tools/dead_clips.mjs <Hollis Street>/assets/anim/rocketbox.bin
   Loops keep the hips' bob and sway but lose their travel, because the game moves the body. Same file layout as the pack: uint32 length, JSON, int16 data. */
import fs from 'node:fs';
const b = fs.readFileSync(process.argv[2]), n = b.readUInt32LE(0), H = JSON.parse(b.slice(4, 4 + n)), A = new Int16Array(b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + b.length));
const WHO = ['clerk', 'teacher', 'local', 'nurse', 'builder', 'trucker', 'doctor', 'fireman'], TAKE = { idle: 'idle', walk: 'walk', run: 'run', shoot: 'attack', fall: 'dieF' };
const out = [], rigs = {}; let off = 0;
for (const k of WHO) {
  const R = H.rigs[k], nb = R.bones.length, clips = {};
  for (const [to, from] of Object.entries(TAKE)) {
    const c = R.clips[from], len = c.n * 3 + c.n * nb * 4, d = A.slice(c.off, c.off + len);
    if (to !== 'fall') {
      const mean = [0, 1, 2].map(j => { let s = 0; for (let i = 0; i < c.n; i++) s += d[i * 3 + j]; return Math.abs(s / c.n) }), up = mean.indexOf(Math.max(...mean));
      for (let j = 0; j < 3; j++) {
        if (j === up) continue;
        const a = d[j], z = d[(c.n - 1) * 3 + j], v = Array.from({ length: c.n }, (_, i) => d[i * 3 + j] - a - (z - a) * i / (c.n - 1)), m = v.reduce((s, x) => s + x, 0) / c.n;
        for (let i = 0; i < c.n; i++) d[i * 3 + j] = Math.round(v[i] - m);
      }
    }
    clips[to] = { n: c.n, off, pk: c.pk, trav: c.trav }; out.push(Buffer.from(d.buffer)); off += len;
  }
  rigs[k] = { bones: R.bones, clips };
}
let hj = Buffer.from(JSON.stringify({ fps: H.fps, rigs })); while (hj.length % 2) hj = Buffer.concat([hj, Buffer.from(' ')]);
const l = Buffer.alloc(4); l.writeUInt32LE(hj.length);
fs.writeFileSync('assets/models/dead/dead.bin', Buffer.concat([l, hj, ...out])); console.log('dead.bin', fs.statSync('assets/models/dead/dead.bin').size >> 10, 'KB');
