import * as T from 'three';
import { PATH_A, PATH_N } from '../mesh/build';
import type { Loaded } from '../mesh/client';
import { dispose, printed, renderer, studio, studioEnv } from './look';
import spec from './printer.json';

type Part = 'head' | 'gantry' | 'bed' | 'frame';
const LOOK: Record<string, [string, number, number]> = {
  plastic: ['#23262E', 0.44, 0], frame: ['#262A34', 0.34, 0.6], alu: ['#D5D9E2', 0.27, 1], steel: ['#B4B9C4', 0.2, 1], brass: ['#D8A748', 0.22, 1], sock: ['#3565E4', 0.55, 0],
  pei: ['#1A1C21', 0.62, 0.1], belt: ['#121318', 0.8, 0], accent: ['#EE7A66', 0.42, 0], ptfe: ['#F2F4F8', 0.35, 0], fil: ['#3565E4', 0.3, 0], lab: ['#E6E9F0', 0.45, 0],
};
let raw: Promise<ArrayBuffer> | null = null;
export const loadPrinter = () => (raw ??= fetch('/printer.bin').then(r => { if (!r.ok) throw new Error('printer'); return r.arrayBuffer(); }).catch(e => { raw = null; throw e; }));

/** 프린터 부품: 위치(0.02mm 단위) · 면 방향 · 미리 구운 그늘 · 재질별 묶음 */
function parts(r: T.WebGLRenderer, buf: ArrayBuffer, model: { value: number }) {
  const mats = spec.mats.map(n => {
    const [color, roughness, metalness] = LOOK[n], m = new T.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, envMap: studioEnv(r), envMapIntensity: n === 'pei' ? 0.5 : 1.05, side: T.DoubleSide });
    if (n === 'pei') {
      m.onBeforeCompile = h => {
        h.uniforms.uB = model; h.vertexShader = 'varying vec3 vF;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=position;');
        h.fragmentShader = `varying vec3 vF;uniform float uB;float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}\n` + h.fragmentShader
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec2 q=vF.xz*1.1;float fk=1.-smoothstep(.35,1.1,length(fwidth(q)));vec3 g=vec3(ns(q+vec2(.4,0.))-ns(q-vec2(.4,0.)),0.,ns(q+vec2(0.,.4))-ns(q-vec2(0.,.4)));normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*.55*fk);`)
          .replace('#include <color_fragment>', `#include <color_fragment>
vec2 ce=abs(fract(vF.xz/20.)-.5);float gl=1.-smoothstep(.0,.012+fwidth(vF.x/20.),.5-max(ce.x,ce.y));diffuseColor.rgb+=gl*.022;float dd=length(vF.xz);diffuseColor.rgb*=1.-.72*(1.-smoothstep(uB*.85,uB*1.75,dd));`);
      };
      m.customProgramCacheKey = () => 'pei';
    }
    return m;
  });
  const out = {} as Record<Part, T.Mesh>;
  for (const [n, p] of Object.entries(spec.parts) as [Part, { v: number; i: number; o: number; g: number[] }][]) {
    const at = new Int16Array(buf.slice(p.o, p.o + p.v * 6)), nb = new Int8Array(buf, p.o + p.v * 6, p.v * 4), ab = new Uint8Array(buf, p.o + p.v * 6, p.v * 4), idx = new Uint32Array(buf.slice(p.o + p.v * 10, p.o + p.v * 10 + p.i * 4));
    const pos = new Float32Array(p.v * 3), nor = new Float32Array(p.v * 3), col = new Float32Array(p.v * 3);
    for (let i = 0; i < p.v; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = at[i * 3 + k] / 50; nor[i * 3 + k] = nb[i * 4 + k] / 127; col[i * 3 + k] = 0.18 + 0.82 * Math.min(1, (ab[i * 4 + 3] / 255) * 1.45); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(idx, 1));
    let o = 0; p.g.forEach((k, i) => { if (k) g.addGroup(o, k, i); o += k; });
    const m = new T.Mesh(g, mats); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; out[n] = m;
  }
  return out;
}

/** 홈 장면: 노즐은 좌우, 베드는 앞뒤로 움직이며 모델을 한 층씩 쌓는다 */
export class Hero {
  private r = renderer(true); private cam = new T.PerspectiveCamera(24, 1, 10, 4000); private scene: T.Scene; private p: Record<Part, T.Mesh>; private job = new T.Group(); private clip = new T.Plane(new T.Vector3(0, -1, 0), 0);
  private trail: T.InstancedMesh; private o = new T.Object3D(); private ro: ResizeObserver; private raf = 0; private last = 0; private wide = false; private drag = false; private x0 = 0; private vel = 0;
  private az = 0.36; private t = 0; private a = 0; private pr = 0.45; private hold = 0; private level = 0; private ms = 20; private n = 0; private on = true; private seen = true; private io: IntersectionObserver; private vis = () => this.kick();
  constructor(private host: HTMLElement, buf: ArrayBuffer, private q: Loaded, color: string, private still: boolean) {
    this.scene = studio(190, 0); const [w, l] = q.stat.size; this.p = parts(this.r, buf, { value: Math.min(w, l) * 0.42 });
    this.job.add(this.p.bed, printed(this.r, q, color, { clippingPlanes: [this.clip], clipShadows: true })); this.scene.add(this.job, this.p.head, this.p.gantry, this.p.frame);
    this.trail = new T.InstancedMesh(new T.SphereGeometry(0.75, 10, 8), new T.MeshStandardMaterial({ color, roughness: 0.18, emissive: color, emissiveIntensity: 0.25, envMap: studioEnv(this.r) }), 40); this.trail.frustumCulled = false; this.job.add(this.trail);
    const c = this.r.domElement; c.setAttribute('aria-hidden', 'true'); host.append(c);
    c.onpointerdown = e => { this.drag = true; this.x0 = e.clientX; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { if (!this.drag) return; this.vel = -(e.clientX - this.x0) * 0.007; this.az += this.vel; this.x0 = e.clientX; if (!this.raf) this.draw(); };
    c.onpointerup = c.onpointercancel = () => { this.drag = false; if (!this.raf) this.vel = 0; };
    if (still) this.pr = 0.62;
    this.ro = new ResizeObserver(() => { this.size(); if (!this.raf) this.draw(); }); this.ro.observe(host);
    this.io = new IntersectionObserver(e => { this.seen = e[0].isIntersecting; this.kick(); }); this.io.observe(host); document.addEventListener('visibilitychange', this.vis);
    this.size(); this.draw(); this.kick();
  }
  play(on: boolean) { this.on = on; this.kick(); }
  private kick() { if (this.raf || !this.on || this.still || !this.seen || document.hidden) return; this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  private tick = (now: number) => {
    if (!this.on || !this.seen || document.hidden) { this.raf = 0; return; }
    this.raf = requestAnimationFrame(this.tick); const gap = now - this.last; if (gap < 15) return; this.last = now; const dt = Math.min(0.06, gap / 1000);
    this.ms = this.ms * 0.96 + gap * 0.04;
    if (++this.n > 70 && this.ms > 30 && this.level < 2) { // 느린 기기에서는 그림자와 선명도를 한 단계씩 낮춘다
      this.level++; this.n = 0; let k = 0; this.scene.traverse(o => { const li = o as T.DirectionalLight; if (li.isDirectionalLight && li.castShadow && k++ > 0) li.castShadow = false; }); this.size();
    }
    this.t += dt; if (!this.drag) { this.az += this.vel; this.vel *= 0.94; }
    if (this.hold) { this.hold += dt; if (this.hold > 6) { this.hold = 0; this.pr = 0.03; } }
    else { this.a += dt * 1.9; this.pr += dt / 30; if (this.pr >= 1) { this.pr = 1; this.hold = 0.001; } }
    this.draw();
  };
  private radius(y: number, a: number) {
    const s = Math.max(0, Math.min(PATH_N - 1, Math.floor((y / this.q.stat.size[2]) * PATH_N))) * PATH_A, f = ((((a / 2 / Math.PI) % 1) + 1) % 1) * PATH_A, i = Math.floor(f) % PATH_A, k = f % 1;
    return Math.max(0, this.q.path[s + i] * (1 - k) + this.q.path[s + ((i + 1) % PATH_A)] * k - 1);
  }
  private size() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.wide = w > 560;
    this.r.setPixelRatio(Math.min([2, 1.5, 1][this.level], devicePixelRatio)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.setViewOffset(w, h, this.wide ? -w * 0.22 : 0, this.wide ? 0 : h * 0.2, w, h); this.cam.updateProjectionMatrix();
  }
  private draw() {
    const H = this.q.stat.size[2], y = Math.max(0.8, this.pr * H), e = this.hold ? 1 - (1 - Math.min(1, this.hold / 1.6)) ** 3 : 0, up = e * 46; this.clip.constant = this.pr >= 1 ? 1e5 : y;
    const at = (a: number) => { const r = this.radius(y - 0.3, a); return [r * Math.cos(a), r * Math.sin(a)]; }, [x, z] = at(this.a);
    this.p.head.position.set(x * (1 - e) - 70 * e, y + up + 0.3, 0); this.p.gantry.position.set(0, y + up + 0.3, 0); this.job.position.z = -z * (1 - e) + 34 * e;
    for (let i = 0; i < 40; i++) { const [a, b] = at(this.a - i * 0.028); this.o.position.set(a, y - 0.3, b); this.o.scale.setScalar(this.hold ? 0.001 : 1 - i / 60); this.o.updateMatrix(); this.trail.setMatrixAt(i, this.o.matrix); } this.trail.instanceMatrix.needsUpdate = true;
    this.az = Math.max(-1.15, Math.min(1.15, this.az)); const az = this.az + Math.sin(this.t * 0.4) * 0.1, ph = 0.27 + Math.sin(this.t * 0.31) * 0.04, big = Math.max(1, Math.hypot(...this.q.stat.size) / 185), r = (this.wide ? 640 : 830) * big, ty = this.wide ? 44 + y * 0.46 : 14 + y * 0.36;
    this.cam.far = r * 5; this.cam.position.set(r * Math.sin(az) * Math.cos(ph), ty + r * Math.sin(ph), r * Math.cos(az) * Math.cos(ph)); this.cam.lookAt(0, ty, 0); this.r.render(this.scene, this.cam);
  }
  destroy() { cancelAnimationFrame(this.raf); this.raf = 0; this.on = false; this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.vis); dispose(this.scene); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
  /** 점검용: 정해진 순간을 그린다 */
  pose(pr: number, az: number, hold: number, t: number, a: number) { Object.assign(this, { pr, az, hold, t, a }); this.draw(); }
}
