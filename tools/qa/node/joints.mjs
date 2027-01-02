// Where the insect's joints are. STAGE=ufo node tools/qa/node/joints.mjs
import { giant, arrive, tick, V3 } from './rig.mjs';
const e = await giant(1); const g = e.b.bug, p = (n, o) => { const v = o.getWorldPosition(V3()); console.log(n.padEnd(10), v.x.toFixed(0), v.y.toFixed(0), v.z.toFixed(0)) };
console.log('h', e.b.h, 'k', e.b.rigged.k.toFixed(2), 'rest pelvis', g.rest.y.toFixed(0), 'toeY', g.L.toeY.toFixed(1), 'thigh', g.L.Thigh.len.toFixed(0), 'shin', g.L.Shin.len.toFixed(0), 'foot', g.L.Foot.len.toFixed(0), 'arm', g.L.Bicep.len.toFixed(0), g.L.Forearm.len.toFixed(0));
arrive(e); for (let i = 0; i < 90; i++) { e.next = 9; tick(e) } console.log('y spring', e.I.y.v.toFixed(2), 'pit', e.I.pit.v.toFixed(2), 'bend', e.I.bend.v.toFixed(2), 'bz', e.bz.toFixed(0)); for (const n in g.m) p(n, g.m[n].o); for (const n of ['Thigh', 'Shin', 'Foot', 'toebase', 'Bicep', 'Forearm', 'Claw']) p(n, g.L[n].o); console.log('feet', e.foot.L.x.toFixed(0), e.foot.L.y.toFixed(0), e.foot.L.z.toFixed(0));
