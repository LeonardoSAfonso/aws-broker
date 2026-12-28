# In-memory circuit, with optional Valkey

By default, the circuit breaker of a queue keeps its state in the memory of each pod. An application that wants its pods to pause together hands the broker the `ioredis` connection it already has, and the open circuit and the recovery probe become shared through Valkey. Valkey is not required because the broker depends only on SQS and SNS, and an application with one replica and no Valkey should get a working circuit without new infrastructure.

## Considered Options

- **In memory only:** no new dependency, but each pod finds out about the outage by itself, all of them probe the recovery at the same time, and a restart closes the circuit.
- **Valkey required:** a single behaviour, but every application with a circuit would need a Valkey.
- **Failure count shared as well:** the circuit would open sooner with many pods, but it would write to Valkey on every message, because a success resets the count.
- **The broker opens its own Valkey connection:** the application would not depend on `ioredis`, but the broker would have to configure the host, TLS, cluster and credentials the application already configures.

## Consequences

- `ioredis` becomes part of the public API as an optional peer. Changing the client or raising its minimum major is a major change of the broker.
- There are two behaviours to test and document: per pod and shared.
- With Valkey, each pod still counts its own failures, and the first to reach the limit opens the circuit for all. Only one pod probes the recovery, under a lock that expires if the pod dies.
- If Valkey goes down, consumption continues with the in-memory state. During that time the pods may diverge.
