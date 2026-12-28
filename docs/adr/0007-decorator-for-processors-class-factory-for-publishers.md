# Decorator for processors, class factory for publishers

A processor is a plain class marked with `@Processor(contract)`, with no base class. A publisher is a class generated from the contract: `class OrderPublisher extends PublisherFor(orderContract) {}`. The two forms differ on purpose. A processor holds application code and dependencies, and the decorator checks its type without interfering with the constructor. A publisher holds no application code, and the factory already provides the methods with the contract's types.

## Considered Options

- **Factory for both** (`extends ProcessorFor(contract)`): symmetric, but TypeScript does not infer the body in the subclass method, which was the expected gain. Without `@Injectable()`, the application starts with `undefined` dependencies and fails on every message.
- **Decorator and generic base class for both:** the contract appears twice in each class, and the constructor needs `super()`.
- **Publisher injected by contract, with no class** (`@InjectPublisher(contract)`): less code, but the compiler does not check the parameter type, and the startup check cannot point out a publishing queue that has no publisher.

## Consequences

- The body in `process` needs a type annotation. The decorator rejects, at compile time, the body of another contract.
- An optional hook with a misspelled name compiles and is ignored. The invalid message goes to the DLQ, and the circuit probes the recovery with one message at a time.
- A batch processor can be added later with another decorator, without changing the single-message one.
