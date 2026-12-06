import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('test-results', { recursive: true });
const r = spawnSync(process.execPath, ['--test', 'tests/api.test.mjs'], { encoding: 'utf8' });
writeFileSync('test-results/api-results.txt', r.stdout + r.stderr);
writeFileSync(
  'test-results/api-results.json',
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      exitCode: r.status,
      passed: Number(r.stdout.match(/# pass (\d+)/)?.[1] || 0),
      failed: Number(r.stdout.match(/# fail (\d+)/)?.[1] || 0),
      environment: { node: process.version, platform: process.platform },
      rawFile: 'test-results/api-results.txt',
    },
    null,
    2,
  ),
);
console.log(r.stdout);
process.exitCode = r.status || 0;
