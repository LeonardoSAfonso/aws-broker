# zod in the message contract, instead of Standard Schema

The contract of each queue or topic takes a zod 4 schema, and the broker lists zod in `peerDependencies`. Nest 12 accepts any library through the Standard Schema interface, but the applications the broker was built for already use zod 4. With zod itself, the reason a message is refused carries the `code` of each issue, which Standard Schema does not guarantee.

## Considered Options

- **Standard Schema:** would accept zod, Valibot and ArkType without pinning a version of any of them. It only guarantees `message` and `path` on an issue, and `message` cannot be logged because it may contain personal data.
- **class-validator:** needs one class per message plus `class-transformer`, and the type does not come from the schema.

## Consequences

- A new major of zod requires a new major of the broker, and applications move together with it.
- Applications that validate with another library must install zod to use the broker.
- Moving to Standard Schema later is possible, but it changes `peerDependencies` and the refusal reason.
