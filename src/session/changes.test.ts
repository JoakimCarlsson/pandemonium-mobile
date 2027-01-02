import assert from 'node:assert/strict';
import { test } from 'node:test';

import { byRepository, pathIn } from './changes.ts';

test('changes are grouped by the innermost repository they are in', () => {
  const changes = [
    { path: 'web/index.ts', diff: '', repository: 'web', submodule: null },
    { path: 'api/lib/a.rs', diff: '', repository: 'api', submodule: 'api/lib' },
    { path: 'api/main.rs', diff: '', repository: 'api' },
    { path: 'web/style.css', diff: '', repository: 'web' },
  ];
  assert.deepEqual(
    byRepository(changes).map(({ repository, changes: held }) => [
      repository,
      held.map(({ path }) => pathIn(path, repository)),
    ]),
    [
      ['api', ['main.rs']],
      ['api/lib', ['a.rs']],
      ['web', ['index.ts', 'style.css']],
    ],
  );
});

test('changes an older server says no repository of are in the folder itself', () => {
  const changes = [{ path: 'src/a.ts', diff: '' }];
  assert.deepEqual(byRepository(changes), [{ repository: null, changes }]);
  assert.equal(pathIn('src/a.ts', null), 'src/a.ts');
});
