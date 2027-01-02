/* JSS Light Gun v1.2 (1 Jan 2027): the one light gun mode of every Jakey Snakey Studios shooter. The rules behind it: studio/LIGHTGUN.md.
   Master copy: jakey-snakey-studios.github.io/studio/jss-lightgun.js. Each game ships a copy (and gunlink.js beside it). Edit the master, then copy it out.
   A plain script, no imports. It has to be the FIRST script in <head>: it corrects the aim before any game code sees a shot.

   What it does by itself, the same in every game, while the mode is on:
     mouse pointer hidden everywhere, one crosshair from the title screen on, full screen with Esc kept for the game, a thin white frame,
     the saved calibration added to every mouse move and shot, menu buttons that forgive a near miss and answer to where the trigger was pulled.
   The setting and the calibration are shared by all games on the site: set the gun up once.

   What a game adds:
     JSSGun.hook({ playing: () => bool, changed: on => {}, own: '#xh', grow: '.btn' })
                                   own: the game's own crosshair and frame, hidden while the shared ones show. grow: buttons that get at least 7.4% of the screen height
                                   changed: redraw settings, hide the gun model
     JSSGun.on                     is the mode on? (no gun in hand is drawn while it is)
     JSSGun.impact(x, y, { head }) the studio's impact on a hit, in screen pixels. Every game, mode on or off
     JSSGun.shot('pistol', player) a round left the gun: crosshair pulse, and one kick in an X-Gunner that is connected (gunlink.js KICKS)
     JSSGun.RAPID, JSSGun.gap(n)   the X-Gunner's pace, see below
     JSSGun.near(x, y, list)       forgiving aim: the nearest [x, y, radius, thing] within reach of the shot, or null
     <button data-jss-gun="mode"> and <button data-jss-gun="setup"> in the game's settings are filled in and answered here
     The Gun Kick row, the same way: <div class="set"> with <span data-jss-gun="kicknote">, <button data-jss-gun="try" data-kinds="magnum:Magnum,shotgun:Shotgun,auto:Machine Gun">,
                                   <button data-jss-gun="kickadd"> (a second gun, only where two can play) and <button data-jss-gun="kick">. The row hides itself where a browser cannot reach the gun
     data-jss-port                 on a game's own button that connects the gun: its press never asks for full screen, or the browser refuses to show its list of ports */
(function () {
  'use strict';
  if (window.JSSGun) return;
  var D = document, R = D.documentElement, KEY = 'jss-lightgun', Q = new URLSearchParams(location.search), DEMO = /showcase|attract/i.test(location.hash);
  var S = { on: null, border: true, kick: true, cal: null };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {}
  if (!Array.isArray(S.cal) || S.cal.length !== 6 || !S.cal.every(isFinite)) S.cal = null;
  /* a player who had an older light gun setting on in one of the games keeps it */
  if (S.on === null) try { ['sb_lg', 'bzBorder', 'dmh-border', 'da_lg', 'gr.border'].forEach(function (k) { if (/^(1|true)$/.test(localStorage.getItem(k) || '')) S.on = true }) } catch (e) {}
  if (Q.has('lightgun')) S.on = Q.get('lightgun') !== '0';
  var H = { playing: function () { return false }, changed: function () {}, own: '', grow: '', buttons: '' }, G = { version: 1 };
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch (e) {} };

  /* ---------- pace: the X-Gunner's rapid fire is 10 clicks a second from the factory (1 to 15 in its program), its solenoid needs 70 ms between kicks ----------
     RAPID: seconds between rounds of a weapon that fires while the trigger is held.
     gap(n): the shortest time between two pulls for a weapon that fires once a pull, in beats of that clock. 15 ms short, so a click that comes a little early still counts
     and a gun left in rapid fire never drops a round. Heavy weapons take 2 to 5 beats, so their shots still land on a kick. */
  G.RAPID = 0.1; G.gap = function (n) { return (n || 1) * 0.1 - 0.015 };

  /* ---------- style ---------- */
  var st = D.createElement('style');
  st.textContent =
    'html.jss-lg.jss-lg.jss-lg.jss-lg,html.jss-lg.jss-lg.jss-lg.jss-lg *{cursor:none!important}' +
    '#jgX{position:fixed;left:0;top:0;width:5.4vmin;height:5.4vmin;margin:-2.7vmin 0 0 -2.7vmin;pointer-events:none;z-index:2147483600;display:none;will-change:transform}' +
    '#jgX svg{display:block;width:100%;height:100%;filter:drop-shadow(0 0 .25vmin #000)}#jgX.hit svg{animation:jgHit .12s ease-out}@keyframes jgHit{from{transform:scale(1.35)}}' +
    '#jgB{position:fixed;inset:0;border:max(5px,.75vmin) solid #fff;pointer-events:none;z-index:2147483000;display:none}' +
    'html.jss-lg #jgX{display:block}html.jss-lg.jss-lgb #jgB{display:block}html.jss-lg.jss-lgpad #jgX{display:none}html.jss-lg-aimed{}' +
    '#jgS{position:fixed;z-index:2147482800;display:none;flex-direction:column;justify-content:space-between;pointer-events:none}#jgS.on{display:flex}#jgS button{pointer-events:auto;width:9vmin;height:9vmin;padding:1.6vmin;border:max(2px,.3vmin) solid #fff;border-radius:1vmin;background:#10151dee;color:#fff}#jgS button:disabled{opacity:.25}#jgS svg{display:block;width:100%;height:100%}' +
    'html.jss-lg #jssBack{height:max(46px,7.4vmin)!important;padding:0 2.4vmin!important;font-size:max(13px,1.8vmin)!important}html.jss-lg .jgHot{outline:max(3px,.4vmin) solid #fff!important;outline-offset:max(2px,.25vmin)}' +
    '#jgF{position:fixed;inset:0;pointer-events:none;z-index:2147482000;overflow:hidden;contain:strict}#jgF i{position:absolute;left:0;top:0;width:256px;height:256px;margin:-128px 0 0 -128px;visibility:hidden;mix-blend-mode:screen;will-change:transform,opacity}' +
    '#jgP{position:fixed;inset:0;z-index:2147482900;display:none;align-items:center;justify-content:center;flex-direction:column;background:#0b0d11f2;color:#f3f1ea;font-family:var(--jg-font,system-ui,sans-serif);text-align:center;user-select:none;-webkit-user-select:none}#jgP.on{display:flex}' +
    '#jgP h2{font-size:max(26px,5.2vmin);line-height:1.1;margin:0 0 1.2vmin;font-weight:700;text-transform:none;letter-spacing:0;color:#fff}#jgP p{font-size:max(15px,2.3vmin);line-height:1.4;margin:0 0 2.4vmin;max-width:84vmin;color:#d6d3c9}' +
    '#jgP .jr{display:flex;gap:2vmin;flex-wrap:wrap;justify-content:center;max-width:130vmin}#jgP button{font:700 max(17px,2.9vmin)/1.15 var(--jg-font,system-ui,sans-serif);min-width:min(40vmin,44vw);min-height:max(52px,10.5vmin);padding:1vmin 3vmin;color:#fff;background:#232a35;border:max(2px,.3vmin) solid #66758b;border-radius:1vmin;letter-spacing:0;text-transform:none}#jgP button small{display:block;font-size:.72em;font-weight:600;color:#b9c4d4;margin-top:.5vmin}#jgP button:hover,#jgP button.jgHot{background:#3a475a;border-color:#fff}#jgP button.go{background:#a3341f;border-color:#ff8a66}' +
    '#jgP .mk{position:fixed;width:13vmin;height:13vmin;margin:-6.5vmin 0 0 -6.5vmin;opacity:.22}#jgP .mk.now{opacity:1}#jgP .mk.ok{opacity:.55}#jgP .dot{position:fixed;width:1.4vmin;height:1.4vmin;margin:-.7vmin 0 0 -.7vmin;border-radius:50%;background:#ffd34d;box-shadow:0 0 0 .3vmin #000}#jgP .mid{position:fixed;left:50%;top:66%;transform:translate(-50%,0);width:90vw;display:flex;flex-direction:column;align-items:center}html.jss-cal #jgX{display:none!important}html.jss-cal.jss-chk #jgX{display:block!important}';
  (D.head || R).appendChild(st);
  var own = D.createElement('style'); (D.head || R).appendChild(own);
  var el = function (id, html, tag) { var e = D.createElement(tag || 'div'); e.id = id; e.innerHTML = html || ''; return e };
  var X = el('jgX', '<svg viewBox="-50 -50 100 100" fill="none"><g stroke="#000" stroke-width="9" opacity=".55"><circle r="27"/><path d="M0-48v22M0 26v22M-48 0h22M26 0h22"/></g><g stroke="#ff4b33" stroke-width="5"><circle r="27"/><path d="M0-47v20M0 27v20M-47 0h20M27 0h20"/></g><circle r="4.5" fill="#fff"/></svg>');
  X.setAttribute('aria-hidden', 'true'); var SC = el('jgS', '<button aria-label="Scroll Up"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 5l10 13H2z"/></svg></button><button aria-label="Scroll Down"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 19L2 6h20z"/></svg></button>'), B = el('jgB'), F = el('jgF'), P = el('jgP');
  /* inside the full-screen page, and after the game's own layers */
  var mount = function () { [F, SC, P, B, X].forEach(function (e) { D.body.appendChild(e) }); rows(); place() };
  if (D.body) mount(); else D.addEventListener('DOMContentLoaded', mount);

  /* ---------- the mode ---------- */
  var px = innerWidth / 2, py = innerHeight / 2;
  function place() { X.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)' }
  function apply() { G.on = !!S.on && !DEMO; R.classList.toggle('jss-lg', G.on); R.classList.toggle('jss-lgb', G.on && S.border); own.textContent = H.own ? H.own.split(',').map(function (s) { return 'html.jss-lg:not(.jss-lgpad) ' + s.trim() }).join(',') + '{visibility:hidden!important}' : ''; if (H.grow) own.textContent += H.grow.split(',').map(function (s) { return 'html.jss-lg ' + s.trim() }).join(',') + '{min-height:max(52px,7.4vmin)!important}'; rows(); if (link) link.set(S.kick) }
  G.set = function (v) { S.on = !!v; save(); apply(); if (G.on) lock(); H.changed(G.on) };
  var hooked = null, whenHooked = new Promise(function (r) { hooked = r });
  G.hook = function (o) { Object.assign(H, o); apply(); H.changed(G.on); hooked(); return G };
  G.pad = function (v) { R.classList.toggle('jss-lgpad', !!v) };   /* a controller steers the game's own crosshair */
  var wired = !!navigator.serial && !/Android|iPhone|iPad|Mobile/.test(navigator.userAgent), show = function (e, v) { if (e) e.style.display = v ? '' : 'none' };
  /* a button may keep its words in an <em> of its own (Bunker Zero's slanted ones) */
  function label(e, t) { e = e.querySelector('em') || e; if (e.textContent !== t) e.textContent = t }
  function rows() { var a = D.querySelectorAll('[data-jss-gun]'), n = link ? link.guns.length : 0, q = kickState(); for (var i = 0; i < a.length; i++) { var e = a[i], k = e.getAttribute('data-jss-gun');
    if (k === 'mode') label(e, S.on ? 'On' : 'Off'); else if (k === 'setup') label(e, 'Set Up');
    else if (k === 'kick') { label(e, q[0].replace(' An X-Gunner', '')); show(e.closest('.set'), wired && !H.ownKick) }
    else if (k === 'kicknote') label(e, q[1] || (n ? 'Connected.' : 'An X-Gunner light gun kicks like the weapon in your hands. Plug in its receiver, then connect.'));
    else if (k === 'try') show(e, n && S.kick); else if (k === 'kickadd') show(e, n === 1) } }
  /* the window stays put: full screen on the first pull, and Esc belongs to the game (hold it to leave). Asked again on the next pull if the player fell out of it */
  function lock() { if (!G.on || D.fullscreenElement || Q.has('window') || !R.requestFullscreen) return; try { var p = R.requestFullscreen({ navigationUI: 'hide' }); if (p && p.then) p.then(function () { if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock(['Escape']).catch(function () {}) }).catch(function () {}) } catch (e) {} }
  G.lock = lock;

  /* ---------- the aim: saved correction, kept in screen space so a window or another game gives the same answer ---------- */
  function shift(e) { var c = S.cal; if (!c) return [0, 0]; var w = screen.width || innerWidth, h = screen.height || innerHeight, u = e.screenX / w, v = e.screenY / h; return [(c[0] + c[1] * u + c[2] * v) * w, (c[3] + c[4] * u + c[5] * v) * h] }
  /* the correction must not take the edge of the window away: a mouse, or a gun that reads past the screen, stops there. With a gun that reads 8% low the lowest 8% could not be reached by anything.
     So the last bit of travel (a quarter of the correction) is stretched to end at the edge. Everywhere else the correction is exact */
  function ends(p, d, size) { var g = Math.abs(d), e = d < 0 ? size - 1 - p : p; return p + d + (g > 1 && e < g / 4 ? (d < 0 ? 1 : -1) * g * (1 - Math.max(0, e) / (g / 4)) : 0) }
  var rim = function (x, y) { return x <= 2 || y <= 2 || x >= innerWidth - 3 || y >= innerHeight - 3 }, put = function (e, k, v) { try { Object.defineProperty(e, k, { value: v, configurable: true }) } catch (x) {} };
  var BTN = 'button,a[href],[role=button],input,select,summary,label', VIS = function (b) { if (b.disabled || !b.getClientRects().length) return false; var s = getComputedStyle(b); return s.visibility !== 'hidden' && s.pointerEvents !== 'none' && +s.opacity > 0.05 };
  var sel = function () { return BTN + (H.buttons ? ',' + H.buttons : '') }, btnOf = function (t) { return t && t.closest ? t.closest(sel()) : null };
  /* the button under the aim, or the nearest one within reach that is really on top (not behind a sheet) */
  function aimed(x, y, reach) { var t = D.elementFromPoint(x, y), b = btnOf(t); if (b && !b.disabled) return b; if (!reach) return null; var L = D.querySelectorAll(sel()), best = null, bd = reach; for (var i = 0; i < L.length; i++) { var r = L[i].getBoundingClientRect(); if (!r.width) continue; var dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = Math.hypot(dx, dy); if (d >= bd || !VIS(L[i])) continue; var mx = Math.min(r.right - 2, Math.max(r.left + 2, x)), my = Math.min(r.bottom - 2, Math.max(r.top + 2, y)); if (btnOf(D.elementFromPoint(mx, my)) !== L[i]) continue; bd = d; best = L[i] } return best || low(x, y, L) }
  /* menus: a gun that reads a little low, or whose reading stops at the screen's edge, lands below the last row. Nothing else is down there, so the nearest button above answers (Jacob, 1 Jan 2027: the bottom buttons could not be reached) */
  function low(x, y, L) { if (y < innerHeight * .86) return null; var best = null, bd = 1e9; for (var i = 0; i < L.length; i++) { var r = L[i].getBoundingClientRect(); if (!r.width || r.bottom > y || y - r.bottom > innerHeight * .2 || !VIS(L[i])) continue; var dx = Math.max(r.left - x, 0, x - r.right); if (dx > innerHeight * .08) continue; var d = y - r.bottom + dx * 2; if (d >= bd || btnOf(D.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)) !== L[i]) continue; bd = d; best = L[i] } return best }
  /* while playing (buttons along the bottom of a range): only a button right under the aim answers, so a shot at a target stays a shot. In the strip that this gun cannot point at, the button above the aim answers */
  function foot(x, y, gap) { if (gap < 2 || y < innerHeight - gap * 1.25 - 1) return null; var L = D.querySelectorAll(sel()), best = null, bd = 1e9; for (var i = 0; i < L.length; i++) { var r = L[i].getBoundingClientRect(), d = y - r.bottom; if (!r.width || x < r.left || x > r.right || y < r.top || d > gap * 1.25 || d >= bd || !VIS(L[i]) || btnOf(D.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)) !== L[i]) continue; bd = d; best = L[i] } return best }
  /* in the stretched strip the aim may have slid past the button: then the button at the exact aim answers */
  var exact = null, pick = function (x, y, k) { return aimed(x, y, k) || (k && exact ? aimed(exact[0], exact[1], k) : null) };
  var reach = function () { return H.playing() && !P.classList.contains('on') ? 0 : innerHeight * 0.035 };
  var hot = null, heat = function (b) { if (b === hot) return; if (hot) hot.classList.remove('jgHot'); hot = b; if (b) b.classList.add('jgHot') }, hotAt = 0;
  var pulled = null, pulledAt = -1e9, was = -1e9, passing = false;
  /* #oKick and #oKickAdd are Gun Range's own. A press may open ONE thing that needs the player's permission. Full screen used it up, so the browser refused to show its list of ports for the gun */
  var PORT = '[data-jg=kick],[data-jss-gun=kick],[data-jss-gun=kickadd],[data-jss-port],#oKick,#oKickAdd';
  function fix(e) {
    if (G.on && !e.isTrusted && e.type === 'pointermove') { px = e.clientX; py = e.clientY; return place() } /* a game that turns a stick into pointer moves */
    if (!G.on || !e.isTrusted || e.jgRaw || (e.pointerType && e.pointerType !== 'mouse')) return;
    var x = e.clientX, y = e.clientY, edge = rim(x, y) && !reach(); /* off the screen means reload only while playing */ put(e, 'jgRaw', [x, y]);
    exact = null; if (S.cal && !calOn) { var d = shift(e), cx = Math.min(innerWidth - 4, Math.max(3, ends(x, d[0], innerWidth))), cy = Math.min(innerHeight - 4, Math.max(3, ends(y, d[1], innerHeight))), ex = Math.min(innerWidth - 4, Math.max(3, x + d[0])), ft = reach() ? null : foot(cx, cy, -d[1]) || foot(ex, cy, -d[1]); exact = [ex, Math.min(innerHeight - 4, Math.max(3, y + d[1]))];
      if (ft) { edge = false; var fr = ft.getBoundingClientRect(); cy = Math.min(cy, fr.bottom - 3); cx = Math.min(fr.right - 3, Math.max(fr.left + 3, cx)) } if (!edge) { x = cx; y = cy; put(e, 'clientX', x); put(e, 'clientY', y); put(e, 'x', x); put(e, 'y', y); put(e, 'pageX', x + scrollX); put(e, 'pageY', y + scrollY) } }
    var t = e.type, mv = t === 'pointermove', dn = t === 'pointerdown';
    if (mv || dn) { px = x; py = y; place(); if (R.classList.contains('jss-lgpad') && (dn || Math.abs(e.movementX) + Math.abs(e.movementY) > 2)) G.pad(false) }
    if (mv && e.timeStamp - hotAt > 30) { hotAt = e.timeStamp; heat(edge ? null : pick(x, y, reach())) }
    if (dn && e.button === 0) { pulled = edge ? null : pick(x, y, reach()); if (!(pulled && pulled.matches(PORT))) lock(); pulledAt = e.timeStamp; if (pulled) put(e, 'target', pulled); else if (S.cal) { var q = D.elementFromPoint(x, y); if (q) put(e, 'target', q) } }
    /* a menu answers to where the trigger was pulled, not to where the kick left the gun. One pull is one press, also with the gun's rapid fire on */
    if (t === 'click') { if (e.detail === 0) return; var b = btnOf(e.target), w = pulled; if (!w && !b) return; if (w && /^(INPUT|SELECT|LABEL)$/.test(w.tagName) && b === w) return; if (w && e.timeStamp - was < 260) { e.stopImmediatePropagation(); e.preventDefault(); return } if (w) was = e.timeStamp; if (b === w) return; e.stopImmediatePropagation(); e.preventDefault(); if (w && w.isConnected) w.click() }
  }
  ['pointermove', 'pointerdown', 'pointerup', 'mousemove', 'mousedown', 'mouseup', 'click'].forEach(function (t) { window.addEventListener(t, fix, true) });

  /* ---------- a gun has no wheel: a menu that is longer than the screen gets two big buttons at its edge ---------- */
  var box = null, pads = SC.children;
  function longest() { if (!G.on || H.playing() || P.classList.contains('on')) return null; var t = D.elementFromPoint(innerWidth / 2, innerHeight / 2); for (; t && t !== D.body && t !== R; t = t.parentElement) if (t.scrollHeight > t.clientHeight + 6 && /auto|scroll/.test(getComputedStyle(t).overflowY)) return t; return null }
  setInterval(function () { var b = longest(); if (b !== box) { box = b; SC.classList.toggle('on', !!b) } if (!b) return; var r = b.getBoundingClientRect(), w = innerHeight * .1; SC.style.left = Math.min(innerWidth - w * 1.1, r.right + w * .12) + 'px'; SC.style.top = r.top + 'px'; SC.style.height = r.height + 'px'; pads[0].disabled = b.scrollTop < 2; pads[1].disabled = b.scrollTop > b.scrollHeight - b.clientHeight - 3 }, 200);
  SC.addEventListener('click', function (e) { e.stopPropagation(); var b = btnOf(e.target); if (b && box) box.scrollBy({ top: box.clientHeight * (b === pads[0] ? -.7 : .7), behavior: 'smooth' }) });
  ['pointerdown', 'pointerup'].forEach(function (t) { SC.addEventListener(t, function (e) { e.stopPropagation() }) });

  /* ---------- forgiving aim. list: [x, y, radius in pixels, thing]. A shot inside a radius wins; else the nearest edge within 4.5% of the screen height (6% with the mode on) ---------- */
  G.reach = function () { return innerHeight * (G.on ? 0.06 : 0.045) };
  G.near = function (x, y, list, k) { var best = null, bd = G.reach() * (k || 1); for (var i = 0; i < list.length; i++) { var q = list[i], d = Math.hypot(q[0] - x, q[1] - y) - (q[2] || 0); if (d < bd) { bd = d; best = q[3] } } return best };

  /* ---------- the impact: Dead Man's Hand's hit star, drawn once here for every game ---------- */
  var art = null, pool = [], live = [], raf = 0;
  function paint() { var out = [], sd = 7, rnd = function () { return (sd = (sd * 16807) % 2147483647) / 2147483647 };
    for (var v = 0; v < 4; v++) { var N = 256, h = N / 2, c = D.createElement('canvas'); c.width = c.height = N; var g = c.getContext('2d');
      var spikes = function (n, L0, L1, w, col) { g.fillStyle = col; var a0 = rnd() * 6.28; for (var i = 0; i < n; i++) { var a = a0 + i * 6.2832 / n + (rnd() - .5) * .35, L = h * (L0 + (L1 - L0) * rnd()), ww = w * (.7 + rnd() * .6); g.beginPath(); g.moveTo(h + Math.cos(a - ww) * h * .1, h + Math.sin(a - ww) * h * .1); g.lineTo(h + Math.cos(a) * L, h + Math.sin(a) * L); g.lineTo(h + Math.cos(a + ww) * h * .1, h + Math.sin(a + ww) * h * .1); g.fill() } };
      var ball = function (r, s) { var q = g.createRadialGradient(h, h, 0, h, h, r); s.forEach(function (x) { q.addColorStop(x[0], x[1]) }); g.fillStyle = q; g.beginPath(); g.arc(h, h, r, 0, 6.29); g.fill() };
      ball(h * .62, [[0, 'rgba(255,170,60,.55)'], [1, 'rgba(255,90,20,0)']]); spikes(9 + v, .45, .7, .2, 'rgba(255,110,30,.9)'); spikes(6 + (v & 1), .62, .97, .13, 'rgba(255,215,80,1)'); spikes(6 + (v & 1), .3, .5, .11, 'rgba(255,250,215,1)'); ball(h * .26, [[0, '#fff'], [.55, 'rgba(255,245,200,.95)'], [1, 'rgba(255,200,90,0)']]);
      out.push(c.toDataURL()) } return out }
  function node() { var n = pool.pop(); if (n) return n; if (live.length > 15) { var o = live.shift(); return o.n } n = D.createElement('i'); F.appendChild(n); return n }
  function burst(x, y, size, life, s0, s1, a0, a1) { var n = node(); n.style.background = 'url(' + art[Math.random() * 4 | 0] + ')'; n.style.visibility = 'visible'; var o = { n: n, x: x, y: y, t: 0, life: life, s0: size * s0 / 256, s1: size * s1 / 256, a0: a0, a1: a1, r: Math.random() * 360, vr: (Math.random() - .5) * 340 }; draw(o); live.push(o) }
  function draw(o) { var k = Math.min(1, o.t / o.life); o.n.style.transform = 'translate3d(' + o.x + 'px,' + o.y + 'px,0) rotate(' + (o.r + o.vr * o.t) + 'deg) scale(' + (o.s0 + (o.s1 - o.s0) * Math.sqrt(k)) + ')'; o.n.style.opacity = o.a0 + (o.a1 - o.a0) * k }
  var last = 0; function step(now) { var dt = Math.min(.05, (now - last) / 1000); last = now; for (var i = live.length - 1; i >= 0; i--) { var o = live[i]; o.t += dt; if (o.t >= o.life) { o.n.style.visibility = 'hidden'; pool.push(o.n); live.splice(i, 1) } else draw(o) } raf = live.length ? requestAnimationFrame(step) : 0 }
  G.impacts = 0;
  G.impact = function (x, y, o) { o = o || {}; if (!isFinite(x) || !isFinite(y)) return; if (!art) art = paint(); var s = innerHeight * (o.head ? .15 : .135) * (o.size || 1); G.impacts++; burst(x, y, s, .13, .55, 1.2, 1, 0); burst(x, y, s, .07, .4, .55, 1, .4); X.classList.remove('hit'); void X.offsetWidth; X.classList.add('hit'); if (!raf) { last = performance.now(); raf = requestAnimationFrame(step) } };
  setTimeout(function () { if (!art) art = paint(); art.forEach(function (u) { new Image().src = u }) }, 1500);

  /* ---------- the gun's own kick (gunlink.js): one for each round the game fires ---------- */
  var link = null, src = D.currentScript && D.currentScript.src, pend = null, fails = 0, lost = false;
  var wantLink = function () { return pend = pend || (navigator.serial && src && !DEMO ? import(new URL('gunlink.js' + new URL(src).search + (fails ? (new URL(src).search ? '&' : '?') + 'again=' + fails : ''), src).href).then(function (m) { link = m.createGunLink({ on: S.kick, changed: kickRow }); lost = false; (function beat() { link.play(H.playing()); requestAnimationFrame(beat) })(); return link }).catch(function () { pend = null; fails++; lost = true; return null }) : Promise.resolve(null)) };
  if (navigator.serial && !DEMO) navigator.serial.getPorts().then(function (a) { if (!a.some(function (p) { return p.getInfo().usbVendorId === 0x1209 })) return; whenHooked.then(function () { if (!H.ownKick) wantLink() }); /* not before the game has said whether the kick is its own: two links would fight over one port */ if (S.on === null) G.set(true) }).catch(function () {});
  G.shots = 0; G.shot = function (kind, player) { G.shots++; if (link) link.shot(kind || 'pistol', player || 0, true) };   /* strict: player 2 without a gun of their own never kicks player 1's */
  /* Try It: the game's own weapons, one after the other. An automatic fires a short burst */
  function kickTry(b) { if (!link) return; var L = (b.getAttribute('data-kinds') || 'pistol:Pistol,magnum:Magnum,shotgun:Shotgun,auto:Automatic').split(','), n = +(b.getAttribute('data-n') || 0) % L.length, q = L[n].split(':'); b.setAttribute('data-n', n + 1); label(b, q[1]); for (var i = 0; i < (q[0] === 'auto' ? 6 : 1); i++) setTimeout(function () { link.try(q[0]) }, i * G.RAPID * 1000) }

  /* ---------- set up and calibration ---------- */
  var calOn = false, calEnd = null, close = function () { calOn = false; R.classList.remove('jss-cal', 'jss-chk'); P.classList.remove('on'); heat(null); if (calEnd) { var f = calEnd; calEnd = null; f() } };
  /* the Gun Kick button and the line under it, written in place: a button that is replaced between the pull and the release loses the press */
  var HELP = { refused: 'The browser blocked that press. Press Gun Kick once more.', none: 'No gun was picked. Plug in the gun\u2019s receiver, press Gun Kick again, then choose the gun in the browser\u2019s list. A mouse is easiest for that list.', busy: 'Another page or program is using the gun. Close it, then press Gun Kick again.', error: 'The gun could not be opened. Unplug its receiver, plug it in again, then press Gun Kick.' };
  function kickState() { var n = link ? link.guns.length : 0; if (link && link.opening && !n) return ['Connecting\u2026', '']; if (!n) return ['Connect An X-Gunner', lost ? 'The gun\u2019s file did not load. Check the internet connection, then press Gun Kick again.' : link && HELP[link.problem] || ''];
    return [S.kick ? 'On' : 'Off', link.alive ? HELP[link.problem] || '' : 'The receiver is connected, but the gun is not answering. Switch the gun on.'] }
  function kickRow() { rows(); var b = P.querySelector('[data-jg=kick] small'), n = P.querySelector('#jgN'); if (!b || !n) return; var t = kickState(); if (b.textContent !== t[0]) b.textContent = t[0]; if (n.textContent !== t[1]) n.textContent = t[1]; n.style.display = t[1] ? '' : 'none' }
  function kickPress() { return wantLink().then(function (l) { if (!l) return; if (l.guns.length) { S.kick = !S.kick; save(); l.set(S.kick); return } return l.connect().then(function (y) { if (y && !S.kick) { S.kick = true; save(); l.set(true) } }) }).then(kickRow) }
  /* is the gun still there? Asked while the panel is open, so switching it on or off shows by itself */
  var rowOn = function () { var b = D.querySelector('[data-jss-gun=kick]'); return !!b && b.getClientRects().length > 0 };
  setInterval(function () { var r = rowOn(); if (r && !link && fails < 3) wantLink().then(kickRow); /* loaded before the press, so the press itself opens the list */ if (link && link.guns.length && !calOn && (r || P.classList.contains('on'))) link.ask() }, 1200);
  var bt = function (id, t, sub, c) { return '<button data-jg="' + id + '"' + (c ? ' class="' + c + '"' : '') + '>' + t + (sub ? '<small>' + sub + '</small>' : '') + '</button>' };
  function panel() { calOn = false; R.classList.remove('jss-cal', 'jss-chk'); var k = navigator.serial && !H.ownKick ? bt('kick', 'Gun Kick', kickState()[0]) : '';
    P.innerHTML = '<h2>Light Gun</h2><p>The same set-up is used by every Jakey Snakey Studios shooter. Shoot a button, or use the mouse.</p><div class="jr">' + bt('mode', 'Light Gun Mode', S.on ? 'On' : 'Off') + bt('cal', 'Calibrate', S.cal ? 'Saved' : 'Not Done Yet') + bt('border', 'Screen Border', S.border ? 'On' : 'Off') + k + (S.cal ? bt('reset', 'Clear Calibration') : '') + bt('done', 'Done', '', 'go') + '</div>' + (k ? '<p id="jgN" role="status" style="margin:2.4vmin 0 0;min-height:2.8em"></p>' : ''); P.classList.add('on'); if (k) { wantLink().then(kickRow); kickRow() } }
  G.setup = function (after) { calEnd = after || null; panel() };
  var AT = [[.5, .5], [.1, .12], [.9, .12], [.9, .88], [.1, .88]], NAME = ['Middle', 'Top Left', 'Top Right', 'Bottom Right', 'Bottom Left'], got = [], shotT = 0, old = null;
  var MARK = '<svg viewBox="-50 -50 100 100"><circle r="47" fill="#f3f1ea"/><circle r="36" fill="#c33a22"/><circle r="24" fill="#f3f1ea"/><circle r="12" fill="#c33a22"/><path d="M-50 0h100M0-50v100" stroke="#0b0d11" stroke-width="1.6"/></svg>';
  G.calibrate = function (after) { if (after) calEnd = after; if (!S.on) G.set(true); old = S.cal; got = []; calOn = true; shotT = performance.now(); R.classList.add('jss-cal'); R.classList.remove('jss-chk'); P.classList.add('on'); marks() };
  function marks(msg) { var n = got.length; P.innerHTML = AT.map(function (a, i) { return '<div class="mk ' + (i === n ? 'now' : i < n ? 'ok' : '') + '" style="left:' + a[0] * 100 + '%;top:' + a[1] * 100 + '%">' + MARK + '</div>' }).join('') + got.map(function (g) { return '<div class="dot" style="left:' + g.x + 'px;top:' + g.y + 'px"></div>' }).join('') + '<div class="mid"><h2>Shoot The ' + NAME[n] + ' Mark</h2><p>' + (msg || 'Look down the gun\u2019s own sights, not at a crosshair. One shot each, from where you will stand. Esc stops.') + '</p></div>' }
  /* least squares for offset = a + b u + c v, over the five shots */
  function fit(k) { var A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0]; got.forEach(function (g) { var r = [1, g.u, g.v]; for (var i = 0; i < 3; i++) { b[i] += r[i] * g[k]; for (var j = 0; j < 3; j++) A[i][j] += r[i] * r[j] } }); for (var i = 0; i < 3; i++) { var p = i; for (var q = i + 1; q < 3; q++) if (Math.abs(A[q][i]) > Math.abs(A[p][i])) p = q; var t = A[i]; A[i] = A[p]; A[p] = t; t = b[i]; b[i] = b[p]; b[p] = t; if (Math.abs(A[i][i]) < 1e-9) return null; for (q = 0; q < 3; q++) if (q !== i) { var f = A[q][i] / A[i][i]; for (var j = i; j < 3; j++) A[q][j] -= f * A[i][j]; b[q] -= f * b[i] } } return b.map(function (v, i) { return v / A[i][i] }) }
  function calShot(e) { var now = performance.now(), x = e.jgRaw ? e.jgRaw[0] : e.clientX, y = e.jgRaw ? e.jgRaw[1] : e.clientY; if (now - shotT < 420) return; /* the gun's rapid fire, or the pull that opened this */ shotT = now;
    var a = AT[got.length], tx = a[0] * innerWidth, ty = a[1] * innerHeight, far = Math.hypot(tx - x, ty - y); if (rim(x, y) || far > innerHeight * .22) return marks('That one was too far from the mark. Shoot the ' + NAME[got.length].toLowerCase() + ' mark again.');
    var w = screen.width || innerWidth, h = screen.height || innerHeight; got.push({ x: x, y: y, u: e.screenX / w, v: e.screenY / h, dx: (tx - x) / w, dy: (ty - y) / h }); if (got.length < 5) return marks();
    var cx = fit('dx'), cy = fit('dy'); if (!cx || !cy) { got = []; return marks('Those shots could not be used. Once more, please.') }
    var worst = Math.max.apply(null, got.map(function (g) { return Math.hypot((cx[0] + cx[1] * g.u + cx[2] * g.v - g.dx) * w, (cy[0] + cy[1] * g.u + cy[2] * g.v - g.dy) * h) })); if (worst > innerHeight * .05) { got = []; return marks('The shots did not agree with each other. Stand still and shoot all five again.') }
    S.cal = cx.concat(cy); calOn = false; R.classList.add('jss-chk'); P.innerHTML = '<h2>Calibrated</h2><p>Move the gun: the crosshair should sit on your sights, in the middle and in the corners. Keep it, or shoot the marks again.</p><div class="jr">' + bt('keep', 'Keep It', '', 'go') + bt('again', 'Again') + bt('undo', 'Cancel') + '</div>'; pulled = null }
  P.addEventListener('pointerdown', function (e) { e.stopPropagation(); if (calOn && e.button === 0) { calShot(e); pulled = null } });
  ['pointerup', 'mousedown', 'mouseup'].forEach(function (t) { P.addEventListener(t, function (e) { e.stopPropagation() }) });
  P.addEventListener('click', function (e) { e.stopPropagation(); var b = e.target.closest && e.target.closest('[data-jg]'); if (!b || calOn) return; var k = b.getAttribute('data-jg');
    if (k === 'mode') { G.set(!S.on); panel() } else if (k === 'cal' || k === 'again') { if (k === 'again') S.cal = old; G.calibrate() } else if (k === 'border') { S.border = !S.border; save(); apply(); panel() } else if (k === 'reset') { S.cal = null; save(); panel() } else if (k === 'keep') { save(); close() } else if (k === 'undo') { S.cal = old; panel() } else if (k === 'done') close();
    else if (k === 'kick') kickPress() });
  window.addEventListener('keydown', function (e) { if (!P.classList.contains('on')) return; if (e.key === 'Escape') { e.preventDefault(); if (calOn || R.classList.contains('jss-chk')) { S.cal = old; panel() } else close() } if (e.key === 'Escape' || calOn) e.stopImmediatePropagation() }, true);
  /* the two settings buttons a game puts in its own menu */
  D.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-jss-gun]'); if (!b) return; var k = b.getAttribute('data-jss-gun'); if (k === 'mode') G.set(!S.on); else if (k === 'setup') G.setup(); else if (k === 'cal') G.calibrate(); else if (k === 'kick') kickPress(); else if (k === 'try') kickTry(b); else if (k === 'kickadd' && link) link.connect().then(kickRow) });
  G.state = S; G.open = function () { return P.classList.contains('on') }; window.JSSGun = G; apply();
})();
