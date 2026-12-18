import {
  DescribeStreamCommand,
  DynamoDBStreamsClient,
  GetRecordsCommand,
  GetShardIteratorCommand,
  ListStreamsCommand,
  type _Record,
} from '@aws-sdk/client-dynamodb-streams';
import type { DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';

process.env['DYNAMODB_ENDPOINT'] ??= 'http://localhost:8000';
process.env['AWS_REGION'] ??= 'ap-south-1';

const SHELTERS_TABLE = process.env['SHELTERS_TABLE'] ?? 'blanket-run-shelters';
const POLL_INTERVAL_MS = 1000;

function toLambdaStreamEvent(records: readonly _Record[], streamArn: string): DynamoDBStreamEvent {
  return {
    Records: records.map((rec): DynamoDBRecord => {
      const converted: DynamoDBRecord = {
        eventSource: 'aws:dynamodb',
        eventSourceARN: streamArn,
      };
      if (rec.eventID) converted.eventID = rec.eventID;
      if (rec.eventName) converted.eventName = rec.eventName;
      if (rec.eventVersion) converted.eventVersion = rec.eventVersion;
      if (rec.awsRegion) converted.awsRegion = rec.awsRegion;
      if (rec.dynamodb) {
        converted.dynamodb = rec.dynamodb as NonNullable<DynamoDBRecord['dynamodb']>;
      }
      return converted;
    }),
  };
}

async function main(): Promise<void> {
  const { handler: streamReconcileHandler } =
    await import('../backend/src/handlers/streamReconcile.js');

  const streamsClient = new DynamoDBStreamsClient({
    region: process.env['AWS_REGION'] ?? 'ap-south-1',
    endpoint: process.env['DYNAMODB_ENDPOINT'] ?? 'http://localhost:8000',
    credentials: {
      accessKeyId: 'local',
      secretAccessKey: 'local',
    },
  });

  const listRes = await streamsClient.send(new ListStreamsCommand({ TableName: SHELTERS_TABLE }));
  const streamArn = listRes.Streams?.[0]?.StreamArn;
  if (!streamArn) {
    throw new Error(`No DynamoDB stream found for table ${SHELTERS_TABLE}`);
  }

  console.log(`Polling DynamoDB Local stream for ${SHELTERS_TABLE}: ${streamArn}`);

  const iterators = new Map<string, string>();
  const controller = new AbortController();
  process.on('SIGINT', () => {
    controller.abort();
  });
  process.on('SIGTERM', () => {
    controller.abort();
  });

  while (!controller.signal.aborted) {
    const desc = await streamsClient.send(new DescribeStreamCommand({ StreamArn: streamArn }));
    const shards = desc.StreamDescription?.Shards ?? [];

    for (const shard of shards) {
      const shardId = shard.ShardId;
      if (!shardId) continue;

      if (!iterators.has(shardId)) {
        const iterRes = await streamsClient.send(
          new GetShardIteratorCommand({
            StreamArn: streamArn,
            ShardId: shardId,
            ShardIteratorType: 'TRIM_HORIZON',
          }),
        );
        if (iterRes.ShardIterator) {
          iterators.set(shardId, iterRes.ShardIterator);
        }
      }

      const currentIter = iterators.get(shardId);
      if (!currentIter) continue;

      try {
        const recRes = await streamsClient.send(
          new GetRecordsCommand({ ShardIterator: currentIter, Limit: 25 }),
        );

        if (recRes.NextShardIterator) {
          iterators.set(shardId, recRes.NextShardIterator);
        } else {
          iterators.delete(shardId);
        }

        const records = recRes.Records ?? [];
        if (records.length > 0) {
          await streamReconcileHandler(toLambdaStreamEvent(records, streamArn));
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'TrimmedDataAccessException' || name === 'ExpiredIteratorException') {
          iterators.delete(shardId);
          continue;
        }
        throw err;
      }
    }

    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
