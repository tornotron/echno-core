/**
 * Fails when line or function coverage across `src` drops below the floor.
 *
 * Reads the lcov report `bun test --coverage` writes. Bun's own
 * `coverageThreshold` applies to each file, so it cannot hold a total.
 * `src/coverage-all-files.test.ts` loads every module, which keeps untested
 * files in the total.
 *
 * Raise the floors when coverage rises. Do not lower them to get a change in.
 */
import { readFileSync } from 'node:fs';

const FLOOR = { lines: 59.1, functions: 67.1 };

// Only the library's own sources count. Scripts that tests import are left out.
const report = readFileSync(process.argv[2] ?? 'coverage/lcov.info', 'utf8')
  .split('end_of_record')
  .filter((record) => /^SF:src\//m.test(record))
  .join('');

const total = (tag: string) =>
  [...report.matchAll(new RegExp(`^${tag}:(\\d+)$`, 'gm'))].reduce(
    (sum, match) => sum + Number(match[1]),
    0
  );

const measured = {
  lines: (100 * total('LH')) / total('LF'),
  functions: (100 * total('FNH')) / total('FNF'),
};

let failed = false;
for (const kind of ['lines', 'functions'] as const) {
  const ok = measured[kind] >= FLOOR[kind];
  failed ||= !ok;
  console.log(
    `${ok ? 'ok  ' : 'LOW '} ${kind}: ${measured[kind].toFixed(2)}% (floor ${FLOOR[kind]}%)`
  );
}
if (failed) process.exit(1);
