# AWS Broker

An installable library that gives NestJS applications one place to exchange messages through AWS SQS and SNS, from a single connection setup.

## Language

**Broker**:
The library, and the single point where an application sets up its AWS connection once for every queue and topic.
_Avoid_: connector, client

**Queue**:
An SQS queue the application consumes messages from, publishes messages to, or both.
_Avoid_: channel

**Topic**:
An SNS topic the application publishes messages to.
_Avoid_: channel

**Message**:
The unit that travels through a queue or a topic.
_Avoid_: notification, event (for the thing that travels)

**Processor**:
The class that consumes the messages of a queue.
_Avoid_: consumer, handler, listener, worker

**Publisher**:
The class that publishes messages to a queue or a topic.
_Avoid_: producer, emitter, notifier

**Group**:
The messages of a FIFO queue or topic that must be delivered in order, one at a time.
_Avoid_: partition

**Batch**:
A set of messages the application sends at once to the same queue or topic.
_Avoid_: bulk

**Contract**:
The agreement on what travels through a queue or a topic: its name and the shape of the message body. Each queue or topic has exactly one.
_Avoid_: DTO, queue definition, message type

**Logical name**:
The name of the queue or topic in the contract, the same in every environment.
_Avoid_: alias, nickname

**Physical name**:
The name of the resource in AWS: usually the logical name plus the environment suffix.
_Avoid_: real name, full name

**Usage**:
What the application does with a queue: consumes, publishes, or both.
_Avoid_: role (that is an IAM role), queue type, mode

**Invalid message**:
A message whose body is not JSON or does not follow the queue's contract. Trying again does not make it valid.
_Avoid_: failed message, corrupted message

**Attribute**:
A piece of metadata that travels with the message outside its body and is not part of the contract.
_Avoid_: header

**Envelope**:
The wrapping a topic puts around the body when it delivers a message to a queue.
_Avoid_: wrapper, notification

**Outcome**:
How the handling of a message ended: success, error, timeout, unavailability, rejection, deferral or invalid message.
_Avoid_: status, return value

**Unavailability**:
A failure of an outside service that kept the processor from handling the message and that may go away by itself.
_Avoid_: transient error, upstream error

**Rejection**:
The processor's decision that trying the message again is pointless. The message goes to the DLQ without waiting for its attempts to run out.
_Avoid_: fatal error, permanent error, refusal

**Deferral**:
The return of a message to its queue because it cannot be handled now, although nothing failed.
_Avoid_: retry, rescheduling
