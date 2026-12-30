import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './check.mjs';

test('root, applications and libraries stay private', () => {
  for (const path of ['package.json', 'apps/infra/site/package.json', 'libs/util/package.json']) {
    assert.equal(validate(path, {}).length, 1);
    assert.deepEqual(validate(path, { private: true }), []);
  }
});

test('published dependencies cannot use internal workspace scopes', () => {
  for (const key of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    for (const name of ['@lw-oss/test', '@lw-platform/config']) {
      assert.equal(validate('packages/api/package.json', { [key]: { [name]: '*' } }).length, 1);
    }
  }
});

test('external runtime and internal test dependencies are allowed', () => {
  assert.deepEqual(validate('packages/api/package.json', {
    dependencies: { effect: '^3' },
    devDependencies: { '@lw-oss/testing': 'workspace:*' }
  }), []);
});
