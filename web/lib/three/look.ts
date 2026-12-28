import * as T from 'three';
import type { Mesh } from '../mesh/build';

export function renderer(high = false) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !high, powerPreference: high ? 'high-performance' : 'default' });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.localClippingEnabled = true;
  return r;
}

const ENV = new WeakMap<T.WebGLRenderer, T.Texture>();
/** 사진 스튜디오 조명판이 비치는 반사 */
export function studioEnv(r: T.WebGLRenderer) {
  const hit = ENV.get(r); if (hit) return hit;
  const s = new T.Scene();
  s.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, vertexShader: 'varying float y;void main(){y=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(mix(mix(vec3(.10,.13,.24),vec3(.34,.42,.70),smoothstep(-.6,.1,y)),vec3(.62,.70,.95),smoothstep(0.,.9,y)),1.);}',
  })));
  const panel = (w: number, h: number, x: number, y: number, z: number, c: string, k: number) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(16, 12, -14, 16, 12, '#FFFFFF', 9); panel(8, 16, 20, 7, 5, '#CFDCFF', 4.5); panel(18, 5, 3, 15, -17, '#FFF3EA', 7); panel(3, 18, -20, 4, -4, '#FFFFFF', 5);
  const g = new T.PMREMGenerator(r), t = g.fromScene(s, 0.02).texture; g.dispose(); ENV.set(r, t); return t;
}

/** 출력물 표면: 옆면에는 쌓인 층 결, 윗면에는 채운 줄이 보이게 면 방향을 살짝 흔든다 */
function layers(m: T.MeshStandardMaterial, pitch: number) {
  m.onBeforeCompile = h => {
    h.uniforms.uL = { value: pitch };
    h.vertexShader = 'varying vec3 vF,vU,vD,vO;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=position;vO=normal;vU=normalize(normalMatrix*vec3(0.,1.,0.));vD=normalize(normalMatrix*vec3(.707,0.,.707));');
    h.fragmentShader = 'varying vec3 vF,vU,vD,vO;uniform float uL;\n' + h.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float up=smoothstep(.86,.97,abs(normalize(vO).y));float f=mix(vF.y,(vF.x+vF.z)*.707,step(.5,up))/uL;float w=fwidth(f);
float n1=fract(sin(floor(f)*91.7)*4375.5);float k=1.-smoothstep(.22,.62,w);float t=fract(f)*2.-1.;
normal=normalize(normal+(up>.5?vD:vU)*(t*t*t*.55+t*.16)*(.75+.5*n1)*k);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor+=.05*sin(vF.y*1.7+vF.x*.13);');
  };
  m.customProgramCacheKey = () => 'layers';
  return m;
}

export function geometry(q: Mesh) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(q.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(q.nor, 3));
  if (q.col) g.setAttribute('color', new T.BufferAttribute(q.col, 3));
  return g;
}
export function printed(r: T.WebGLRenderer, q: Mesh, color: string, o: T.MeshStandardMaterialParameters = {}) {
  const m = layers(new T.MeshStandardMaterial({ color: q.col ? '#ffffff' : color, vertexColors: !!q.col, roughness: 0.4, envMap: studioEnv(r), envMapIntensity: 0.62, side: T.DoubleSide, ...o }), Math.max(0.45, Math.max(...q.stat.size) / 150));
  const x = new T.Mesh(geometry(q), m); x.castShadow = x.receiveShadow = !o.transparent; return x;
}

/** 조명 세 개와 바닥 그림자 */
export function studio(size: number, floor = 0.24) {
  const s = new T.Scene();
  const lamp = (x: number, y: number, z: number, c: string, k: number, soft = 0) => {
    const l = new T.DirectionalLight(c, k * Math.PI); l.position.set(x * size, y * size, z * size); s.add(l); if (!soft) return;
    l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = soft; l.shadow.bias = -0.0004; l.shadow.normalBias = size * 0.004;
    const c2 = l.shadow.camera; c2.left = c2.bottom = -size * 1.25; c2.right = c2.top = size * 1.25; c2.near = size * 0.2; c2.far = size * 6;
  };
  lamp(-1.2, 2.2, 1.5, '#FFFFFF', 1.25, 4); lamp(0.3, 2.6, 0.7, '#EAF0FF', 0.55, 6); lamp(1.6, 0.9, -0.9, '#FFF1E6', 0.5);
  if (floor) { const g = new T.Mesh(new T.PlaneGeometry(size * 12, size * 12), new T.ShadowMaterial({ color: '#1B2C66', opacity: floor })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g); }
  return s;
}
export function dispose(s: T.Object3D) {
  s.traverse(o => { const m = o as T.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach(x => x.dispose()); (o as T.DirectionalLight).shadow?.dispose?.(); });
}
