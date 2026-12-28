import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// Scans the history of HEAD with gitleaks, twice: with its default rules, and with the ones in .gitleaks.toml. They are
// apart because the default rules come with a list of files to skip, which would apply to ours too.
//
// gitleaks writes the author and the text around a secret, even with --redact. This prints only where the secret is, and
// in CI not even the file name, which may hold a forbidden term.

interface Finding {
  RuleID: string;
  Commit: string;
  File: string;
  StartLine: number;
}

const findings = [
  ...gitleaks([], { GITLEAKS_CONFIG_TOML: '[extend]\nuseDefault = true' }),
  ...gitleaks(['--config', join(import.meta.dirname, '../.gitleaks.toml')]),
];

if (findings.length > 0) {
  const places = findings.map(({ RuleID, Commit, File, StartLine }) => {
    const file = process.env.CI ? 'a file' : File.replace(/^b\//, '');
    return `  - ${RuleID} in ${file}:${StartLine}, commit ${Commit.slice(0, 10)}`;
  });
  console.error(`Secret or AWS identifier found:\n${places.join('\n')}

Run "node scripts/scan-secrets.ts" on your machine to see the file names. A new commit does not remove it from the
history: revoke the secret, rewrite the commits and force-push. For a false positive, add its fingerprint
(<commit>:<file>:<rule>:<line>) to .gitleaksignore.`);
  process.exitCode = 1;
} else {
  console.log('No secret found.');
}

function gitleaks(options: string[], env: NodeJS.ProcessEnv = {}): Finding[] {
  // --text shows the files that .gitattributes or git take as binary. remerge shows what was written while solving the
  // conflicts of a merge. A comment in the code cannot turn a rule off, only .gitleaksignore can.
  const { status, stdout, stderr, error } = spawnSync(
    'gitleaks',
    [
      ...['git', '--log-opts=--text --diff-merges=remerge HEAD', '--ignore-gitleaks-allow', '--redact'],
      ...['--no-banner', '--log-level=error', '--exit-code=2', '--report-format=json', '--report-path=-'],
      ...options,
    ],
    { encoding: 'utf8', maxBuffer: 1024 ** 3, env: { ...process.env, ...env } },
  );
  // When git fails, gitleaks still ends with success. The only sign is what it writes to the log.
  if (error || (status !== 0 && status !== 2) || stderr !== '') {
    throw new Error(`gitleaks failed\n${stderr}`, { cause: error });
  }
  return JSON.parse(stdout);
}
