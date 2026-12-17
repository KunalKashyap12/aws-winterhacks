import { GetCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import {
  BUNDLES_SHELTER_INDEX,
  BundleSchema,
  EVENTS_FEED_PK,
  PointSchema,
  ShelterSchema,
  ActivityEventSchema,
  type ActivityEvent,
  type Bundle,
  type Point,
  type Shelter,
} from '@blanket-run/shared';
import { getDocClient } from '../lib/dynamo.js';
import { getEnv } from '../lib/env.js';
import { NotFoundError } from '../lib/errors.js';

export async function getBundleOrThrow(bundleId: string): Promise<Bundle> {
  const env = getEnv();
  const res = await getDocClient().send(
    new GetCommand({
      TableName: env.BUNDLES_TABLE,
      Key: { bundleId },
      ConsistentRead: true,
    }),
  );
  if (!res.Item) {
    throw new NotFoundError(`Bundle not found: ${bundleId}`);
  }
  return BundleSchema.parse(res.Item);
}

export async function getPointOrThrow(pointId: string): Promise<Point> {
  const env = getEnv();
  const res = await getDocClient().send(
    new GetCommand({
      TableName: env.POINTS_TABLE,
      Key: { pointId },
      ConsistentRead: true,
    }),
  );
  if (!res.Item) {
    throw new NotFoundError(`Collection point not found: ${pointId}`);
  }
  return PointSchema.parse(res.Item);
}

export async function getShelterOrThrow(shelterId: string): Promise<Shelter> {
  const env = getEnv();
  const res = await getDocClient().send(
    new GetCommand({
      TableName: env.SHELTERS_TABLE,
      Key: { shelterId },
      ConsistentRead: true,
    }),
  );
  if (!res.Item) {
    throw new NotFoundError(`Shelter not found: ${shelterId}`);
  }
  return ShelterSchema.parse(res.Item);
}

export async function scanAllPoints(): Promise<Point[]> {
  const env = getEnv();
  const items: Point[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await getDocClient().send(
      new ScanCommand({
        TableName: env.POINTS_TABLE,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      }),
    );
    for (const item of res.Items ?? []) {
      items.push(PointSchema.parse(item));
    }
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);
  return items.sort((a, b) => a.pointId.localeCompare(b.pointId));
}

export async function scanAllShelters(): Promise<Shelter[]> {
  const env = getEnv();
  const items: Shelter[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await getDocClient().send(
      new ScanCommand({
        TableName: env.SHELTERS_TABLE,
        ConsistentRead: true,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      }),
    );
    for (const item of res.Items ?? []) {
      items.push(ShelterSchema.parse(item));
    }
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);
  return items.sort((a, b) => a.shelterId.localeCompare(b.shelterId));
}

export async function scanAllBundles(): Promise<Bundle[]> {
  const env = getEnv();
  const items: Bundle[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await getDocClient().send(
      new ScanCommand({
        TableName: env.BUNDLES_TABLE,
        ConsistentRead: true,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      }),
    );
    for (const item of res.Items ?? []) {
      items.push(BundleSchema.parse(item));
    }
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);
  return items.sort((a, b) => a.bundleId.localeCompare(b.bundleId));
}

export async function queryBundlesByShelter(shelterId: string): Promise<Bundle[]> {
  const env = getEnv();
  const items: Bundle[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;
  do {
    const res = await getDocClient().send(
      new QueryCommand({
        TableName: env.BUNDLES_TABLE,
        IndexName: BUNDLES_SHELTER_INDEX,
        KeyConditionExpression: 'shelterId = :sid',
        ExpressionAttributeValues: { ':sid': shelterId },
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      }),
    );
    for (const item of res.Items ?? []) {
      items.push(BundleSchema.parse(item));
    }
    exclusiveStartKey = res.LastEvaluatedKey;
  } while (exclusiveStartKey);
  return items;
}

export async function queryLatestEvents(limit: number): Promise<ActivityEvent[]> {
  const env = getEnv();
  const res = await getDocClient().send(
    new QueryCommand({
      TableName: env.EVENTS_TABLE,
      KeyConditionExpression: 'pk = :pk',
      ExpressionAttributeValues: { ':pk': EVENTS_FEED_PK },
      ScanIndexForward: false,
      Limit: limit,
    }),
  );
  return (res.Items ?? []).map((item) => ActivityEventSchema.parse(item));
}
