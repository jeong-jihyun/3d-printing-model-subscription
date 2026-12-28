import type { MeshStat } from '../types';

export interface Mesh { pos: Float32Array; nor: Float32Array; col?: Float32Array; stat: MeshStat }

/** 같은 자리의 꼭짓점을 하나로 묶는다(정수 격자 해시) */
export function weld(p: ArrayLike<number>, tol: number) {
  const n = p.length / 3, ids = new Uint32Array(n);
  let cap = 1; while (cap < n * 2) cap <<= 1;
  const slot = new Int32Array(cap).fill(-1), gx = new Float64Array(n), gy = new Float64Array(n), gz = new Float64Array(n);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.round(p[i * 3] / tol), y = Math.round(p[i * 3 + 1] / tol), z = Math.round(p[i * 3 + 2] / tol);
    let h = (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(z | 0, 83492791)) >>> 0;
    h = (h ^ (h >>> 15)) & (cap - 1);
    for (;;) {
      const s = slot[h];
      if (s < 0) { slot[h] = count; gx[count] = x; gy[count] = y; gz[count] = z; ids[i] = count++; break; }
      if (gx[s] === x && gy[s] === y && gz[s] === z) { ids[i] = s; break; }
      h = (h + 1) & (cap - 1);
    }
  }
  return { ids, count };
}

/** 삼각형 둘이 맞닿지 않은 모서리 수. 0이면 구멍 없이 닫힌 모양 */
export function openEdges(ids: Uint32Array, count: number): number {
  let cap = 1; while (cap < ids.length * 2) cap <<= 1;
  const key = new Float64Array(cap).fill(-1), odd = new Uint8Array(cap);
  let open = 0;
  for (let t = 0; t < ids.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = ids[t + e], b = ids[t + ((e + 1) % 3)];
    if (a === b) continue;
    const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * count + hi;
    let h = (Math.imul(lo, 2654435761) ^ Math.imul(hi, 1597334677)) >>> 0; h = (h ^ (h >>> 13)) & (cap - 1);
    while (key[h] !== -1 && key[h] !== k) h = (h + 1) & (cap - 1);
    key[h] = k; odd[h] ^= 1; open += odd[h] ? 1 : -1;
  }
  return open;
}

/** 삼각형 목록 → 바닥 가운데로 옮기고, 부드러운 면 방향·크기·부피·겉넓이를 구한다. y가 위쪽 */
export function build(src: ArrayLike<number>, o: { crease?: number; tol?: number; col?: Float32Array; parts?: number[] } = {}): Mesh {
  const n = src.length; if (n < 9) throw new Error('empty');
  const box = () => ({ lo: [1e30, 1e30, 1e30], hi: [-1e30, -1e30, -1e30] });
  const all = box(), cuts = o.parts?.length ? o.parts : [n], ps: ReturnType<typeof box>[] = cuts.map(box);
  for (let i = 0, k = 0; i < n; i++) {
    while (i >= cuts[k] && k < cuts.length - 1) k++;
    const x = src[i], a = i % 3; if (!Number.isFinite(x)) throw new Error('bad');
    if (x < all.lo[a]) all.lo[a] = x; if (x > all.hi[a]) all.hi[a] = x;
    if (x < ps[k].lo[a]) ps[k].lo[a] = x; if (x > ps[k].hi[a]) ps[k].hi[a] = x;
  }
  const { lo, hi } = all, off = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], pos = new Float32Array(n), nor = new Float32Array(n);
  for (let i = 0; i < n; i++) pos[i] = src[i] - off[i % 3];
  const T = n / 9, fx = new Float32Array(T), fy = new Float32Array(T), fz = new Float32Array(T), fl = new Float32Array(T);
  let vol = 0, area = 0;
  for (let t = 0, i = 0; t < T; t++, i += 9) {
    const ax = pos[i], ay = pos[i + 1], az = pos[i + 2], bx = pos[i + 3], by = pos[i + 4], bz = pos[i + 5], cx = pos[i + 6], cy = pos[i + 7], cz = pos[i + 8];
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    fx[t] = uy * vz - uz * vy; fy[t] = uz * vx - ux * vz; fz[t] = ux * vy - uy * vx; fl[t] = Math.hypot(fx[t], fy[t], fz[t]) || 1; area += fl[t] / 2;
  }
  const size: [number, number, number] = [hi[0] - lo[0], hi[2] - lo[2], hi[1] - lo[1]], big = Math.max(...size);
  const { ids, count } = weld(pos, o.tol ?? Math.max(big * 2e-6, 1e-5));
  // 꼭짓점마다 닿은 면 목록
  const start = new Uint32Array(count + 1); for (let i = 0; i < ids.length; i++) start[ids[i] + 1]++;
  for (let i = 0; i < count; i++) start[i + 1] += start[i];
  const fill = start.slice(0, count), adj = new Uint32Array(ids.length); for (let i = 0; i < ids.length; i++) adj[fill[ids[i]]++] = (i / 3) | 0;
  const cc = Math.cos(o.crease ?? 0.7) - 1e-6;
  for (let i = 0; i < ids.length; i++) {
    const t = (i / 3) | 0, s = start[ids[i]], e = start[ids[i] + 1]; let x = 0, y = 0, z = 0;
    if (e - s > 200) { x = fx[t]; y = fy[t]; z = fz[t]; }
    else for (let k = s; k < e; k++) { const j = adj[k]; if ((fx[t] * fx[j] + fy[t] * fy[j] + fz[t] * fz[j]) / (fl[t] * fl[j]) >= cc) { x += fx[j]; y += fy[j]; z += fz[j]; } }
    const l = Math.hypot(x, y, z) || 1; nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
  }
  return {
    pos, nor, col: o.col,
    stat: { size, vol: Math.abs(vol) / 1000, area: area / 100, tri: T, open: openEdges(ids, count), parts: ps.filter(b => b.hi[0] >= b.lo[0]).map(b => [b.hi[0] - b.lo[0], b.hi[2] - b.lo[2], b.hi[1] - b.lo[1]]) },
  };
}

export const PATH_A = 48, PATH_N = 70;
/** 높이 70칸 × 각도 48칸의 바깥 반지름: 홈 장면에서 노즐이 지나갈 길 */
export function outline(m: Mesh): Float32Array {
  const p = m.pos, H = m.stat.size[2], out = new Float32Array(PATH_A * PATH_N), hit = new Uint8Array(out.length), step = H / PATH_N;
  for (let i = 0; i < p.length; i += 9) {
    const lo = Math.min(p[i + 1], p[i + 4], p[i + 7]), hi = Math.max(p[i + 1], p[i + 4], p[i + 7]);
    for (let s = Math.max(0, Math.ceil(lo / step - 0.5)); s < PATH_N && (s + 0.5) * step <= hi; s++) {
      const y = (s + 0.5) * step, c: number[] = [];
      for (let e = 0; e < 3; e++) { const a = i + e * 3, g = i + ((e + 1) % 3) * 3; if ((p[a + 1] - y) * (p[g + 1] - y) >= 0) continue; const k = (y - p[a + 1]) / (p[g + 1] - p[a + 1]); c.push(p[a] + (p[g] - p[a]) * k, p[a + 2] + (p[g + 2] - p[a + 2]) * k); }
      if (c.length === 4) for (let j = 0; j <= 16; j++) {
        const x = c[0] + ((c[2] - c[0]) * j) / 16, z = c[1] + ((c[3] - c[1]) * j) / 16, w = s * PATH_A + (Math.floor(((Math.atan2(z, x) / 2 / Math.PI + 1) % 1) * PATH_A) % PATH_A);
        hit[w] = 1; out[w] = Math.max(out[w], Math.hypot(x, z));
      }
    }
  }
  for (let s = 0; s < PATH_N; s++) for (let i = 0; i < PATH_A; i++) {
    const w = s * PATH_A; if (hit[w + i]) continue; let l = 1, g = 1;
    while (l < PATH_A && !hit[w + ((i - l + PATH_A) % PATH_A)]) l++; while (g < PATH_A && !hit[w + ((i + g) % PATH_A)]) g++;
    out[w + i] = l >= PATH_A ? 0 : (out[w + ((i - l + PATH_A) % PATH_A)] * g + out[w + ((i + g) % PATH_A)] * l) / (l + g);
  }
  return out;
}
