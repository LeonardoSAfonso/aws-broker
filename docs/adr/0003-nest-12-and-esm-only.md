# Nest 12 and ESM only

The broker supports only Nest 12 (`^12.7.0`) on Node 24 or later, and ships a single ESM build. The applications it was built for already run Nest 12, ESM and Node 24, and Nest 12 itself ships only ESM. Supporting older versions would cost workarounds and tests for applications we do not have. The minimum is 12.7.0 because it fixes the lifecycle hooks of an instance registered more than once, which could start a processor twice, and the reading of metadata in mixins.

## Considered Options

- **Nest 11 and 12, one ESM build**, like most official Nest packages: would require testing both versions and working around the 12.6 and 12.7 fixes, which were not backported to 11.
- **Nest 10.2 to 12, with ESM and CJS builds:** if both builds load in the same process, classes and tokens are duplicated and Nest injection breaks. Node advises against this for new packages.

## Consequences

- An application on Nest 11 must move to 12 before using the broker. There is no plan to support it.
- A CJS application on Nest 12 can load the broker through `require(esm)`, with no guarantee: only ESM is tested. For that reason the broker does not use top-level await, which would break `require`.
- Accepting a new version of Nest or Node is a minor. Dropping a version is a major.
