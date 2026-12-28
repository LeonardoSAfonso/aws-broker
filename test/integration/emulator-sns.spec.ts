import { PublishCommand } from '@aws-sdk/client-sns';
import { ReceiveMessageCommand } from '@aws-sdk/client-sqs';
import { afterAll, describe, expect, it } from 'vitest';
import { createTestResources } from '../support/resources.js';

const resources = createTestResources();
const { sns, sqs } = resources;

afterAll(() => resources.deleteAll());

describe('topic with a subscribed queue on the emulator', () => {
  it('delivers a published message to the queue inside the SNS envelope', async () => {
    const topicArn = await resources.createTopic('postings');
    const queue = await resources.createSubscribedQueue('postings-audit', topicArn);

    const { MessageId } = await sns.send(
      new PublishCommand({
        TopicArn: topicArn,
        Message: '{"postingId":7}',
        MessageAttributes: { origin: { DataType: 'String', StringValue: 'test' } },
      }),
    );
    const { Messages: [message] = [] } = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: queue.url,
        WaitTimeSeconds: 10,
        MessageAttributeNames: ['All'],
      }),
    );

    expect(JSON.parse(message?.Body ?? '')).toMatchObject({
      Type: 'Notification',
      MessageId,
      TopicArn: topicArn,
      Message: '{"postingId":7}',
      Timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/),
      MessageAttributes: { origin: { Type: 'String', Value: 'test' } },
    });
    // Without raw delivery, the attributes travel only inside the envelope.
    expect(message?.MessageAttributes).toBeUndefined();
  });
});
