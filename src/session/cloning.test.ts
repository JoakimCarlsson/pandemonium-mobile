import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isAddress, matches, repositoryName } from './cloning.ts';

test('an address to clone is told from words to search for', () => {
  assert.ok(isAddress(' https://github.com/owner/name '));
  assert.ok(isAddress('git@github.com:owner/name'));
  assert.ok(isAddress('host:name.git'));
  assert.ok(!isAddress('owner/name'));
  assert.ok(!isAddress(''));
});

test('a repository is called by the end of its address', () => {
  assert.equal(repositoryName('https://github.com/owner/name.git'), 'name');
  assert.equal(repositoryName('https://github.com/owner/name/'), 'name');
  assert.equal(repositoryName('git@github.com:name.git'), 'name');
});

test('a search finds what has all of its words', () => {
  assert.ok(matches('Lib parse ', 'owner/lib', 'Parses things'));
  assert.ok(matches('', 'owner/lib'));
  assert.ok(!matches('lib other', 'owner/lib', ''));
});
