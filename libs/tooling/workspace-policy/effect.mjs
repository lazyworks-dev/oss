import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const repo = 'https://github.com/Effect-TS/effect.git';
const dest = 'repos/effect';
const pin = join(root, 'repos/effect-source.json');
function git(cwd, args, input) {
  return execFileSync('git', args, { cwd, input, encoding: 'utf8', windowsHide: true,
    maxBuffer: 16 * 1024 * 1024 }).trimEnd();
}
const local = (...args) => git(root, args);
const tree = () => local('write-tree', '--prefix=' + dest + '/');
const lock = JSON.parse(readFileSync(pin, 'utf8'));
if (!/^4\.\d+\.\d+$/.test(lock.version) || !/^[0-9a-f]{40}$/.test(lock.commit)) {
  throw new Error('Use an exact stable Effect 4 version and full Git commit.');
}

// Only source, examples, tests and documentation. Never include dependency
// manifests, CI workflows, package manager hooks or upstream agent settings.
function allowed(path) {
  return /^(LICENSE|README\.md|LLMS\.md|MIGRATION\.md)$/.test(path) ||
    /^(packages|examples|ai-docs|migration)\/.+(?:\.(?:ts|tsx|md|mdx)|\/LICENSE)$/.test(path);
}
function refresh() {
  if (local('status', '--porcelain', '--ignored', '-uall', '--', dest)) {
    throw new Error('Commit or move changes under repos/effect before updating.');
  }
  const tmp = mkdtempSync(join(tmpdir(), 'lw-effect-'));
  try {
    const tag = 'effect@' + lock.version;
    local('clone', '--quiet', '--bare', '--depth=1', '--branch', tag, repo, tmp);
    const upstream = (...args) => git(tmp, args);
    if (upstream('rev-parse', 'HEAD') !== lock.commit) throw new Error('Tag does not match pinned commit.');
    const pkg = JSON.parse(upstream('show', 'HEAD:packages/effect/package.json'));
    if (pkg.name !== 'effect' || pkg.version !== lock.version) throw new Error('Unexpected release');
    const entries = upstream('ls-tree', '-r', '-z', 'HEAD').split('\0')
      .filter(line => line.startsWith('100644 blob ') && allowed(line.split('\t')[1]));
    upstream('read-tree', '--empty');
    git(tmp, ['update-index', '-z', '--index-info'], entries.join('\0') + '\0');
    const id = upstream('write-tree');
    if (lock.tree && lock.tree !== id) throw new Error('Snapshot differs from lock. Review the pin before changing it.');
    if (!local('ls-files', '--', dest) || tree() !== id) {
      local('fetch', '--quiet', '--no-tags', '--no-write-fetch-head', tmp, id);
      const wrap = (name, hash) => git(root, ['mktree'], '040000 tree ' + hash + '\t' + name + '\n');
      const snapshot = wrap('repos', wrap('effect', id));
      local('restore', '--staged', '--worktree', '--source=' + snapshot, '--', dest);
    }
    lock.tree = id;
    writeFileSync(pin, JSON.stringify(lock, null, 2) + '\n');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
if (process.argv[2] === '--sync') refresh();
const paths = local('ls-files', '-z', '--', dest).split('\0').filter(Boolean);
if (!paths.includes(dest + '/LICENSE') || !paths.includes(dest + '/LLMS.md') ||
    paths.some(path => !allowed(path.slice(dest.length + 1))) ||
    tree() !== lock.tree || local('ls-files', '--others', '--', dest)) {
  throw new Error('Unexpected Effect reference files. Check the pin and staged tree.');
}
local('diff', '--quiet', '--', dest);
console.log('Verified Effect', lock.version, lock.tree, paths.length, 'files');
