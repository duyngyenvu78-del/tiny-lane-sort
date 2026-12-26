// Bundle bằng esbuild (đã đi kèm Vite) vào RAM rồi chạy bằng Node.
import { build } from 'esbuild';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'tls-solver-'));
const out = join(dir, 'solver.mjs');
let failed = 0;
try {
  await build({
    stdin: {
      contents: `export { verify } from './src/game/solver'; export { makeLevel, rng } from './src/game/buildings';`,
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    outfile: out,
  });
  const { verify, makeLevel, rng } = await import(pathToFileURL(out).href);
  const seedSource = rng(process.argv[2] ? Number(process.argv[2]) : Date.now() % 1e9);
  const cases = [
    ...Array.from({ length: 9 }, (_, i) => ({ name: `Màn ${i + 1} (tòa ${Math.floor(i / 3) + 1} tầng ${(i % 3) + 1})`, index: i })),
    ...Array.from({ length: 10 }, (_, i) => {
      const seed = Math.floor(seedSource() * 1e9);
      return { name: `Seed ${seed}`, index: 9 + i, seed };
    }),
  ];
  for (const c of cases) {
    const level = makeLevel(c.index, c.seed);
    const r = verify(level);
    if (!r.ok) failed++;
    console.log(
      `${r.ok ? 'PASS' : 'FAIL'}  ${c.name.padEnd(28)} món=${String(level.items.length).padStart(2)}  chia6=${r.divisible ? 'ok' : 'SAI'}  đỉnh-khay-chờ=${r.peak}  nút=${r.nodes}  kẹt=${r.softlocks}/${r.playouts}`,
    );
  }
  console.log(`\n${cases.length - failed}/${cases.length} PASS`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
