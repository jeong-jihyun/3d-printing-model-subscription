import { build, outline, type Mesh } from './build';
import { parseFile } from './parse';
import { sampleSoup } from './shapes';

export type Job = { sample: string } | { ext: string; buf: ArrayBuffer; scale: number };
export type Reply = { id: number; mesh?: Mesh; path?: Float32Array; error?: string };

self.onmessage = (e: MessageEvent<{ id: number; job: Job }>) => {
  const { id, job } = e.data;
  try {
    let mesh: Mesh;
    if ('sample' in job) { const s = sampleSoup(job.sample); mesh = build(s.p, { col: s.col, tol: 0.01 }); }
    else {
      const s = parseFile(job.ext, job.buf);
      if (s.p.length / 9 > 3_000_000) throw new Error('big');
      if (job.scale !== 1) for (let i = 0; i < s.p.length; i++) s.p[i] *= job.scale;
      mesh = build(s.p, { parts: s.parts });
    }
    const path = outline(mesh), r: Reply = { id, mesh, path };
    const move = [mesh.pos.buffer, mesh.nor.buffer, path.buffer, ...(mesh.col ? [mesh.col.buffer] : [])] as ArrayBuffer[];
    (self as unknown as Worker).postMessage(r, move);
  } catch (err) { (self as unknown as Worker).postMessage({ id, error: (err as Error).message } satisfies Reply); }
};
