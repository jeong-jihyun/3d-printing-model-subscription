import * as T from 'three';
import type { Mesh } from '../mesh/build';
import { dispose, printed, renderer, studio } from './look';

export type Mode = '모양' | '치수' | '층' | '비교';
interface Show { mesh: Mesh; color: string; mode: Mode; old?: Mesh | null; bed: [number, number, number]; flat?: boolean }

/** 상세·추가 화면의 돌려 보는 3D. 바뀔 때만 다시 그려 배터리를 아낀다 */
export class Viewer {
  private r = renderer(); private cam = new T.PerspectiveCamera(26, 1, 1, 6000); private scene = new T.Scene(); private clip = new T.Plane(new T.Vector3(0, -1, 0), 1e6);
  private th = 0.55; private ph = 0.3; private zoom = 1; private s: Show | null = null; private h = 1; private ro: ResizeObserver; private raf = 0; private pts = new Map<number, [number, number]>(); private gap = 0;
  constructor(private host: HTMLElement, private labels: HTMLElement[]) {
    const c = this.r.domElement; c.setAttribute('role', 'img'); c.setAttribute('aria-label', '3D 모델. 끌면 돌아가요'); host.prepend(c);
    c.onpointerdown = e => { this.pts.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => {
      const p = this.pts.get(e.pointerId); if (!p) return;
      if (this.pts.size === 1) { this.th -= (e.clientX - p[0]) * 0.011; this.ph = Math.min(1.5, Math.max(-0.1, this.ph + (e.clientY - p[1]) * 0.009)); }
      this.pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pts.size === 2) { const [a, b] = [...this.pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.gap) this.setZoom(this.zoom * (this.gap / g)); this.gap = g; }
      this.draw();
    };
    c.onpointerup = c.onpointercancel = e => { this.pts.delete(e.pointerId); this.gap = 0; };
    c.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); this.setZoom(this.zoom * (1 + e.deltaY * 0.002)); }, { passive: false });
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host);
  }
  private setZoom(z: number) { this.zoom = Math.min(2.4, Math.max(0.3, z)); this.draw(); }
  zoomBy(k: number) { this.setZoom(this.zoom * k); }
  view(v: '앞' | '옆' | '위' | '처음') { [this.th, this.ph] = { 앞: [0, 0.02], 옆: [Math.PI / 2, 0.02], 위: [0, 1.5], 처음: [0.55, 0.3] }[v] as [number, number]; this.zoom = 1; this.draw(); }
  show(s: Show) {
    const first = !this.s || this.s.mesh !== s.mesh, was = this.s?.mode; this.s = s; dispose(this.scene);
    const d = Math.hypot(...s.mesh.stat.size), sc = (this.scene = studio(d)); this.clip.constant = 1e6; this.h = s.mesh.stat.size[2];
    if (s.mode === '치수' || s.mode === '층') {
      const [w, l] = s.bed, plate = new T.Mesh(new T.BoxGeometry(w, 3, l), new T.MeshStandardMaterial({ color: '#2B2F3A', roughness: 0.72 })); plate.position.y = -1.56; plate.receiveShadow = true; sc.add(plate);
      const p: number[] = []; for (let x = -w / 2 + 10; x < w / 2; x += 20) p.push(x, 0, -l / 2, x, 0, l / 2); for (let z = -l / 2 + 10; z < l / 2; z += 20) p.push(-w / 2, 0, z, w / 2, 0, z);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const li = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#5F6E9C' })); li.position.y = -0.03; sc.add(li);
    }
    if (s.mode === '비교' && s.old) { sc.add(printed(this.r, s.old, '#F08D7C')); sc.add(printed(this.r, { ...s.mesh, col: undefined }, '#2F62F0', { transparent: true, opacity: 0.33, depthWrite: false })); }
    else {
      const m = printed(this.r, s.mesh, s.color, { clippingPlanes: [this.clip], clipShadows: true });
      if (s.flat && s.mode === '모양') { m.rotation.x = Math.PI / 2 - 0.12; this.h = s.mesh.stat.size[1]; m.position.set(0, this.h / 2, -s.mesh.stat.size[2] * 0.4); }
      sc.add(m);
    }
    if (first || was !== s.mode) { const flat = s.flat && s.mode === '모양'; this.th = flat ? -0.35 : 0.55; this.ph = flat ? 0.12 : s.flat || s.mode === '치수' || s.mode === '층' ? 0.5 : 0.3; this.zoom = 1; }
    this.size();
  }
  /** 바닥에서 y mm까지만 보여 준다 */
  cut(y: number) { this.clip.constant = y >= (this.s?.mesh.stat.size[2] ?? 0) - 1e-3 ? 1e6 : y; this.draw(); }
  private size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.r.setPixelRatio(Math.min(2, devicePixelRatio)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.draw(); }
  private draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.render(); }); }
  private render() {
    const s = this.s; if (!s) return; const [x, y, z] = s.mesh.stat.size, r = Math.hypot(x, y, z) * 2.35 * this.zoom * Math.max(1, 1.15 / this.cam.aspect), cy = this.h * 0.47;
    this.cam.near = r / 60; this.cam.far = r * 12; this.cam.position.set(r * Math.sin(this.th) * Math.cos(this.ph), cy + r * Math.sin(this.ph), r * Math.cos(this.th) * Math.cos(this.ph)); this.cam.lookAt(0, cy, 0); this.cam.updateProjectionMatrix();
    this.r.render(this.scene, this.cam);
    const W = this.host.clientWidth, H = this.host.clientHeight;
    [[0, 0, y / 2, x], [x / 2, 0, 0, y], [-x / 2, z * 0.6, -y / 2, z]].forEach((a, i) => {
      const e = this.labels[i]; if (!e) return; e.hidden = s.mode !== '치수'; if (e.hidden) return;
      const p = new T.Vector3(a[0] * 1.05, a[1], a[2] * 1.05).project(this.cam); e.textContent = ['가로 ', '세로 ', '높이 '][i] + a[3].toFixed(1); const w = e.offsetWidth;
      e.style.transform = `translate(${Math.min(W - w - 8, Math.max(8, ((p.x + 1) / 2) * W - (i === 2 ? w + 10 : w / 2)))}px,${Math.min(H - 90, Math.max(8, ((1 - p.y) / 2) * H + (i < 2 ? 12 : -12)))}px)`;
    });
  }
  destroy() { cancelAnimationFrame(this.raf); this.ro.disconnect(); dispose(this.scene); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
}

/** 목록에 쓸 작은 그림을 한 장 찍는다 */
export function snapshot(q: Mesh, color = '#2450D2'): string {
  const r = renderer(), d = Math.hypot(...q.stat.size), s = studio(d); s.background = new T.Color('#E6ECFC'); s.add(printed(r, q, color));
  const c = new T.PerspectiveCamera(22, 8 / 7, d / 20, d * 20), k = d * 2.6, h = q.stat.size[2]; c.position.set(k * 0.46, h * 0.47 + k * 0.33, k * 0.82); c.lookAt(0, h * 0.47, 0);
  r.setPixelRatio(1); r.setSize(480, 420, false); r.render(s, c); const u = r.domElement.toDataURL('image/webp', 0.85); dispose(s); r.dispose(); r.forceContextLoss(); return u;
}
