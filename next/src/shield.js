// Bunker Zero shield: the energy barrier in front of the firing slit. Ported from Void Ace's ship shield (d_fx.js):
// a hit lights a hex-cell barrier with a hot spot, a ripple running out across the cells and a faint outline of the dome;
// when the shield is down, only scattered amber cells flicker (a broken barrier).
import { THREE, S, EYE } from './core.js';

const shMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
  uniforms: { a: { value: 0 }, col: { value: new THREE.Color(0.15, 0.55, 1.1) }, hit: { value: new THREE.Vector3(0, 0, -1) }, t: { value: 0 }, rim: { value: 0 }, brk: { value: 0 } },
  vertexShader: `varying vec3 vN,vV,vP;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);vP=normalize(position);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `varying vec3 vN,vV,vP;uniform float a,t,rim,brk;uniform vec3 col,hit;
  vec2 hx(vec2 p,out vec2 id){vec2 r=vec2(1.,1.732),hh=r*.5;vec2 q=mod(p,r)-hh,w=mod(p-hh,r)-hh;vec2 g=dot(q,q)<dot(w,w)?q:w;id=p-g;return g;}
  void main(){vec3 hn=normalize(hit);float h=max(dot(vP,hn),0.);float d=1.-h;float u=1.-a;
  vec2 id;vec2 g=hx(vec2(atan(vP.x,vP.z)*7.,asin(clamp(vP.y,-1.,1.))*7.),id);vec2 ag=abs(g);float hd=max(dot(ag,vec2(.5,.866)),ag.x);
  float edge=smoothstep(.36,.47,hd);float rnd=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);
  float r=u*1.25;float ring=smoothstep(.1,0.,abs(d-r))*smoothstep(1.5,.2,d);
  float wake=max(smoothstep(r+.05,r-.35,d)*smoothstep(1.45,.1,d),smoothstep(.6,.02,d)*a);
  float cells=(edge*1.5+.06)*wake*(.55+.45*rnd)*a;
  if(brk>.5){float on=step(.55,fract(rnd*7.+t*11.));cells*=on*1.6;ring*=.35;}
  float spot=pow(h,14.)*1.5;float f=pow(max(1.-abs(dot(vN,vV)),0.),3.);
  float v=(spot+ring*.8+cells*.8)*(.5+f*.7)*a+f*rim*a*a;
  /* keep the barrier to the front of the bunker and off the floor */
  v*=smoothstep(.25,-.2,vP.z)*smoothstep(-.55,-.3,vP.y);
  if(v<.004)discard;gl_FragColor=vec4(col*v*.55,1.);}`,
});

export const SHIELD_R = 7;
const SHB = [];
const COL = new THREE.Color(0.15, 0.55, 1.1), BRK = new THREE.Color(1.3, 0.45, 0.12);
const _d = new THREE.Vector3();
export function initShield() {
  const g = new THREE.SphereGeometry(SHIELD_R, 40, 24);
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(g, shMat()); m.position.set(0, EYE, 0); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; S.add(m); SHB.push({ m, t: 0 }) }
}
/* a bolt struck at world point p: flash the barrier where its line meets the dome */
export function shieldHit(p, broken, k = 1) {
  const e = SHB.reduce((a, b) => (b.t < a.t ? b : a));
  e.t = k; e.m.visible = true;
  const U = e.m.material.uniforms; U.col.value.copy(broken ? BRK : COL); U.brk.value = broken ? 1 : 0; U.rim.value = broken ? 0.1 : 0.22;
  U.hit.value.copy(_d.set(p.x, p.y - EYE, p.z).normalize());
}
export function stepShield(dt) {
  for (const e of SHB) { if (e.t <= 0) continue; e.t -= dt * 2.2; const U = e.m.material.uniforms; U.t.value += dt;
    if (e.t <= 0) { e.t = 0; e.m.visible = false } else U.a.value = e.t }
}
/* loading warm-up: draw the barrier once so its shader is ready */
export function warmShield(on) { for (const e of SHB) e.m.visible = on }
