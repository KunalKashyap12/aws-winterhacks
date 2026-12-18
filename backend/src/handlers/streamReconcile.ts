import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { ITEM_TYPES, ShelterSchema, type ItemType } from '@blanket-run/shared';
import type { DynamoDBStreamEvent } from 'aws-lambda';
import { reconcileShelter } from '../domain/reconcileService.js';
import { NotFoundError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

function parseStreamImage(
  image: Record<string, unknown> | undefined,
): ReturnType<typeof ShelterSchema.safeParse>['data'] | undefined {
  if (!image) {
    return undefined;
  }
  const plain = unmarshall(image as Record<string, AttributeValue>);
  const parsed = ShelterSchema.safeParse(plain);
  return parsed.success ? parsed.data : undefined;
}

export async function handler(event: DynamoDBStreamEvent): Promise<void> {
  const targets = new Map<string, { shelterId: string; itemType: ItemType }>();

  for (const record of event.Records) {
    if (record.eventName !== 'INSERT' && record.eventName !== 'MODIFY') {
      continue;
    }

    const newShelter = parseStreamImage(record.dynamodb?.NewImage);
    const oldShelter = parseStreamImage(record.dynamodb?.OldImage);
    const shelterId = newShelter?.shelterId ?? oldShelter?.shelterId;
    if (!shelterId) {
      continue;
    }

    for (const itemType of ITEM_TYPES) {
      const newRem = newShelter?.remaining[itemType] ?? 0;
      const oldRem = oldShelter?.remaining[itemType] ?? 0;
      if (newRem < 0 || oldRem < 0) {
        targets.set(`${shelterId}:${itemType}`, { shelterId, itemType });
      }
    }
  }

  for (const target of targets.values()) {
    try {
      const applied = await reconcileShelter(target.shelterId, target.itemType);
      logger.info('Reconciled shelter', {
        shelterId: target.shelterId,
        itemType: target.itemType,
        actionsApplied: applied,
      });
    } catch (err) {
      if (err instanceof NotFoundError) {
        logger.info('Skipping reconcile for removed shelter', {
          shelterId: target.shelterId,
          itemType: target.itemType,
        });
        continue;
      }
      throw err;
    }
  }
}
