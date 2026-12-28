# Our own consumption loop instead of `sqs-consumer`

The broker consumes queues with its own code on top of `@aws-sdk/client-sqs`, for standard and FIFO queues, instead of using `sqs-consumer`. That library is not tested with FIFO, which is part of v1, and would leave almost all the work to the broker in that case: deleting, changing visibility and keeping the order of each message. On a standard queue it only fetches more messages when the whole batch ends, so one slow message leaves the other slots idle.

## Considered Options

- **`sqs-consumer` for everything:** less code on the standard path, but at most 10 messages in parallel per consumer, and pausing and stopping need workarounds.
- **`sqs-consumer` for standard and our own code for FIFO:** our own loop would be written anyway, and the two kinds of queue would behave differently on errors and on shutdown.

## Consequences

- The receive loop, the delete, the visibility and the shutdown are the broker's responsibility. Bugs that `sqs-consumer` has already fixed become mandatory test cases.
- On FIFO, the broker receives one message at a time and lets SQS guarantee the group order. That costs more calls and throughput than receiving in batches. In return, the broker holds no waiting messages, which would use up attempts without being processed.
