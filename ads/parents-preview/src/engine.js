// A small renderer made for this film. Every frame is the average of many quick
// pictures, each with the lamp, the sky light, the lens and the clock moved a
// little. The average has soft shadows, soft corners, focus blur and motion blur.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };

export const lin = (hex) => new THREE.Color(hex); // three turns sRGB hex into linear light
const shared = {
  keyMap: { value: null }, domeMap: { value: null }, keyM: { value: new THREE.Matrix4() }, domeM: { value: new THREE.Matrix4() },
  keyL: { value: new THREE.Vector3() }, domeL: { value: new THREE.Vector3() }, keyC: { value: new THREE.Color() }, skyC: { value: new THREE.Color() },
  bounceC: { value: new THREE.Color() }, bgTop: { value: new THREE.Color() }, bgLow: { value: new THREE.Color() }, fog: { value: new THREE.Vector2(60, 110) },
  size: { value: new THREE.Vector2(1, 1) }, texel: { value: 0.02 }, spot: { value: new THREE.Vector4(0, 0, 0, 0) },
};
const vertex = /* glsl */`varying vec3 vN,vW;varying vec2 vUv;void main(){vUv=uv;vN=normalize(mat3(transpose(inverse(modelMatrix)))*normal);vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const fragment = /* glsl */`
precision highp float; precision highp sampler2DShadow;
uniform vec3 color,keyL,domeL,keyC,skyC,bounceC,bgTop,bgLow; uniform float gloss,glow,alpha,floorish,rim,texel,hasMap; uniform vec2 fog,size; uniform vec4 spot;
uniform mat4 keyM,domeM; uniform sampler2DShadow keyMap,domeMap; uniform sampler2D map; varying vec3 vN,vW; varying vec2 vUv;
float look(sampler2DShadow m,mat4 M,vec3 p){vec3 q=(M*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.; return texture(m,q-vec3(0,0,.0006));}
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing)N=-N; vec3 V=normalize(cameraPosition-vW);
  vec3 base=color; if(hasMap>.5){vec4 t=texture2D(map,vUv); base=mix(base,t.rgb/max(t.a,.001),t.a);}
  float kd=max(dot(N,keyL),0.),dd=max(dot(N,domeL),0.);
  float ks=kd>0.?look(keyMap,keyM,vW+N*texel*2.2):0., ds=dd>0.?look(domeMap,domeM,vW+N*texel*2.6):0.;
  float pool=1.; if(spot.w>0.){float d=distance(vW.xz,spot.xz); pool=mix(1.,smoothstep(spot.y*1.25,spot.y*.35,d),spot.w);}
  vec3 light=keyC*(ks*kd*pool)+skyC*(1.72*dd*ds)+bounceC*(.55-.45*N.y);
  vec3 H=normalize(keyL+V); float f=pow(1.-max(dot(N,V),0.),4.);
  float s=pow(max(dot(N,H),0.),mix(12.,140.,gloss))*mix(.05,.75,gloss)*ks*pool;
  vec3 R=reflect(-V,N); float box=smoothstep(.35,.8,R.y)*smoothstep(.95,.3,abs(R.x+.25));
  vec3 c=base*light+keyC*s+skyC*(box*.10*gloss+f*mix(.10,.35,gloss)*(.4+.6*max(R.y,0.)))*ds*.9+skyC*f*rim;
  c=mix(c,base,glow);
  if(floorish>.5){float d=distance(vW.xz,vec2(0.)); vec2 uv=gl_FragCoord.xy/size; c=mix(c,mix(bgLow,bgTop,smoothstep(.25,1.,uv.y)),smoothstep(fog.x,fog.y,d));}
  gl_FragColor=vec4(c,alpha);
}`;
/** paint({color, gloss, glow, map, alpha}) makes a surface. */
export function paint({ color = '#ffffff', gloss = 0.35, glow = 0, map = null, alpha = 1, floorish = 0, rim = 0, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, transparent: alpha < 1, depthWrite: alpha >= 1, side, uniforms: {
    ...shared, color: { value: lin(color) }, gloss: { value: gloss }, glow: { value: glow }, alpha: { value: alpha }, floorish: { value: floorish }, rim: { value: rim }, map: { value: map }, hasMap: { value: map ? 1 : 0 } } });
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Film {
  constructor(canvas, W, H, samples) {
    this.W = W; this.H = H; this.samples = samples;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.getContext().getExtension('EXT_float_blend');
    const depth = (S) => { const t = new THREE.WebGLRenderTarget(S, S, { depthTexture: new THREE.DepthTexture(S, S, THREE.UnsignedIntType) }); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; };
    this.S = 1024; this.key = depth(this.S); this.dome = depth(this.S);
    const half = (o) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.one = half({ depthBuffer: true }); this.sum = half(); const small = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, depthBuffer: false };
    this.b1 = new THREE.WebGLRenderTarget(W >> 3, H >> 3, small); this.b2 = new THREE.WebGLRenderTarget(W >> 3, H >> 3, small);
    this.lamp = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 160); this.lamp.layers.set(1);
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.eye = new THREE.PerspectiveCamera(26, W / H, 1, 400); this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pass = (frag, u, o = {}) => { const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag, ...o }); const s = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); s.m = m; return s; };
    this.bg = pass('uniform vec3 bgTop,bgLow;varying vec2 v;void main(){gl_FragColor=vec4(mix(bgLow,bgTop,smoothstep(.25,1.,v.y)),1.);}', { bgTop: shared.bgTop, bgLow: shared.bgLow });
    this.add = pass('uniform sampler2D a;uniform float w;varying vec2 v;void main(){gl_FragColor=vec4(texture2D(a,v).rgb*w,1.);}', { a: { value: null }, w: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.blur = pass('uniform sampler2D a;uniform vec2 d;uniform float cut;varying vec2 v;void main(){vec3 c=vec3(0.);float n=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);vec3 t=texture2D(a,v+d*float(i)).rgb;c+=max(t-cut,0.)*w;n+=w;}gl_FragColor=vec4(c/n,1.);}', { a: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.end = pass(`uniform sampler2D a,b;uniform float seed,fade,vig;uniform vec3 fadeC;varying vec2 v;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
      vec3 curve(vec3 x){x*=1.1;return mix(x,1.-exp(-(x-.84)/.16)*.16,step(.84,x));}
      void main(){vec3 c=texture2D(a,v).rgb+texture2D(b,v).rgb*.55;vec2 q=v-.5;c*=1.-vig*dot(q,q)*1.1;c=curve(c);c=mix(c,fadeC,fade);
      c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy)-.5)*.014;gl_FragColor=vec4(c,1.);}`, { a: { value: null }, b: { value: null }, seed: { value: 0 }, fade: { value: 0 }, vig: { value: 0.35 }, fadeC: { value: new THREE.Color(0, 0, 0) } });
    shared.keyMap.value = this.key.depthTexture; shared.domeMap.value = this.dome.depthTexture; shared.size.value.set(W, H);
  }
  /** at(time, u) moves the world to that time and returns {scene, cam:{pos,look,fov,blur}, env}. u in 0..1 is this sample's place in the average. */
  frame(t, at, fps = 24, shutter = 0.45) {
    const { r, samples: N } = this; r.setRenderTarget(this.sum); r.setClearColor(0, 0); r.clear(); let env;
    for (let s = 0; s < N; s += 1) {
      const w = at(t + ((s + 0.5) / N - 0.5) * (shutter / fps), (halton(s + 1, 2) + 0.5 / N) % 1); env = w.env; const { cam, scene } = w;
      shared.bgTop.value.copy(env.top); shared.bgLow.value.copy(env.low); shared.keyC.value.copy(env.key); shared.skyC.value.copy(env.sky); shared.bounceC.value.copy(env.bounce); shared.fog.value.set(...env.fog); shared.spot.value.set(...(env.spot ?? [0, 1, 0, 0]));
      const a = halton(s + 1, 2), b = halton(s + 1, 3), c = halton(s + 1, 5), e = halton(s + 1, 7);
      const kd = new THREE.Vector3(...env.sun).normalize(); const side = new THREE.Vector3(0, 1, 0).cross(kd).normalize(), up = kd.clone().cross(side); const rad = Math.sqrt(a) * env.soft, an = b * 6.2832;
      kd.addScaledVector(side, Math.cos(an) * rad).addScaledVector(up, Math.sin(an) * rad).normalize();
      const y = 0.3 + 0.7 * ((s + 0.5) / N), q = Math.sqrt(1 - y * y), ph = s * 2.39996; const dd = new THREE.Vector3(q * Math.cos(ph), y, q * Math.sin(ph));
      scene.updateMatrixWorld(true); shared.texel.value = (env.reach * 2) / this.S;
      for (const [dir, rt, M, L] of [[kd, this.key, shared.keyM, shared.keyL], [dd, this.dome, shared.domeM, shared.domeL]]) {
        const l = this.lamp; l.left = l.bottom = -env.reach; l.right = l.top = env.reach; l.near = 1; l.far = 160; l.updateProjectionMatrix(); l.position.set(...env.focus).addScaledVector(dir, 80); l.up.set(0, 1, 0.001); l.lookAt(...env.focus); l.updateMatrixWorld();
        M.value.multiplyMatrices(l.projectionMatrix, l.matrixWorldInverse); L.value.copy(dir); scene.overrideMaterial = this.depthMat; r.setRenderTarget(rt); r.clear(); r.render(scene, l); scene.overrideMaterial = null;
      }
      const v = this.eye; v.fov = cam.fov ?? 26; v.up.set(cam.roll ?? 0, 1, 0); v.position.set(...cam.pos); v.lookAt(...cam.look); v.updateMatrixWorld();
      const focus = cam.focus ?? v.position.distanceTo(new THREE.Vector3(...cam.look)); const lens = (cam.blur ?? 0) * Math.sqrt(e), la = 6.2832 * c; const ox = Math.cos(la) * lens, oy = Math.sin(la) * lens; const right = new THREE.Vector3().setFromMatrixColumn(v.matrixWorld, 0), upv = new THREE.Vector3().setFromMatrixColumn(v.matrixWorld, 1);
      v.position.addScaledVector(right, ox).addScaledVector(upv, oy); v.updateMatrixWorld(); v.updateProjectionMatrix();
      const p = v.projectionMatrix.elements; p[8] += ox / (focus * Math.tan(v.fov * Math.PI / 360) * v.aspect) * -1; p[9] += oy / (focus * Math.tan(v.fov * Math.PI / 360)) * -1; p[8] += ((s + 0.5) / N - 0.5) * 2.2 / this.W; p[9] += (b - 0.5) * 2.2 / this.H; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
      r.setRenderTarget(this.one); r.clear(); r.render(this.bg, this.quadCam); r.render(scene, v);
      this.add.m.uniforms.a.value = this.one.texture; this.add.m.uniforms.w.value = 1 / N; r.setRenderTarget(this.sum); r.render(this.add, this.quadCam);
    }
    const B = this.blur.m.uniforms; B.a.value = this.sum.texture; B.cut.value = 0.86; B.d.value.set(1.6 / (this.W >> 3), 0); r.setRenderTarget(this.b1); r.render(this.blur, this.quadCam); B.a.value = this.b1.texture; B.cut.value = 0; B.d.value.set(0, 1.6 / (this.H >> 3)); r.setRenderTarget(this.b2); r.render(this.blur, this.quadCam);
    const E = this.end.m.uniforms; E.a.value = this.sum.texture; E.b.value = this.b2.texture; E.seed.value = (t * 7.13) % 10; E.fade.value = env.fade ?? 0; E.fadeC.value.copy(env.fadeC ?? new THREE.Color(0, 0, 0)); E.vig.value = env.vig ?? 0.3; r.setRenderTarget(null); r.render(this.end, this.quadCam);
  }
}
