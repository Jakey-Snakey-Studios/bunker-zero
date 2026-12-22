// Title, stage cards, results and stage switching with real clicks: PAGE=next/index.html node tools/qa/stages.mjs [w] [h]   Shots go to tools/shots/st_*.png
import { open } from './lib.mjs'; const [w = '1920', h = '1080'] = process.argv.slice(2), o = await open('', { w: +w, h: +h }), { pg } = o, shot = n => pg.screenshot({ path: `tools/shots/st_${n}_${w}.png` });
const at = () => pg.evaluate(() => ({ stage: new URLSearchParams(location.search).get('stage') || 'default', mode: __bz.G.mode })), ready = () => pg.waitForFunction(() => window.__ready && __bz.G.mode === 'play', null, { timeout: 40000 });
const fits = () => pg.evaluate(() => [...document.querySelectorAll('button, .card, #creds')].filter(b => b.offsetParent).map(b => [b.id || b.dataset.stage || b.className, b.getBoundingClientRect()]).filter(([, r]) => r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([n]) => n));
try { await pg.waitForTimeout(600); await shot('title'); console.log('title off-screen:', await fits());
  await Promise.all([pg.waitForNavigation(), pg.click('[data-stage=ufo]')]); await ready(); console.log('card click', await at()); await pg.waitForTimeout(3500); await shot('ufo');
  await pg.evaluate(() => __bz.victory());
  await pg.waitForSelector('#rnext', { state: 'visible', timeout: 12000 }); await pg.waitForTimeout(900); await shot('result'); console.log('result off-screen:', await fits(), await at());
  await Promise.all([pg.waitForNavigation(), pg.click('#rnext')]); await ready(); console.log('next stage click', await at()); console.log('errs', o.errs.slice(0, 5)) } finally { await o.close() }
