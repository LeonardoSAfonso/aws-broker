import { expect, it } from 'vitest';
import { onlyTsBlocks } from '../support/markdown.js';

it('keeps only the ts blocks, each line in its place, so that a compiler error points at the document', () => {
  const guide = [
    '# Guide',
    '```ts',
    'const a = 1;',
    '```',
    'Text about ```ts``` blocks.',
    '```sh',
    'pnpm install',
    '```',
    '- item:',
    '  ```ts',
    '  const b = 2;',
    '  ```',
  ];

  expect(onlyTsBlocks(guide.join('\n')).split('\n')).toEqual([
    ...['', '', 'const a = 1;', ''],
    ...['', '', '', ''],
    ...['', '', '  const b = 2;', ''],
  ]);
});
