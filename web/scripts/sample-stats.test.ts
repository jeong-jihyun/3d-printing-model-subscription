// 예시 모양의 크기·부피를 미리 계산해 lib/sample-stats.json에 적는다: npx vitest run --dir scripts
import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { build } from '../lib/mesh/build';
import { sampleSoup } from '../lib/mesh/shapes';

test('예시 모양 계산', () => {
  const out: Record<string, unknown> = {};
  for (const k of ['vase-v1', 'vase-v2', 'vase-v3', 'gear-v1', 'gear-v2', 'robot-v1', 'stand-v1', 'stand-v2', 'box-v1', 'clip-v1', 'clip-v2']) {
    const s = sampleSoup(k), t = performance.now(), m = build(s.p, { col: s.col, tol: 0.01 });
    console.log(k, Math.round(performance.now() - t) + 'ms', m.stat.size.map(x => x.toFixed(1)).join('×'), m.stat.vol.toFixed(1), 'open', m.stat.open);
    expect(m.stat.open).toBe(0); out[k] = m.stat;
  }
  writeFileSync(new URL('../lib/sample-stats.json', import.meta.url), JSON.stringify(out));
});
