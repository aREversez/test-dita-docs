// Runs dita-check on this corpus and compares the findings and the exit code with tests/expected/.
//
//   npm test                 compare
//   npm run test:update      record what dita-check says now; read the git diff before committing it
//
// DITA_CHECK=<path to dist/cli.js> tests a local build instead of the installed package.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const expectedDir = join(root, 'tests', 'expected');
const update = process.argv.includes('--update');

function findCli() {
  if (process.env.DITA_CHECK) return resolve(process.env.DITA_CHECK);
  const manifest = createRequire(import.meta.url).resolve('dita-check/package.json');
  return join(dirname(manifest), 'dist', 'cli.js');
}

const maps = (...names) => [...names.map((name) => `${name}.ditamap`), '--root', '.'];

// What each case shows when it matches, and how dita-check is run for it.
const cases = {
  suite: ['the product manual passes', maps('maps/suite')],
  'suite-book': ['its bookmap edition passes', maps('maps/suite-book')],
  'zh-CN': ['the Chinese mirror passes', maps('zh-CN/suite')],
  course: ['the training course passes', maps('learning/course')],
  'course-book': ['the course as a book passes', maps('learning/course-book')],
  'subject-scheme': ['the subject scheme passes', maps('scheme/subject-scheme')],
  taxonomy: ['the classification map passes', maps('classify/taxonomy')],
  // With the suite, so that the clean topics the defect topics link to still get their keys.
  defects: ['the planted defects are reported', maps('maps/suite', 'defects/defects')],
  orphans: ['files no map reaches are listed', ['--config', 'tests/orphans.json']],
  // A topic given as a map: the tool must refuse it with exit code 2.
  'wrong-input': ['a topic given as a map is refused', ['defects/topics/wrong-input.dita', '--root', '.']],
};

function run(cli, args) {
  const result = spawnSync(process.execPath, [cli, ...args, '--json'], { cwd: root, encoding: 'utf8' });
  if (result.error) throw result.error;
  // Exit code 2 means the tool could not do its job: the reason is on stderr and stdout is empty.
  if (result.status === 2) return { exit: 2, error: result.stderr.trim() };
  if (result.status !== 0 && result.status !== 1) return { exit: result.status, error: result.stderr.trim() };
  const { findings, refused } = JSON.parse(result.stdout);
  return { exit: result.status, findings, refused };
}

/** What a run found, in a few words: an "ok" line alone reads as "no problems". */
function found(result) {
  if (result.exit === 2) return 'refused (exit 2)';
  const count = (severity) => (result.findings ?? []).filter((f) => f.severity === severity).length;
  const words = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return `${words(count('error'), 'error')}, ${words(count('warning'), 'warning')}`;
}

const line = (f) => `${f.file}:${f.line}: ${f.severity}: ${f.message} [${f.category}]`;

/** The lines of one list that the other does not have, counting repeats. */
function missingFrom(list, other) {
  const left = new Map();
  for (const item of other) left.set(item, (left.get(item) ?? 0) + 1);
  return list.filter((item) => {
    const count = left.get(item) ?? 0;
    left.set(item, count - 1);
    return count <= 0;
  });
}

const cli = findCli();
let failed = 0;
mkdirSync(expectedDir, { recursive: true });
if (!update) console.log('"ok" means the result matches the saved one, not that there are no findings.\n');

for (const [name, [shows, args]] of Object.entries(cases)) {
  const actual = run(cli, args);
  const file = join(expectedDir, `${name}.json`);
  if (update) {
    writeFileSync(file, `${JSON.stringify(actual, null, 2)}\n`);
    console.log(`wrote  ${name}`);
    continue;
  }
  if (!existsSync(file)) {
    failed++;
    console.log(`FAIL   ${name}: no expected file, run npm run test:update`);
    continue;
  }
  const expected = JSON.parse(readFileSync(file, 'utf8'));
  if (JSON.stringify(actual) === JSON.stringify(expected)) {
    console.log(`ok     ${name.padEnd(16)}${shows.padEnd(35)}${found(actual)}`);
    continue;
  }
  failed++;
  const counts = found(actual) === found(expected) ? found(actual) : `${found(actual)}, expected ${found(expected)}`;
  console.log(`FAIL   ${name.padEnd(16)}${shows.padEnd(35)}${counts}`);
  if (actual.exit !== expected.exit) console.log(`  exit code ${actual.exit}, expected ${expected.exit}`);
  if (actual.error !== expected.error) console.log(`  stderr: ${actual.error}`);
  const now = (actual.findings ?? []).map(line);
  const before = (expected.findings ?? []).map(line);
  for (const text of missingFrom(before, now)) console.log(`  - ${text}`);
  for (const text of missingFrom(now, before)) console.log(`  + ${text}`);
  if (JSON.stringify(actual.refused) !== JSON.stringify(expected.refused)) console.log('  refused files differ');
}

const total = Object.keys(cases).length;
if (failed > 0) {
  console.log(`\n${failed} of ${total} cases differ`);
  process.exitCode = 1;
} else if (!update) {
  console.log(`\n${total} of ${total} match. What each planted defect should trigger: EXPECTED-FINDINGS.md`);
}
