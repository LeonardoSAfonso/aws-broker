import { randomBytes } from 'node:crypto';
import {
  CreateTopicCommand,
  DeleteTopicCommand,
  SNSClient,
  type SNSClientConfig,
  SubscribeCommand,
} from '@aws-sdk/client-sns';
import {
  CreateQueueCommand,
  type CreateQueueCommandInput,
  DeleteQueueCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';

const REGION = 'us-east-1';
/** The emulator always acts as this account. */
const ACCOUNT_ID = '000000000000';

const connection = {
  region: REGION,
  endpoint: 'https://127.0.0.1:9297',
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
} satisfies SNSClientConfig;

export interface TestQueue {
  url: string;
  arn: string;
}

function queueArn(physicalName: string): string {
  return `arn:aws:sqs:${REGION}:${ACCOUNT_ID}:${physicalName}`;
}

/**
 * Queues and topics of one test file. Names get a random suffix, so files can run in parallel, and `deleteAll` belongs
 * in the file's `afterAll`.
 */
export function createTestResources() {
  const suffix = `-${randomBytes(6).toString('hex')}`;
  const sqs = new SQSClient(connection);
  const sns = new SNSClient(connection);
  const deletions: Array<() => Promise<unknown>> = [];

  /** The suffix goes before `.fifo`, which AWS requires at the end of the name. */
  function physicalName(logicalName: string): string {
    return logicalName.endsWith('.fifo')
      ? `${logicalName.slice(0, -'.fifo'.length)}${suffix}.fifo`
      : `${logicalName}${suffix}`;
  }

  return {
    sqs,
    sns,

    async createQueue(
      logicalName: string,
      attributes: CreateQueueCommandInput['Attributes'] = {},
    ): Promise<TestQueue> {
      const name = physicalName(logicalName);
      const { QueueUrl: url } = await sqs.send(
        new CreateQueueCommand({
          QueueName: name,
          Attributes: { ...(name.endsWith('.fifo') && { FifoQueue: 'true' }), ...attributes },
        }),
      );
      if (!url) throw new Error(`No URL for the queue ${name}`);
      deletions.push(() => sqs.send(new DeleteQueueCommand({ QueueUrl: url })));
      return { url, arn: queueArn(name) };
    },

    /** Creates a topic and returns its ARN. */
    async createTopic(logicalName: string): Promise<string> {
      const name = physicalName(logicalName);
      const { TopicArn: arn } = await sns.send(
        new CreateTopicCommand({
          Name: name,
          Attributes: name.endsWith('.fifo') ? { FifoTopic: 'true' } : {},
        }),
      );
      if (!arn) throw new Error(`No ARN for the topic ${name}`);
      deletions.push(() => sns.send(new DeleteTopicCommand({ TopicArn: arn })));
      return arn;
    },

    /** Creates a queue subscribed to the topic, with the policy that lets SNS send to it. */
    async createSubscribedQueue(logicalName: string, topicArn: string): Promise<TestQueue> {
      const queue = await this.createQueue(logicalName, {
        Policy: JSON.stringify({
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: { Service: 'sns.amazonaws.com' },
              Action: 'sqs:SendMessage',
              Resource: queueArn(physicalName(logicalName)),
              Condition: { ArnEquals: { 'aws:SourceArn': topicArn } },
            },
          ],
        }),
      });
      await sns.send(new SubscribeCommand({ TopicArn: topicArn, Protocol: 'sqs', Endpoint: queue.arn }));
      return queue;
    },

    /** Tries every deletion, even when one fails, and then closes the clients. */
    async deleteAll(): Promise<void> {
      const results = await Promise.allSettled(deletions.splice(0).map((remove) => remove()));
      sqs.destroy();
      sns.destroy();
      const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []));
      if (errors.length > 0) throw new AggregateError(errors, 'Some test resources were not deleted');
    },
  };
}
