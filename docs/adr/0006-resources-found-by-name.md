# Resources found by name, with an environment suffix

The broker reaches a queue or a topic through the contract name plus an environment suffix, set once in the configuration (`orders` with `-staging` becomes `orders-staging`). The queue URL comes from `GetQueueUrl`, and the topic ARN is built from the region and the account. The application gives a URL or an ARN only for what falls outside the pattern. We chose this so that registering a queue needs no configuration of its own.

## Considered Options

- **URL and ARN always given by the application:** nothing implicit, but one environment variable per queue and per DLQ, and a registration that can never do without the factory.
- **Environment variable with a name derived from the contract:** works the same for queues and topics, but the broker would read the environment behind the back of the application's validated configuration.

## Consequences

- The contract name now depends on how the infrastructure names its resources. Renaming a contract changes the resource the application looks for.
- A wrong suffix points to another environment. The startup check only catches it if the resource does not exist or the IAM role has no access to it.
- The IAM role needs `sqs:GetQueueUrl`, and an application that publishes to a topic provides the account number or the ARN.
