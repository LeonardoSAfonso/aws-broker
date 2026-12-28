import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onlyTsBlocks } from '../support/markdown.js';

const { peerDependencies, peerDependenciesMeta } = JSON.parse(readFileSync('package.json', 'utf8'));
const optionalPeers = Object.keys(peerDependenciesMeta);

/** Outside the repository, so that nothing resolves to its node_modules. */
let folder: string;
let tarball: string;

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'aws-broker-package-'));
  run('pnpm', ['pack', '--pack-destination', folder]);
  const [file] = globSync('*.tgz', { cwd: folder });
  if (!file) throw new Error('pnpm pack wrote no tarball');
  tarball = join(folder, file);
});

afterAll(() => {
  rmSync(folder, { recursive: true });
});

/** Fails with the whole output of the command, since most of these tools write their errors to stdout. */
function run(command: string, args: string[], cwd?: string): string {
  try {
    return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: 'pipe' });
  } catch (error) {
    const { stdout = '', stderr = '' } = error as { stdout?: string; stderr?: string };
    throw new Error(`${command} ${args.join(' ')} failed\n${stdout}${stderr}`, { cause: error });
  }
}

/** An empty TypeScript 6.0 project with the tarball. npm installs the required peers and skips the optional ones. */
function createProject(name: string, ...packages: string[]) {
  const project = join(folder, name);
  mkdirSync(project);
  writeFileSync(join(project, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  writeFileSync(
    join(project, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'es2024',
        module: 'nodenext',
        moduleDetection: 'force',
        types: ['node'],
        strict: true,
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        // With it on, a type that needs a missing optional peer would silently become `any`.
        skipLibCheck: false,
        noEmit: true,
      },
    }),
  );
  const install = ['install', '--no-audit', '--no-fund', '--ignore-scripts'];
  run('npm', [...install, tarball, 'typescript@~6.0.3', '@types/node@24', ...packages], project);
  return {
    folder: project,
    compile: () => run(process.execPath, ['node_modules/typescript/bin/tsc'], project),
  };
}

describe('tarball', () => {
  it('has only the build with sourcemaps, the README and the license', () => {
    const files = run('tar', ['-tzf', tarball])
      .trim()
      .split('\n')
      .map((file) => file.replace('package/', ''));
    const scripts = files.filter((file) => /^dist\/.+\.js$/.test(file));
    const build = scripts.flatMap((file) => [file, `${file}.map`, file.replace(/\.js$/, '.d.ts')]);

    expect(scripts).toContain('dist/index.js');
    expect(files.sort()).toEqual(['LICENSE', 'README.md', 'package.json', ...build].sort());
  });

  it('passes publint', () => {
    run('pnpm', ['publint', 'run', tarball, '--strict']);
  });

  it('passes attw', () => {
    run('pnpm', ['attw', tarball, '--profile', 'esm-only']);
  });
});

it('compiles and loads in an empty project without the optional peers', () => {
  const project = createProject('empty');
  writeFileSync(join(project.folder, 'main.ts'), "import * as broker from 'aws-broker';\nvoid broker;\n");

  const installed = optionalPeers.filter((name) => existsSync(join(project.folder, 'node_modules', name)));
  expect(installed).toEqual([]);
  project.compile();
  run(process.execPath, ['--input-type=module', '--eval', "import 'aws-broker'"], project.folder);
});

it('compiles the ts blocks of the README and of the guides, and the example files', () => {
  const packages = optionalPeers.map((name) => `${name}@${peerDependencies[name]}`);
  const project = createProject('documentation', ...packages);
  // Without this file, tsc would refuse a project that has no example yet.
  writeFileSync(
    join(project.folder, 'entries.ts'),
    "import 'aws-broker/testing';\nimport 'aws-broker/valkey';\n",
  );
  for (const document of globSync(['README.md', 'docs/guides/**/*.md'])) {
    const target = join(project.folder, `${document}.ts`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, onlyTsBlocks(readFileSync(document, 'utf8')));
  }
  if (existsSync('examples')) cpSync('examples', join(project.folder, 'examples'), { recursive: true });

  project.compile();
});
