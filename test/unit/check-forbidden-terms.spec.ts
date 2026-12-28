import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRepository } from '../support/git.js';

const SCRIPT = resolve('scripts/check-forbidden-terms.ts');
const TERMS = 'Acmé Corp\nacme.example\n"ERP"\n';

let folder: string;
let repository: string;
let git: ReturnType<typeof createRepository>['git'];
let commit: ReturnType<typeof createRepository>['commit'];

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'forbidden-terms-'));
  repository = join(folder, 'repository');
  ({ git, commit } = createRepository(repository));
  commit('chore: start', { 'README.md': 'Written for Acme Corp\n' });
  git('checkout', '--quiet', '-b', 'change');
  commit('feat: change', { 'change.txt': 'a change\n' });
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

/** Runs the check the way CI does: on the merge commit GitHub creates, with the text of the pull request in the event. */
function check({
  title = 'feat: a title',
  body = null as string | null,
  branch = 'change',
  terms = TERMS,
} = {}) {
  git('checkout', '--quiet', 'develop');
  git('merge', '--quiet', '--no-ff', '-m', 'Merge', 'change');
  const event = join(folder, 'event.json');
  writeFileSync(event, JSON.stringify({ pull_request: { title, body, head: { ref: branch } } }));
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT], {
    cwd: repository,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GITHUB_EVENT_PATH: event, FORBIDDEN_TERMS: terms },
  });
  return { status, log: stdout + stderr };
}

describe('forbidden terms check', () => {
  it('accepts a pull request without any term, even when the base has one', () => {
    commit('feat: add a file', { 'src/a.ts': 'const interpret = 1;\n' });

    expect(check({ body: 'Nothing to see.' })).toMatchObject({ status: 0 });
  });

  it.each<[string, () => Parameters<typeof check>[0] | undefined, string]>([
    ['the title', () => ({ title: 'feat: connect to ACME CORP' }), 'pull request title'],
    ['the description', () => ({ body: 'One line\nSee docs.acme.example/page' }), 'pull request description'],
    ['the name of the branch', () => ({ branch: 'fix/acme.example' }), 'the name of the branch'],
    ['a description that breaks the line', () => ({ body: 'By Acme\r\nCorp' }), 'pull request description'],
    ['a commit message', () => commit('feat: a\n\nAsked by acme corp', {}), 'message'],
    ['a commit author', () => commit('feat: a', {}, '--author=Dev <dev@acme.example>'), 'author'],
    ['an added line', () => commit('feat: a', { 'src/a.ts': '\n\n// the ERP sends it\n' }), 'src/a.ts:3'],
    ['a line that looks like a diff header', () => commit('feat: a', { 'a.sql': '++ b/ERP\n' }), 'a.sql:1'],
    ['a file that git takes as binary', () => commit('feat: a', { 'a.bin': '\0 acme corp' }), 'a.bin:1'],
    ['a UTF-16 file', () => commit('feat: a', { 'a.txt': Buffer.from('ERP', 'utf16le') }), 'a.txt:1'],
    ['the name of an empty file', () => commit('feat: a', { 'docs/acme corp.md': '' }), 'the name of a file'],
  ])('refuses a term in %s, and says where without showing it', (_place, arrange, location) => {
    const { status, log } = check(arrange() ?? {});

    expect(status).toBe(1);
    expect(log).toContain(location);
    expect(log).not.toMatch(/acm[eé]|erp/i);
  });

  it('refuses a term that a later commit removes, because the earlier commit stays visible', () => {
    commit('feat: a', { 'a.txt': 'ERP\n' });
    commit('fix: a', { 'a.txt': 'system\n' });

    expect(check()).toMatchObject({ status: 1, log: expect.stringContaining('a.txt:1') });
  });

  it('refuses a term written while solving the conflicts of a merge', () => {
    commit('feat: a', { 'a.txt': 'ours\n' });
    git('checkout', '--quiet', 'develop');
    commit('feat: b', { 'a.txt': 'theirs\n' });
    git('checkout', '--quiet', 'change');
    expect(() => git('merge', '--quiet', 'develop')).toThrow();
    commit('Merge develop', { 'a.txt': 'ERP\n' });

    expect(check()).toMatchObject({ status: 1, log: expect.stringContaining('a.txt:1') });
  });

  it('refuses a merge of more than two parents, because git does not show what was written in it', () => {
    for (const branch of ['one', 'two']) {
      git('checkout', '--quiet', '-b', branch, 'develop');
      commit(`feat: ${branch}`, { [`${branch}.txt`]: 'text\n' });
    }
    git('checkout', '--quiet', 'change');
    git('merge', '--quiet', '--no-commit', 'one', 'two');
    commit('Merge', { 'a.txt': 'ERP\n' });

    expect(check()).toMatchObject({ status: 1, log: expect.stringContaining('more than two parents') });
  });

  it('accepts the removal of a term', () => {
    commit('docs: rewrite', { 'README.md': 'Written for everyone\n' });

    expect(check()).toMatchObject({ status: 0 });
  });

  it.each(['', ' \n\n', '""'])(
    'fails when the list is %j, instead of letting everything through',
    (terms) => {
      expect(check({ terms })).toMatchObject({ status: 1, log: expect.stringContaining('FORBIDDEN_TERMS') });
    },
  );
});
