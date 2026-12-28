import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRepository } from '../support/git.js';

// Built here because CI scans this file too, and the bad cases would fail it.
const ACCOUNT = '1234'.repeat(3);
const EMULATOR_ACCOUNT = '000000000000';
const QUEUE_HOST = 'https://sqs.us-east-1.amazonaws.com';
const TOKEN = `ghp_${'a1B2c3D4e5F6'.repeat(3)}`;

const REFUSED: Array<[name: string, rule: string, text: string, file?: string]> = [
  ['an access token', 'github-pat', `const token = '${TOKEN}';`],
  ['the ARN of a queue', 'aws-arn', `arn:aws:sqs:us-east-1:${ACCOUNT}:orders`],
  ['an ARN of another partition', 'aws-arn', `arn:aws-us-gov:iam::${ACCOUNT}:role/orders`],
  ['an ARN without an account', 'aws-arn', ['arn', 'aws', 's3', '', '', 'orders-files'].join(':')],
  ['a queue URL', 'aws-queue-url', `${QUEUE_HOST}/${ACCOUNT}/orders.fifo`],
  ['a legacy queue URL', 'aws-queue-url', `https://us-east-1.queue.amazonaws.com/${ACCOUNT}/orders`],
  ['an account ID', 'aws-account-id', `accountId: '${ACCOUNT}'`],
  ['an account ID inside a name', 'aws-account-id', `orders_${ACCOUNT}_files`],
  ['an account ID as the console shows it', 'aws-account-id', `account ${'1234-'.repeat(2)}1234`],
  ['an account ID after an allowed one', 'aws-account-id', `${EMULATOR_ACCOUNT} ${ACCOUNT}`],
  ['a line with the comment that turns gitleaks off', 'aws-account-id', `${ACCOUNT} // gitleaks:${'allow'}`],
  ['a file that .gitattributes hides from the diff', 'aws-account-id', ACCOUNT, 'hidden.dat'],
  ['a file that git takes as binary', 'aws-account-id', `\0 ${ACCOUNT}`],
  ['a file that the default rules of gitleaks skip', 'aws-account-id', ACCOUNT, 'image.svg'],
];

const ACCEPTED: Array<[name: string, text: string]> = [
  ['the ARN of a queue in the emulator', `arn:aws:sqs:us-east-1:${EMULATOR_ACCOUNT}:orders`],
  ['the URL of a queue in the emulator', `${QUEUE_HOST}/${EMULATOR_ACCOUNT}/orders`],
  ['an ARN built from variables', `\`arn:aws:sqs:\${REGION}:\${ACCOUNT_ID}:\${name}\``],
  ['a UUID that ends in digits', '550e8400-e29b-41d4-a716-446655440000'],
  ['a UUID made of digits', '11111111-1111-1111-1111-111111111111'],
  ['a timestamp in milliseconds', '1798459200000'],
];

let folder: string;

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'scan-secrets-'));
});

afterAll(() => {
  rmSync(folder, { recursive: true });
});

/** Needs gitleaks on the PATH, in the version that .github/workflows/ci.yaml pins. */
function scan(repository: string, env: NodeJS.ProcessEnv = {}) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [resolve('scripts/scan-secrets.ts')], {
    cwd: join(folder, repository),
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ...env },
  });
  return { status, log: stdout + stderr };
}

describe('secret scan', () => {
  // One repository with a file for each case, because each run of gitleaks takes a while.
  describe('of a history with secrets', () => {
    let result: ReturnType<typeof scan>;

    beforeAll(() => {
      const { commit } = createRepository(join(folder, 'refused'));
      const files = REFUSED.map(([, , text, file], index) => [
        file ?? `case-${index}.txt`,
        `before\n${text}\n`,
      ]);
      commit('feat: a', { '.gitattributes': '*.dat -diff\n', ...Object.fromEntries(files) });
      result = scan('refused');
    });

    it.each(REFUSED.map(([name, rule, , file], index) => [name, rule, file ?? `case-${index}.txt`]))(
      'refuses %s',
      (_name, rule, file) => {
        expect(result.status).toBe(1);
        expect(result.log).toContain(`${rule} in ${file}:2`);
      },
    );

    it('does not show what it found, nor who wrote it', () => {
      expect(result.log).not.toMatch(new RegExp(`${ACCOUNT}|${TOKEN}|orders|dev@example`));
    });
  });

  it('refuses a secret that a later commit removes, and one written while solving a conflict', () => {
    const { git, commit } = createRepository(join(folder, 'history'));
    commit('feat: a', { 'a.txt': 'base\n', 'removed.txt': ACCOUNT });
    git('checkout', '--quiet', '-b', 'change');
    commit('fix: b', { 'a.txt': 'ours\n', 'removed.txt': '' });
    git('checkout', '--quiet', 'develop');
    commit('fix: c', { 'a.txt': 'theirs\n' });
    expect(() => git('merge', '--quiet', 'change')).toThrow();
    commit('Merge', { 'a.txt': ACCOUNT });

    const { status, log } = scan('history');

    expect(status).toBe(1);
    expect(log).toContain('removed.txt:1');
    expect(log).toContain('a.txt:1');
  });

  it('hides the file names in CI, because they may hold a forbidden term', () => {
    const { commit } = createRepository(join(folder, 'ci'));
    commit('feat: a', { 'acme.txt': ACCOUNT });

    const { status, log } = scan('ci', { CI: 'true' });

    expect(status).toBe(1);
    expect(log).toContain('aws-account-id');
    expect(log).not.toContain('acme');
  });

  it('accepts what only looks like a secret', () => {
    const { commit } = createRepository(join(folder, 'accepted'));
    commit('feat: a', Object.fromEntries(ACCEPTED.map(([name, text]) => [`${name}.txt`, `${text}\n`])));

    expect(scan('accepted')).toEqual({ status: 0, log: 'No secret found.\n' });
  });

  it('fails when gitleaks cannot run', () => {
    expect(scan('.')).toMatchObject({ status: 1, log: expect.stringContaining('gitleaks failed') });
  });
});
