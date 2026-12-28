# Public on npm, with the repository closed until 1.0.0

The broker is published to the public npm registry as `aws-broker`, under the MIT license. The repository stays private during `0.x`, and nothing is published before `1.0.0`, so unfinished code is not exposed. `1.0.0` ships once a first real application has moved to the broker with its integration tests passing. At that point the repository opens with its full history. From then on every version is published by GitHub Actions with trusted publishing (OIDC) and provenance, never from a developer's machine.

## Considered Options

- **A private registry:** every consumer would need a token in CI and in its Docker build.
- **`0.x` on npm with the repository private:** the tarball would expose the unfinished code, and a private repository generates no provenance.
- **`0.x` on a private registry, moving to npm at `1.0.0`:** two registries, and a change of source in the middle of the first migration.
- **Opening the repository with a squashed history:** safer, but it loses the trail of decisions and pull requests from `0.x`.
- **A scoped name (`@owner/aws-broker`):** the name would be reserved from day one, but npm cannot transfer a scoped package. A change of owner would force every consumer to a new package.

## Consequences

- The history becomes public at `1.0.0`. A secret scanner (gitleaks) runs in CI from the first commit, and no account ID, ARN, queue URL, internal host or name of a private system goes into code, tests, examples, commits, pull requests or issues.
- During `0.x`, consumers install the broker from a `.tgz`, not from npm.
- The unscoped name is only ours once it is published. If someone takes it before `1.0.0`, the package is renamed before the launch.
- Trusted publishing seems to require that the package already exists. The first publication therefore uses a one-day granular token, through the workflow, and the token is deleted right after.
- Versions follow semver, and the commit type decides the bump. After `1.0.0`, `main` publishes `latest`, `homol` publishes `next`, and `develop` publishes nothing.
