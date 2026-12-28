import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Refuses a pull request that holds a forbidden term: in an added line, a file name, a commit message, a commit author,
// the title, the description or the name of the branch. The log says where the term is, never which one.
//
// Runs on the merge commit GitHub creates for the pull request: the first parent is the base, the second is the change.
// FORBIDDEN_TERMS has one term per line. A term matches anywhere, ignoring case and accents. Between double quotes, it
// matches only as a whole word.
const terms = (process.env.FORBIDDEN_TERMS ?? '')
  .split('\n')
  .map((line) => normalize(line.trim()))
  .filter((term) => term.replaceAll('"', '') !== '')
  .map(toPattern);

if (terms.length === 0) {
  console.error(
    'FORBIDDEN_TERMS is empty. GitHub gives no secret to a pull request from a fork, and Dependabot has its own secrets.',
  );
  process.exit(1);
}

const found = new Set<string>();

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));
check(event.pull_request.title, 'the pull request title');
check(event.pull_request.body ?? '', 'the pull request description');
check(event.pull_request.head.ref, 'the name of the branch');

for (const commit of git('rev-list', 'HEAD^1..HEAD^2').split('\n').filter(Boolean)) {
  const name = `commit ${commit.slice(0, 10)}`;
  check(git('show', '--no-patch', '--format=%B', commit), `the message of ${name}`);
  check(git('show', '--no-patch', '--format=%an %ae %cn %ce', commit), `the author or committer of ${name}`);
  checkPatch(commit, name);
}

if (git('rev-list', '--min-parents=3', 'HEAD^1..HEAD^2') !== '') {
  console.error(
    'A commit merges more than two parents. git does not show what was written in it, so it is refused.',
  );
  process.exitCode = 1;
}

if (found.size > 0) {
  console.error(`Forbidden term found in:\n${[...found].map((place) => `  - ${place}`).join('\n')}

A new commit does not remove it from the history. Rewrite the commits and force-push.`);
  process.exitCode = 1;
}

function checkPatch(commit: string, name: string) {
  // remerge shows what a merge commit has beyond the merge itself, such as the solution of a conflict.
  const showArgs = ['show', '--format=', '--diff-merges=remerge', '--no-renames', '--diff-filter=d'];
  for (const path of git(...showArgs, '--name-only', '-z', commit)
    .split('\0')
    .filter(Boolean)) {
    const visiblePath = hasTerm(path) ? 'a file whose name has a term' : path;
    check(path, `the name of a file in ${name}`);

    let line = 0;
    let inHunk = false;
    const patch = git(
      ...showArgs,
      '--patch',
      '--unified=0',
      '--text',
      '--no-ext-diff',
      commit,
      '--',
      `:(literal)${path}`,
    );
    for (const text of patch.split('\n')) {
      const hunk = /^@@ -\S+ \+(\d+)/.exec(text);
      if (hunk) {
        line = Number(hunk[1]);
        inHunk = true;
      } else if (inHunk && text.startsWith('+')) {
        check(text.slice(1), `${visiblePath}:${line} in ${name}`);
        line++;
      }
    }
  }
}

function check(text: string, place: string) {
  if (hasTerm(text)) found.add(place);
}

function hasTerm(text: string): boolean {
  const normalized = normalize(text);
  return terms.some((term) => term.test(normalized));
}

/** Also joins what a line break separates, and drops the zero bytes that UTF-16 puts between the letters. */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replaceAll('\0', '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function toPattern(term: string): RegExp {
  const word = /^"(.+)"$/.exec(term)?.[1];
  const escaped = (word ?? term).replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
  return new RegExp(word ? `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])` : escaped, 'u');
}

function git(...args: string[]): string {
  try {
    return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1024 ** 3, stdio: 'pipe' });
  } catch {
    // The original error repeats the arguments and the output, which may hold a term.
    throw new Error(`git ${args[0]} failed`);
  }
}
