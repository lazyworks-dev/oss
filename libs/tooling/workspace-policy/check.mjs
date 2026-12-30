import { globSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function validate(path, manifest) {
  const issues = [];
  if (!path.startsWith('packages/') && manifest.private !== true) {
    issues.push(path + ' must set private to true');
  }
  if (path.startsWith('packages/')) {
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const name of Object.keys(manifest[field] ?? {})) {
        if (/^@lw-(oss|platform)\//.test(name)) {
          issues.push(path + ' exposes an internal dependency in ' + field + ' (' + name + ')');
        }
      }
    }
  }
  return issues;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = globSync(['package.json', '{apps,libs,packages}/**/package.json'], {
    exclude: ['**/node_modules/**', '**/dist/**', '**/.nx/**']
  });
  const errors = files.flatMap(file => validate(file.replaceAll('\\', '/'), JSON.parse(readFileSync(file, 'utf8'))));
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Checked ' + files.length + ' workspace manifest(s).');
  }
}
