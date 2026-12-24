// Old look against new on the same frozen moment, per stage, plus GPU cost. Run through gate.mjs:
//   node tools/qa/gate.mjs "PAGE=next/index.html tools/qa/look.mjs coast,ufo 0,1,ao"
import { open } from './lib.mjs'; import fs from 'node:fs'; import path from 'node:path';
const OUT = path.join(import.meta.dirname, '..', 'shots', 'look'); fs.mkdirSync(OUT, { recursive: true });
const [stages = '', looks = '0,1'] = process.argv.slice(2);
for (const st of stages.split(',')) for (const lk of looks.split(',')) {
  const o = await open(`?tier=full&look=${lk}${st ? '&stage=' + st : ''}`, { wait: false });
  try {
    await o.pg.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    const r = await o.pg.evaluate(async ([seed, gun]) => {
      let s = seed; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const B = window.__bz; B.startGame(); window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 300));
      if (gun) { B.step(60 * 4); B.TANK.sweep = { yaw: 0.8, pit: 0.12, live: false }; B.deploy('main', 12); B.step(90) } else B.step(60 * 7); B.render();
      const gl = B.R.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const ms = []; for (let k = 0; k < 6; k++) { sync(); const t = performance.now(); for (let i = 0; i < 10; i++) B.render(); sync(); ms.push((performance.now() - t) / 10) }
      const v = new B.THREE.Vector2(); B.R.getDrawingBufferSize(v); B.render();
      return { ms: +ms.sort((a, b) => a - b)[2].toFixed(2), px: v.x + 'x' + v.y, gpu: /RTX/.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)) ? 'RTX' : 'NOT RTX', wear: B.LOOK.on, ao: !!B.LOOK.ao };
    }, [+process.env.SEED || 7, process.env.GUN]);
    await o.pg.screenshot({ path: path.join(OUT, `${st || 'first'}-${lk}${process.env.SEED ? '-s' + process.env.SEED : ''}${process.env.GUN ? '-gun' : ''}.png`) });
    console.log(st || 'first', 'look=' + lk, JSON.stringify(r), o.errs.length ? 'ERRORS ' + JSON.stringify(o.errs.slice(0, 3)).slice(0, 900) : 'no errors');
  } catch (e) { console.log(st, lk, 'FAILED', e.message.slice(0, 300), JSON.stringify(o.errs.slice(0, 3)).slice(0, 1500)) } finally { await o.close() }
}
