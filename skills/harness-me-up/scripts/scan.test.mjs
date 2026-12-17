// Run: node --test skills/harness-me-up/scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const scan = path.join(import.meta.dirname, 'scan.mjs');
const fake = ['sk_live_', 'A1b2C3d4E5f6G7h8J9k0'].join('');

function repo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scan-'));
  for (const [p, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    fs.writeFileSync(path.join(dir, p), body);
  }
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['add', '-A', ':!.env'], { cwd: dir });
  return dir;
}
const run = (args, input) => execFileSync('node', [scan, ...args], { input, encoding: 'utf8' });

test('counts, secrets, commands and leads, without printing the secret', () => {
  const dir = repo({
    'package.json': JSON.stringify({ scripts: { test: 'node --test', deploy: 'wrangler deploy' } }),
    'package-lock.json': '{}',
    'src/pay.js': `const stripeKey = '${fake}';\nconst S = process.env.SECRET || 'dev';\nel.innerHTML = name;\napp.post('/pay', h);\n// const old = 1;\n`,
    '.env': `KEY=${fake}\n`,
  });
  const out = run([dir]);
  const r = JSON.parse(out);
  assert.equal(out.includes('A1b2C3d4'), false);
  assert.equal(r.files.total, 4);
  assert.equal(r.files.toRead + r.files.setAside, r.files.total);
  assert.deepEqual(r.git.envFilesNotIgnored, ['.env']);
  assert.deepEqual(r.secrets.map((s) => [s.file, s.line]), [['src/pay.js', 1]]);
  assert.deepEqual(r.commands.map((c) => [c.name, c.risky]), [['test', null], ['deploy', true]]);
  assert.deepEqual(r.leads.map((l) => l.lead), ['default secret', 'raw HTML from data', 'entry point']);
  assert.deepEqual(r.commentedOutCode, [{ file: 'src/pay.js', line: 5 }]);
});

test('refs flags missing files and lines past the end', () => {
  const dir = repo({ 'src/a.js': 'one\ntwo\n' });
  assert.throws(() => run(['refs', dir], 'ok src/a.js:2, bad src/a.js:9, gone src/b.js:1'), (e) => {
    const r = JSON.parse(e.stdout);
    return r.checked === 3 && r.bad.map((b) => b.ref).join() === 'src/a.js:9,src/b.js:1';
  });
});

test('refs flags a draft that repeats a secret value', () => {
  const dir = repo({ 'src/db.js': "const users = [{ password: 'fixture-ana' }];\n" });
  assert.throws(() => run(['refs', dir], 'The password `fixture-ana` in src/db.js:1 looks fake.'), (e) => {
    const r = JSON.parse(e.stdout);
    return r.leaks.length === 1 && r.leaks[0].line === 1 && !e.stdout.includes('fixture-ana');
  });
  assert.doesNotThrow(() => run(['refs', dir], 'The password in src/db.js:1 looks fake.'));
});
