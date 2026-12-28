import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** A throwaway repository, to run the checks of CI on a history made for the test. */
export function createRepository(folder: string) {
  // A git hook runs with GIT_DIR set, which would point these commands at the repository of the broker.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

  function git(...args: string[]): string {
    return execFileSync('git', ['-c', 'user.name=Dev', '-c', 'user.email=dev@example.com', ...args], {
      cwd: folder,
      encoding: 'utf8',
      env: { ...env, GIT_CONFIG_GLOBAL: '/dev/null' },
      stdio: 'pipe',
    });
  }

  mkdirSync(folder, { recursive: true });
  git('init', '--quiet', '--initial-branch=develop');

  return {
    git,
    commit(message: string, files: Record<string, string | Buffer>, ...options: string[]): undefined {
      for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(folder, path)), { recursive: true });
        writeFileSync(join(folder, path), content);
      }
      git('add', '--all');
      git('commit', '--quiet', '--allow-empty', '-m', message, ...options);
    },
  };
}
