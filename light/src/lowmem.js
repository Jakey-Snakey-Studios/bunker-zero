// Phone and iPad picture sizes. iOS closes a page that uses too much graphics memory, so on phones and tablets every picture is shrunk
// as soon as it is decoded, before it reaches the GPU. On a PC (touchscreen laptops included) nothing here runs: full-size pictures.
// ?tier=phone|touch tests a phone or an iPad on a PC; ?tier=desktop|full turns it off.
import { ImageLoader, ImageBitmapLoader } from 'three';
const T = (location.search.match(/[?&]tier=(\w+)/) || [])[1], mq = q => matchMedia(q).matches, ua = navigator.userAgent;
/* an iPad says it is a Mac, but no Mac has a touchscreen; Windows is always a PC, touchscreen or not */
export const HANDHELD = T === 'phone' || T === 'touch' ? true : T === 'desktop' || T === 'full' ? false
  : !/Windows/.test(ua) && (/iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (mq('(pointer:coarse)') && !mq('(any-pointer:fine)')));
export const PHONE = HANDHELD && (T === 'phone' || (T !== 'touch' && Math.min(screen.width, screen.height) <= 500));
/* longest side in px: pictures inside models / the held gun / wall and ground tiles / sprite sheets, signs and decals / skies */
const CAP = PHONE ? { model: 256, held: 512, tile: 512, sheet: 1024, sky: 2048 }  /* 384 keeps the iPad under the 250 MB budget; 512 came to 263-282 */ : { model: 384, held: 512, tile: 512, sheet: 1024, sky: 2048 };
const capOf = u => /sky|hdri|band/.test(u) ? CAP.sky : /\/fx|signs|decals|paint/.test(u) ? CAP.sheet : /^(blob|data):/.test(u) ? CAP.model : CAP.tile;
function small(im, cap) {
  const w = im.width, h = im.height, s = cap / Math.max(w, h); if (!(s < 1)) return null;
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c;
}
if (HANDHELD) {
  const a = ImageLoader.prototype.load, b = ImageBitmapLoader.prototype.load;
  ImageLoader.prototype.load = function (u, ok, prog, no) { return a.call(this, u, im => ok && ok(small(im, this.cap || capOf(u)) || im), prog, no) };
  ImageBitmapLoader.prototype.load = function (u, ok, prog, no) {
    return b.call(this, u, im => { const c = small(im, this.cap || capOf(u)); if (!c) return ok && ok(im);
      createImageBitmap(c, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(n => { im.close(); c.width = c.height = 0; ok && ok(n) }, () => ok && ok(im)) }, prog, no) };
}
/* the first-person gun fills a lot of the screen, so its model keeps larger pictures */
export const fitModels = loader => HANDHELD ? loader.register(p => { if (/\/fp\//.test(p.options.path || '')) p.textureLoader.cap = CAP.held; return { name: 'JSS_lowmem' } }) : loader;
