import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  ReceiveMessageCommand,
  SendMessageCommand,
} from '@aws-sdk/client-sqs';
import { afterAll, describe, expect, it } from 'vitest';
import { createTestResources, type TestQueue } from '../support/resources.js';

const resources = createTestResources();
const { sqs } = resources;

afterAll(() => resources.deleteAll());

async function send(queue: TestQueue, group: string, ...bodies: string[]) {
  for (const body of bodies) {
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: queue.url,
        MessageBody: body,
        MessageGroupId: group,
        MessageDeduplicationId: body,
      }),
    );
  }
}

/** Receives one message at a time, as the broker does on FIFO. */
async function receive(queue: TestQueue) {
  const { Messages: [message] = [] } = await sqs.send(
    new ReceiveMessageCommand({
      QueueUrl: queue.url,
      MaxNumberOfMessages: 1,
      MessageSystemAttributeNames: ['ApproximateReceiveCount', 'MessageGroupId'],
    }),
  );
  return message;
}

async function remove(queue: TestQueue, receiptHandle: string | undefined) {
  await sqs.send(new DeleteMessageCommand({ QueueUrl: queue.url, ReceiptHandle: receiptHandle }));
}

async function changeVisibility(queue: TestQueue, receiptHandle: string | undefined, seconds: number) {
  await sqs.send(
    new ChangeMessageVisibilityCommand({
      QueueUrl: queue.url,
      ReceiptHandle: receiptHandle,
      VisibilityTimeout: seconds,
    }),
  );
}

describe('FIFO queue on the emulator', () => {
  it('delivers a group in the order it was sent', async () => {
    const queue = await resources.createQueue('order.fifo');
    await send(queue, 'a', 'a1', 'a2', 'a3');

    const bodies: Array<string | undefined> = [];
    for (let i = 0; i < 3; i++) {
      const message = await receive(queue);
      bodies.push(message?.Body);
      await remove(queue, message?.ReceiptHandle);
    }

    expect(bodies).toEqual(['a1', 'a2', 'a3']);
  });

  it('holds a group while one of its messages is in flight, and delivers another group', async () => {
    const queue = await resources.createQueue('held.fifo');
    await send(queue, 'a', 'a1', 'a2');
    const first = await receive(queue);
    await send(queue, 'b', 'b1');

    expect(first?.Body).toBe('a1');
    expect((await receive(queue))?.Body).toBe('b1');
    expect(await receive(queue)).toBeUndefined();

    await remove(queue, first?.ReceiptHandle);
    expect((await receive(queue))?.Body).toBe('a2');
  });

  it('delivers a returned message again before the rest of its group', async () => {
    const queue = await resources.createQueue('returned.fifo');
    await send(queue, 'a', 'a1', 'a2');

    await changeVisibility(queue, (await receive(queue))?.ReceiptHandle, 0);

    expect(await receive(queue)).toMatchObject({ Body: 'a1', Attributes: { ApproximateReceiveCount: '2' } });
  });

  it('keeps the group held when the visibility is extended', async () => {
    const queue = await resources.createQueue('extended.fifo', { VisibilityTimeout: '2' });
    await send(queue, 'a', 'a1', 'a2');

    await changeVisibility(queue, (await receive(queue))?.ReceiptHandle, 60);
    await new Promise((resolve) => setTimeout(resolve, 3_000));

    expect(await receive(queue)).toBeUndefined();
  });
});
