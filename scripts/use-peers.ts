import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Changes package.json and the lockfile, so CI is the place to run it: node scripts/use-peers.ts minimum|latest
const [end] = process.argv.slice(2);
const peers = Object.entries<string>(JSON.parse(readFileSync('package.json', 'utf8')).peerDependencies);

if (end === 'minimum') {
  // The lowest version of a range is the first one in it: 5.11.1 in "^5.11.1 || ^6.0.0".
  const minimums = peers.map(([name, range]) => {
    const minimum = /\d+\.\d+\.\d+/.exec(range)?.[0];
    if (!minimum) throw new Error(`No full version in the range of ${name}: ${range}`);
    return `${name}@${minimum}`;
  });
  pnpm('add', '--save-dev', '--save-exact', ...minimums);
} else if (end === 'latest') {
  pnpm('update', ...peers.map(([name]) => name));
} else {
  throw new Error('Usage: node scripts/use-peers.ts minimum|latest');
}

pnpm('list', ...peers.map(([name]) => name));

function pnpm(...args: string[]) {
  execFileSync('pnpm', args, { stdio: 'inherit' });
}
