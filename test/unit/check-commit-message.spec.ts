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
    'fix: SHA-256 checksum of the body',
    'fix: keep HTTP-2 connections open',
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
    'feat(fifo): keep the order (ABC-123)',
    'feat(fifo): keep the order_ABC-123',
    'Revert "feat(fifo): keep the order"',
    '',
  ])('refuses %j and shows the expected format', (message) => {
    const result = check(message);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('<type>(<scope>): <description>');
  });
});

/** Runs the check the way CI does: with the title in the event file that GitHub writes. */
function checkTitle(title: string) {
  const event = join(folder, 'event.json');
  writeFileSync(event, JSON.stringify({ pull_request: { title } }));
  return spawnSync(process.execPath, ['scripts/check-commit-message.ts', '--pull-request'], {
    encoding: 'utf8',
    env: { ...process.env, GITHUB_EVENT_PATH: event },
  });
}

describe('pull request title check', () => {
  it.each([
    'feat(fifo): keep the order inside a group',
    'feat(api)!: rename the publisher factory',
    'build(deps-dev): bump the tooling group across 1 directory with 5 updates',
  ])('accepts %j', (title) => {
    expect(checkTitle(title)).toMatchObject({ status: 0, stderr: '' });
  });

  it.each([
    'Keep the order inside a group',
    'feat(fifo): keep the order (ABC-123)',
    // Git writes these subjects by itself, but nobody has to give them to a pull request.
    'Merge develop into homol',
    'fixup! feat(fifo): keep the order',
  ])('refuses %j without repeating it, because it may hold a forbidden term', (title) => {
    const result = checkTitle(title);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('<type>(<scope>): <description>');
    expect(result.stdout + result.stderr).not.toContain(title);
  });
});
