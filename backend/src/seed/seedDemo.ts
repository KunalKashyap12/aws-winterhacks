import { BatchWriteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { buildActivityEventItem } from '../domain/eventsBuilder.js';
import { getDocClient } from '../lib/dynamo.js';
import { getEnv } from '../lib/env.js';
import { buildSeedBundles, buildSeedShelters, SEED_POINTS } from './data.js';

async function clearTable(tableName: string, keyNames: readonly string[]): Promise<void> {
  const client = getDocClient();
  let exclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const scanRes = await client.send(
      new ScanCommand({
        TableName: tableName,
        ProjectionExpression: keyNames.map((_, idx) => `#k${String(idx)}`).join(', '),
        ExpressionAttributeNames: Object.fromEntries(
          keyNames.map((name, idx) => [`#k${String(idx)}`, name]),
        ),
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      }),
    );

    const items = scanRes.Items ?? [];
    for (let i = 0; i < items.length; i += 25) {
      const batch = items.slice(i, i + 25);
      await client.send(
        new BatchWriteCommand({
          RequestItems: {
            [tableName]: batch.map((item) => ({
              DeleteRequest: {
                Key: Object.fromEntries(keyNames.map((name) => [name, item[name]])),
              },
            })),
          },
        }),
      );
    }

    exclusiveStartKey = scanRes.LastEvaluatedKey;
  } while (exclusiveStartKey);
}

async function batchPutAll(
  tableName: string,
  items: readonly Record<string, unknown>[],
): Promise<void> {
  const client = getDocClient();
  for (let i = 0; i < items.length; i += 25) {
    const batch = items.slice(i, i + 25);
    await client.send(
      new BatchWriteCommand({
        RequestItems: {
          [tableName]: batch.map((item) => ({
            PutRequest: { Item: item },
          })),
        },
      }),
    );
  }
}

export interface SeedResult {
  pointsCount: number;
  sheltersCount: number;
  bundlesCount: number;
}

export async function seedDemo(): Promise<SeedResult> {
  const env = getEnv();
  const now = new Date().toISOString();

  await Promise.all([
    clearTable(env.POINTS_TABLE, ['pointId']),
    clearTable(env.SHELTERS_TABLE, ['shelterId']),
    clearTable(env.BUNDLES_TABLE, ['bundleId']),
    clearTable(env.EVENTS_TABLE, ['pk', 'sk']),
  ]);

  const shelters = buildSeedShelters(now);
  const bundles = buildSeedBundles(now);
  const pointMap = new Map(SEED_POINTS.map((p) => [p.pointId, p.name]));

  const initialEvents = bundles.slice(0, 4).map((b, idx) => {
    const eventTime = new Date(Date.now() - (4 - idx) * 60000).toISOString();
    return buildActivityEventItem(
      'BUNDLE_ADDED',
      'Coordinator',
      {
        bundleId: b.bundleId,
        pointId: b.pointId,
        pointName: pointMap.get(b.pointId) ?? b.pointId,
        itemType: b.itemType,
        qty: b.qty,
      },
      eventTime,
    );
  });

  await Promise.all([
    batchPutAll(env.POINTS_TABLE, SEED_POINTS),
    batchPutAll(env.SHELTERS_TABLE, shelters),
    batchPutAll(env.BUNDLES_TABLE, bundles),
    batchPutAll(env.EVENTS_TABLE, initialEvents),
  ]);

  return {
    pointsCount: SEED_POINTS.length,
    sheltersCount: shelters.length,
    bundlesCount: bundles.length,
  };
}
