import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { ItemType } from '@blanket-run/shared';
import { getDocClient } from '../lib/dynamo.js';
import { getEnv } from '../lib/env.js';
import { logger } from '../lib/logger.js';
import { buildActivityEventItem } from './eventsBuilder.js';
import { planReconcile } from './reconcile.js';
import { getShelterOrThrow, queryBundlesByShelter } from './repositories.js';

export async function reconcileShelter(shelterId: string, itemType: ItemType): Promise<number> {
  const env = getEnv();
  const [shelter, bundles] = await Promise.all([
    getShelterOrThrow(shelterId),
    queryBundlesByShelter(shelterId),
  ]);

  const actions = planReconcile({
    itemType,
    remaining: shelter.remaining[itemType],
    bundles,
  });

  let applied = 0;
  for (const op of actions) {
    const now = new Date().toISOString();
    const isFlag = op.action === 'FLAG';
    const eventItem = buildActivityEventItem(
      isFlag ? 'CLAIM_FLAGGED_AT_RISK' : 'CLAIM_UNFLAGGED',
      'System',
      {
        bundleId: op.bundle.bundleId,
        shelterId: shelter.shelterId,
        shelterName: shelter.name,
        itemType,
        qty: op.bundle.qty,
        claimedByName: op.bundle.claimedByName,
      },
      now,
    );

    try {
      await getDocClient().send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: env.BUNDLES_TABLE,
                Key: { bundleId: op.bundle.bundleId },
                UpdateExpression: isFlag
                  ? 'SET #status = :atRisk, flaggedAt = :now, updatedAt = :now'
                  : 'SET #status = :claimed, updatedAt = :now REMOVE flaggedAt',
                ConditionExpression: isFlag
                  ? '#status = :claimed AND shelterId = :sid'
                  : '#status = :atRisk AND shelterId = :sid',
                ExpressionAttributeNames: { '#status': 'status' },
                ExpressionAttributeValues: isFlag
                  ? { ':atRisk': 'AT_RISK', ':claimed': 'CLAIMED', ':sid': shelterId, ':now': now }
                  : { ':claimed': 'CLAIMED', ':atRisk': 'AT_RISK', ':sid': shelterId, ':now': now },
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
      applied += 1;
    } catch (err) {
      if (err instanceof TransactionCanceledException) {
        logger.info('Skipping stale reconcile action due to concurrent bundle update', {
          bundleId: op.bundle.bundleId,
          action: op.action,
        });
        continue;
      }
      throw err;
    }
  }

  return applied;
}
