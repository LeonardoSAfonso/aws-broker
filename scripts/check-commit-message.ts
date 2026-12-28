import { readFileSync } from 'node:fs';

const TYPES = ['feat', 'fix', 'perf', 'revert', 'refactor', 'docs', 'test', 'build', 'ci', 'chore'];
const TICKET_KEY = '[A-Z][A-Z0-9]*-\\d';
const FORMAT = new RegExp(
  `^(?:${TYPES.join('|')})(?:\\((?!${TICKET_KEY})[^()\\s]+\\))?!?: (?!${TICKET_KEY})\\S`,
);
/** Subjects git writes by itself: a merge, and the commits that an autosquash rebase folds away. */
const WRITTEN_BY_GIT = /^(?:Merge |fixup! |squash! |amend! )/;

const [file] = process.argv.slice(2);
if (!file) throw new Error('Usage: node scripts/check-commit-message.ts <message file>');

const subject =
  readFileSync(file, 'utf8')
    .split('\n')
    .find((line) => line.trim() !== '' && !line.startsWith('#')) ?? '';

if (!WRITTEN_BY_GIT.test(subject) && !FORMAT.test(subject)) {
  console.error(`Commit message refused: "${subject}"

Expected: <type>(<scope>): <description>
  - type: ${TYPES.join(', ')}
  - the scope is optional, and "!" before the colon marks a breaking change
  - neither the scope nor the description starts with a ticket key

Example: feat(fifo): keep the order inside a group`);
  process.exitCode = 1;
}
