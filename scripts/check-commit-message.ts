import { readFileSync } from 'node:fs';

const TYPES = ['feat', 'fix', 'perf', 'revert', 'refactor', 'docs', 'test', 'build', 'ci', 'chore'];
const FORMAT = new RegExp(`^(?:${TYPES.join('|')})(?:\\([^()\\s]+\\))?!?: \\S`);
/** `ABC-123`, but not the names of standards and advisories that look the same, such as `UTF-8`. */
const TICKET_KEY = /(?<![A-Za-z0-9])(?!(?:UTF|SHA\d?|MD|AES|ISO|RFC|HTTP|TLS|CVE|CWE)-)[A-Z][A-Z0-9]+-\d/;
/** Subjects git writes by itself: a merge, and the commits that an autosquash rebase folds away. */
const WRITTEN_BY_GIT = /^(?:Merge |fixup! |squash! |amend! )/;

const [source] = process.argv.slice(2);
if (!source) throw new Error('Usage: node scripts/check-commit-message.ts <message file> | --pull-request');

const refusal = source === '--pull-request' ? checkPullRequestTitle() : checkCommitMessage(source);
if (refusal) {
  console.error(`${refusal}

Expected: <type>(<scope>): <description>
  - type: ${TYPES.join(', ')}
  - the scope is optional, and "!" before the colon marks a breaking change
  - no ticket key

Example: feat(fifo): keep the order inside a group`);
  process.exitCode = 1;
}

function followsFormat(subject: string): boolean {
  return FORMAT.test(subject) && !TICKET_KEY.test(subject);
}

function checkCommitMessage(file: string): string | undefined {
  const subject =
    readFileSync(file, 'utf8')
      .split('\n')
      .find((line) => line.trim() !== '' && !line.startsWith('#')) ?? '';
  if (WRITTEN_BY_GIT.test(subject) || followsFormat(subject)) return undefined;
  return `Commit message refused: "${subject}"`;
}

/** The title becomes the squash commit. The log must not repeat it, because it may hold a forbidden term. */
function checkPullRequestTitle(): string | undefined {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));
  return followsFormat(event.pull_request.title) ? undefined : 'Pull request title refused.';
}
