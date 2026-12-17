#!/usr/bin/env node
// Facts about a repository for harness-me-up. Node 18+, no dependencies, reads only.
//   node scan.mjs [dir]           JSON: files, commands, agent files, git hygiene, secrets, leads
//   node scan.mjs refs [dir]      reads a draft on stdin: every path:line must exist, no secret value may appear
// Secret values are never printed, only file, line, kind and length.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [mode, dirArg] = process.argv[2] === 'refs' ? ['refs', process.argv[3]] : ['scan', process.argv[2]];
const root = path.resolve(dirArg || '.');
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });

let isRepo = true;
try { git('rev-parse', '--git-dir'); } catch { isRepo = false; }

const listFiles = () => isRepo
  ? git('ls-files', '-co', '--exclude-standard', '-z').split('\0').filter(Boolean)
  : walk('');
function walk(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const p = path.posix.join(dir, e.name);
    if (e.isDirectory()) return ['.git', 'node_modules'].includes(e.name) ? [] : walk(p);
    return e.isFile() ? [p] : [];
  });
}

const isEnvFile = (p) => /(^|\/)\.env($|\.)/.test(p) && !/\.(example|sample|template|dist)$/.test(p);

function setAsideReason(p, size) {
  const base = path.posix.basename(p);
  if (/^(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|poetry\.lock|uv\.lock|Pipfile\.lock|Cargo\.lock|Gemfile\.lock|composer\.lock|go\.sum|pubspec\.lock|Podfile\.lock|flake\.lock)$/.test(base)) return 'lockfile';
  if (/(^|\/)(vendor|vendors|third[_-]?party|node_modules|dist|build|out|\.next|\.nuxt|coverage|__snapshots__|\.venv|venv|target|Pods)\//.test(p)) return 'generated or vendored folder';
  if (/\.(min\.(js|css|mjs)|map)$/.test(base)) return 'minified';
  if (/\.(png|jpe?g|gif|webp|avif|ico|icns|bmp|tiff?|svgz|pdf|zip|gz|tgz|bz2|xz|7z|rar|jar|war|woff2?|ttf|otf|eot|mp[34]|mov|webm|wav|ogg|flac|wasm|so|dylib|dll|exe|bin|class|pyc|sqlite3?|db|traineddata|psd|sketch|fig)$/i.test(base)) return 'binary';
  if (size > 1_000_000) return 'larger than 1 MB';
  if (/\.(json|csv|tsv|sql|ndjson|jsonl|xml|ya?ml)$/i.test(base) && size > 200_000) return 'data dump';
  if (isEnvFile(p)) return 'environment file, never opened';
  return null;
}

function readText(p) {
  const buf = fs.readFileSync(path.join(root, p));
  return buf.subarray(0, 8000).includes(0) ? null : buf.toString('utf8');
}

function checkRefs() {
  const lines = new Map();
  for (const f of listFiles()) lines.set(f, null);
  const text = fs.readFileSync(0, 'utf8');
  const seen = new Set();
  const bad = [];
  let checked = 0;
  for (const m of text.matchAll(/([\w@.\/-]+\.[A-Za-z0-9]{1,8}):(\d+)(?:-(\d+))?/g)) {
    const [ref, file, a, b] = m;
    if (seen.has(ref) || /^https?:/.test(file)) continue;
    seen.add(ref);
    const match = lines.has(file) ? file : [...lines.keys()].find((f) => f.endsWith('/' + file));
    checked++;
    if (!match) { bad.push({ ref, problem: 'no such file' }); continue; }
    if (lines.get(match) === null) lines.set(match, (readText(match) ?? '').split('\n').length);
    const last = Number(b || a);
    if (Number(a) < 1 || last > lines.get(match)) bad.push({ ref, problem: `${match} has ${lines.get(match)} lines` });
  }
  const leaks = [];
  for (const f of lines.keys()) {
    if (setAsideReason(f, 0)) continue;
    let body;
    try { body = readText(f); } catch { continue; }
    body?.split('\n').forEach((line, i) => {
      const hit = findSecret(line);
      if (hit && text.includes(hit.value)) leaks.push({ file: f, line: i + 1, kind: hit.kind, problem: 'the draft contains this secret value; describe it by file and line instead' });
    });
  }
  console.log(JSON.stringify({ checked, bad, leaks }, null, 2));
  process.exitCode = bad.length || leaks.length ? 1 : 0;
}

function scan() {
  const all = listFiles();
  const read = [];
  const setAside = [];
  const texts = new Map();
  const languages = {};
  for (const p of all) {
    let size = 0;
    try { size = fs.statSync(path.join(root, p)).size; } catch { continue; }
    let reason = setAsideReason(p, size);
    const text = reason ? null : readText(p);
    if (!reason && text === null) reason = 'binary';
    if (reason) { setAside.push({ path: p, reason }); continue; }
    texts.set(p, text);
    const lineCount = text.split('\n').length;
    read.push({ path: p, lines: lineCount });
    const ext = path.posix.extname(p) || path.posix.basename(p);
    languages[ext] = (languages[ext] || 0) + 1;
  }

  const report = {
    root,
    git: gitState(all),
    files: { total: all.length, toRead: read.length, setAside: setAside.length, totalLines: read.reduce((s, f) => s + f.lines, 0), read, setAsideList: setAside },
    languages,
    agentFiles: read.filter((f) => /(^|\/)(AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.cursorrules|\.windsurfrules|copilot-instructions\.md)$|^\.claude\/|^\.cursor\/rules\//.test(f.path)),
    commands: findCommands(texts),
    secrets: [],
    leads: [],
    commentedOutCode: [],
  };
  for (const [p, text] of texts) scanText(p, text, report);
  for (const key of ['secrets', 'leads', 'commentedOutCode']) {
    if (report[key].length > 200) report[key] = [...report[key].slice(0, 200), { truncated: report[key].length - 200 }];
  }
  console.log(JSON.stringify(report, null, 2));
}

function gitState(all) {
  if (!isRepo) return { isRepo: false };
  const tracked = new Set(git('ls-files', '-z').split('\0').filter(Boolean));
  const ignored = (p) => { try { git('check-ignore', '-q', '--no-index', p); return true; } catch { return false; } };
  return {
    isRepo: true,
    branch: git('branch', '--show-current').trim(),
    uncommitted: git('status', '--porcelain').split('\n').filter(Boolean),
    envFilesTracked: all.filter((p) => isEnvFile(p) && tracked.has(p)),
    envFilesNotIgnored: all.filter((p) => isEnvFile(p) && !tracked.has(p)),
    claudeFolderIgnored: ignored('.claude/agents/x.md'),
    settingsLocalIgnored: ignored('.claude/settings.local.json'),
    nodeModulesTracked: [...tracked].some((p) => p.startsWith('node_modules/')),
  };
}

const RISKY = /\b(deploy|publish|release|migrat\w*|seed|push|prod(uction)?|rollback|destroy|drop|reset|terraform\s+apply|kubectl|helm|docker\s+push|wrangler\s+(deploy|secret|d1\s+\S+\s+--remote)|vercel|netlify|firebase\s+deploy|fly\s+deploy|heroku|scp|rsync|ssh|aws\s|gcloud|az\s)\b|--remote\b/i;

function findCommands(texts) {
  const out = [];
  const add = (source, name, cmd) => out.push({ source, name, cmd, risky: RISKY.test(`${name} ${cmd}`) || null });
  for (const [p, text] of texts) {
    const base = path.posix.basename(p);
    if (base === 'package.json' && !p.includes('/node_modules/')) {
      try { for (const [n, c] of Object.entries(JSON.parse(text).scripts || {})) add(p, n, c); } catch {}
    } else if (/^(Makefile|makefile|GNUmakefile|justfile|Justfile)$/.test(base)) {
      for (const m of text.matchAll(/^([A-Za-z][\w.-]*)\s*:(?!=)/gm)) add(p, m[1], `${base.toLowerCase().startsWith('just') ? 'just' : 'make'} ${m[1]}`);
    } else if (base === 'pyproject.toml') {
      for (const m of text.matchAll(/^\[tool\.(poetry\.scripts|pdm\.scripts|hatch\.envs\.[\w.]+scripts|taskipy\.tasks)\]([\s\S]*?)(?=^\[|$(?![\s\S]))/gm)) {
        for (const l of m[2].matchAll(/^([\w-]+)\s*=\s*(.+)$/gm)) add(p, l[1], l[2].trim());
      }
    } else if (/^\.github\/workflows\/.+\.ya?ml$|^\.gitlab-ci\.yml$/.test(p)) {
      for (const m of text.matchAll(/^\s*-?\s*run:\s*(\|)?\s*(.*)$/gm)) if (m[2]) add(p, 'ci', m[2].trim());
    }
  }
  return out;
}

const SECRETS = [
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['OpenAI key', /\bsk-(proj-)?[A-Za-z0-9_-]{32,}/],
  ['Stripe secret key', /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/],
  ['Stripe publishable key (public by design)', /\bpk_(live|test)_[A-Za-z0-9]{16,}/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Slack token', /\bxox[abposr]-[A-Za-z0-9-]{10,}/],
  ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['password in a connection string', /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@'"]+:[^\s@'"/]{3,}@/i],
  ['hard-coded secret', /\b\w*(secret|token|passw(or)?d|api[_-]?key|apikey|private[_-]?key|access[_-]?key|client[_-]?secret|payment[_-]?key)\w*['"]?\s*[:=]\s*['"`]([^'"`\s]{8,})['"`]/i],
];
const READS_ENV = /process\.env|import\.meta\.env|os\.environ|getenv|\$\{/;
const PLACEHOLDER = /^(https?:\/\/.*|\/.*|<.*>|your[_-].*|changeme|placeholder|example|x+|\*+|\.\.\.|todo|replace[_-]?me)$/i;

const LEADS = [
  ['entry point', /\b(app|router|server|api|route|r)\.(get|post|put|patch|delete|all|use|route)\(\s*['"`]\/|@(app|router|bp|api)\.(route|get|post|put|patch|delete)\(|\bpathname\s*(===?|\.startsWith\()\s*\(?['"`]\/|^export\s+(async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b|['"]use server['"]/],
  ['raw HTML from data', /\.innerHTML\s*[+]?=|dangerouslySetInnerHTML|\bv-html\b|insertAdjacentHTML|document\.write\(|\|\s*safe\b|mark_safe\(/],
  ['code built from strings', /\beval\(|new Function\(/],
  ['SQL built from strings', /\b(SELECT|INSERT|UPDATE|DELETE)\b[^\n;]*(['"`]\s*\+\s*\w|\$\{|%s['"]?\s*%|\bf['"])/i],
  ['shell built from strings', /\b(exec|execSync|spawnSync?)\(\s*`[^`]*\$\{|os\.system\(|subprocess\.\w+\([^)]*shell\s*=\s*True|child_process.*\+\s*req\./],
  ['default secret', /^(?=.*(secret|token|key|passw|salt))(?=.*(process\.env|os\.environ|getenv|import\.meta\.env)).*(\|\||\?\?|\bor\b|,)\s*['"][^'"]{1,60}['"]/i],
  ['CORS open to any origin', /origin\s*:\s*(['"]\*['"]|true)|Access-Control-Allow-Origin['"]?\s*[:,]\s*['"]\*|\bcors\(\s*\)|allow_origins\s*=\s*\[\s*['"]\*/],
  ['open database rule', /allow\s+(read|write|read\s*,\s*write)\s*:\s*if\s+true|disable\s+row\s+level\s+security/i],
  ['server-only key in browser code', /\b(NEXT_PUBLIC_|VITE_|REACT_APP_|EXPO_PUBLIC_)\w*(SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|ADMIN)\w*|env\.PUBLIC_\w*(SECRET|PRIVATE|SERVICE_ROLE|PASSWORD)/],
  ['service or admin key', /service_role|SERVICE_ROLE_KEY|firebase-admin|serviceAccountKey/],
  ['fast hash', /createHash\(\s*['"](md5|sha1|sha256)['"]\)|hashlib\.(md5|sha1|sha256)\(|\bmd5\(/i],
  ['password compared directly', /\.password\s*===?\s*\w|password\s*===?\s*(req|body|input|user)\b/i],
  ['TLS or token check turned off', /rejectUnauthorized\s*:\s*false|verify\s*=\s*False|algorithms?\s*:\s*\[?\s*['"]none['"]|ignoreExpiration\s*:\s*true/i],
  ['price or role from the request', /(req\.body|request\.json\(\)|body|params|query)\??\.(price|amount|total|discount|role|isAdmin|is_admin|userId|user_id)\b/],
  ['webhook', /['"`]\/[\w\/:-]*webhook/i],
  ['upload', /multer\(|formidable|upload\.(single|array|fields)\(|request\.files|FormData\(\)/],
  ['server fetches a URL from the request', /fetch\(\s*(req|request|body|params|query)\.|requests\.get\(\s*(request|data)\.|axios\.get\(\s*req\./],
];
const CODE_COMMENT = /^\s*(\/\/|#)\s*((const|let|var|return|if|for|while|import|export|function|def|class|await|print|console\.log)\b.*|.*[;{}]\s*$|\w+(\.\w+)*\(.*\)\s*;?\s*$|\w+\s*=\s*[^=].*)$/;

function findSecret(line) {
  if (line.length > 2000) return null;
  for (const [kind, re] of SECRETS) {
    const m = line.match(re);
    const value = m && (m[m.length - 1] || m[0]);
    if (m && !READS_ENV.test(line) && !PLACEHOLDER.test(value)) return { kind, value };
  }
  return null;
}

function scanText(p, text, report) {
  const isCode = !/\.(md|mdx|txt|rst|adoc|lock|svg)$/i.test(p);
  const inTest = /(^|\/)(tests?|__tests__|spec|fixtures?|e2e)\/|\.(test|spec)\.\w+$/.test(p);
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const at = { file: p, line: i + 1 };
    if (line.length > 2000) return;
    const hit = findSecret(line);
    const secretLine = Boolean(hit);
    if (hit) report.secrets.push({ ...at, kind: hit.kind, length: hit.value.length, ...(inTest && { inTestFile: true }) });
    if (!isCode) return;
    for (const [lead, re] of LEADS) if (re.test(line)) report.leads.push({ ...at, lead, text: secretLine ? '(hidden: line holds a secret)' : line.trim().replace(/(['"`])[^'"`]{24,}\1/g, '$1…$1').slice(0, 140) });
    if (CODE_COMMENT.test(line) && !/^\s*#!|^\s*#\s*(include|define|if|endif|pragma|region|endregion)\b|eslint|noqa|type:|@ts-|prettier|TODO|FIXME/.test(line)) report.commentedOutCode.push(at);
  });
}

if (mode === 'refs') checkRefs(); else scan();
