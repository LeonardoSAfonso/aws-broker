# aws-broker

SQS and SNS messaging for NestJS applications: one connection setup, and messages typed from the publisher to the processor.

> **Under development.** Nothing is published to npm before `1.0.0`, and the package has no behaviour yet.

## Entries

| Import               | For                              | Optional peer it needs |
| -------------------- | -------------------------------- | ---------------------- |
| `aws-broker`         | the application                  | none                   |
| `aws-broker/valkey`  | sharing the circuit between pods | `ioredis`              |
| `aws-broker/testing` | the tests of the application     | `@nestjs/testing`      |

The package is ESM only and needs Node 24 or later, Nest 12 (12.7 or later) and TypeScript 6.0 or later.

## Development

You need Node 24, pnpm 12 and Docker.

```sh
pnpm install
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

The integration tests run against the AWS Emulator and a Valkey, both in Docker:

```sh
pnpm services:up
pnpm test:integration
pnpm services:down
```

- The first `services:up` builds the emulator image, which downloads a package of about 320 MB.
- The emulator writes its certificate to `.aws-emulator/` as the user with ID 1000. If `id -u` shows another number, run `export HOST_UID=$(id -u) HOST_GID=$(id -g)` first.
- The emulator creates a new certificate on every start. The Vitest configuration already makes the tests trust it. For another Node process, set `NODE_EXTRA_CA_CERTS=.aws-emulator/9297/ca.pem`.
- The emulator uses port 9297 and Valkey uses port 6379, on the loopback only.

Two more suites run in CI:

```sh
pnpm test:package
pnpm test:secrets
```

- `test:package` installs the tarball in an empty project, and compiles the `ts` blocks of this file and of `docs/guides`, and the files in `examples`.
- `test:secrets` checks the secret scan, `scripts/scan-secrets.ts`, with the rules in `.gitleaks.toml`. Both need [gitleaks](https://github.com/gitleaks/gitleaks) on the `PATH`.

The first line of a commit message and the title of a pull request follow `<type>(<scope>): <description>`, without a ticket key. A git hook checks the first, and CI the second.

### Repository settings that CI needs

- `develop` is the default branch. The weekly run and the security updates only use the default branch.
- A squash merge takes its message from the title of the pull request.
- The secret `FORBIDDEN_TERMS` exists twice, for Actions and for Dependabot, because GitHub keeps them apart. It has one term per line. A term matches anywhere, ignoring case and accents, and a term between double quotes matches only as a whole word. Without the list, the check fails.

The terms used in the code are in the [glossary](GLOSSARY.md), and the decisions are in [docs/adr](docs/adr/).

## License

[MIT](LICENSE)

```ts
const port: number = 'not a number';
```
