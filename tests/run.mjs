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

const cases = {
  suite: maps('maps/suite'),
  'suite-book': maps('maps/suite-book'),
  'zh-CN': maps('zh-CN/suite'),
  course: maps('learning/course'),
  'course-book': maps('learning/course-book'),
  'subject-scheme': maps('scheme/subject-scheme'),
  taxonomy: maps('classify/taxonomy'),
  // With the suite, so that the clean topics the defect topics link to still get their keys.
  defects: maps('maps/suite', 'defects/defects'),
  orphans: ['--config', 'tests/orphans.json'],
  // A topic given as a map: the tool must refuse it with exit code 2.
  'wrong-input': ['defects/topics/wrong-input.dita', '--root', '.'],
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

// Windows and macOS ignore case in file names by default, so there the planted wrong-case reference finds its
// file: dita-check reports the capitalization, but not a missing topic and not an orphan. Linux reports all three.
const ignoresCase = existsSync(join(root, 'defects', 'topics', 'case-mismatch-target.dita'));
const caseSensitiveOnly = (f) =>
  (f.file === 'defects/defects.ditamap' && f.category === 'missing-reference'
    && f.message.endsWith('topics/case-mismatch-target.dita')) ||
  (f.file === 'defects/topics/Case-Mismatch-Target.dita' && f.category === 'unreferenced-file');

if (update && ignoresCase) {
  console.error('The expected files record a case-sensitive file system: run test:update on Linux (or WSL).');
  process.exit(2);
}

const cli = findCli();
let failed = 0;
mkdirSync(expectedDir, { recursive: true });

for (const [name, args] of Object.entries(cases)) {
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
  if (ignoresCase && expected.findings) {
    expected.findings = expected.findings.filter((f) => !caseSensitiveOnly(f));
  }
  if (JSON.stringify(actual) === JSON.stringify(expected)) {
    console.log(`ok     ${name}`);
    continue;
  }
  failed++;
  console.log(`FAIL   ${name}`);
  if (actual.exit !== expected.exit) console.log(`  exit code ${actual.exit}, expected ${expected.exit}`);
  if (actual.error !== expected.error) console.log(`  stderr: ${actual.error}`);
  const now = (actual.findings ?? []).map(line);
  const before = (expected.findings ?? []).map(line);
  for (const text of missingFrom(before, now)) console.log(`  - ${text}`);
  for (const text of missingFrom(now, before)) console.log(`  + ${text}`);
  if (JSON.stringify(actual.refused) !== JSON.stringify(expected.refused)) console.log('  refused files differ');
}

if (failed > 0) {
  console.log(`\n${failed} of ${Object.keys(cases).length} cases differ`);
  process.exitCode = 1;
}
