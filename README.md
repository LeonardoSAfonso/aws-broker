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

Commit messages follow `<type>(<scope>): <description>`, and a git hook checks them.

The terms used in the code are in the [glossary](GLOSSARY.md), and the decisions are in [docs/adr](docs/adr/).

## License

[MIT](LICENSE)
