import { randomUUID } from 'node:crypto';
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { AlternativeShelter, Bundle, ItemType } from '@blanket-run/shared';
import { getDocClient } from '../lib/dynamo.js';
import { getEnv } from '../lib/env.js';
import { computeAlternatives } from './alternatives.js';
import { buildActivityEventItem } from './eventsBuilder.js';
import { getBundleOrThrow, getPointOrThrow, scanAllShelters } from './repositories.js';

export async function getBundleAlternatives(bundleId: string): Promise<AlternativeShelter[]> {
  const bundle = await getBundleOrThrow(bundleId);
  const [point, shelters] = await Promise.all([
    getPointOrThrow(bundle.pointId),
    scanAllShelters(),
  ]);
  return computeAlternatives({
    bundle,
    point,
    shelters,
    excludeShelterId: bundle.shelterId,
  });
}

export async function addBundle(
  pointId: string,
  itemType: ItemType,
  qty: number,
  actorName = 'Admin',
): Promise<Bundle> {
  const env = getEnv();
  const point = await getPointOrThrow(pointId);
  const now = new Date().toISOString();
  const bundleId = `b_${randomUUID().slice(0, 8)}`;

  const bundle: Bundle = {
    bundleId,
    pointId: point.pointId,
    itemType,
    qty,
    status: 'AVAILABLE',
    createdAt: now,
    updatedAt: now,
  };

  const eventItem = buildActivityEventItem(
    'BUNDLE_ADDED',
    actorName,
    {
      bundleId,
      pointId: point.pointId,
      pointName: point.name,
      itemType,
      qty,
    },
    now,
  );

  await getDocClient().send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: env.BUNDLES_TABLE,
            Item: bundle,
            ConditionExpression: 'attribute_not_exists(bundleId)',
          },
        },
        {
          Put: {
            TableName: env.EVENTS_TABLE,
            Item: eventItem,
            ConditionExpression: 'attribute_not_exists(pk) AND attribute_not_exists(sk)',
          },
        },
      ],
    }),
  );

  return bundle;
}
