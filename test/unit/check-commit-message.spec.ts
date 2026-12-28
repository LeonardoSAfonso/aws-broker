import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let folder: string;

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'commit-message-'));
});

afterAll(() => {
  rmSync(folder, { recursive: true });
});

/** Runs the check the way the commit-msg hook does: with the path of the file that holds the message. */
function check(message: string) {
  const file = join(folder, 'COMMIT_EDITMSG');
  writeFileSync(file, message);
  return spawnSync(process.execPath, ['scripts/check-commit-message.ts', file], { encoding: 'utf8' });
}

describe('commit message check', () => {
  it.each([
    'feat(fifo): keep the order inside a group',
    'fix: delete the message after a rejection',
    'feat(api)!: rename the publisher factory',
    'chore: read the body as UTF-8\n\nA longer explanation: with any text.',
    '\n# a comment left by git\ndocs(readme): explain the setup',
    "Merge branch 'develop' into homol",
    'fixup! feat(fifo): keep the order inside a group',
  ])('accepts %j', (message) => {
    expect(check(message)).toMatchObject({ status: 0, stderr: '' });
  });

  it.each([
    'keep the order inside a group',
    'feature(fifo): keep the order',
    'Feat(fifo): keep the order',
    'feat(fifo) keep the order',
    'feat(fifo):keep the order',
    'feat(): keep the order',
    'feat(fifo): ',
    'feat(fifo): ABC-123 keep the order',
    'feat(ABC-123): keep the order',
    'Revert "feat(fifo): keep the order"',
    '',
  ])('refuses %j and shows the expected format', (message) => {
    const result = check(message);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('<type>(<scope>): <description>');
  });
});
