import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { NonNegativeItemCounts, Shelter } from '@blanket-run/shared';
import { getDocClient } from '../lib/dynamo.js';
import { getEnv } from '../lib/env.js';
import { ConflictError } from '../lib/errors.js';
import { buildActivityEventItem } from './eventsBuilder.js';
import { getShelterOrThrow } from './repositories.js';
import { buildUpdateNeedsShelterUpdate } from './shelterExpressions.js';

export async function updateShelterNeeds(
  shelterId: string,
  newNeeds: NonNegativeItemCounts,
  actorName = 'Admin',
): Promise<Shelter> {
  const env = getEnv();

  for (let attempt = 0; attempt < 2; attempt++) {
    const shelter = await getShelterOrThrow(shelterId);
    const now = new Date().toISOString();
    const update = buildUpdateNeedsShelterUpdate(shelter.needs, newNeeds, now);
    const eventItem = buildActivityEventItem(
      'SHELTER_NEEDS_UPDATED',
      actorName,
      {
        shelterId: shelter.shelterId,
        shelterName: shelter.name,
        previousNeeds: shelter.needs,
        needs: newNeeds,
      },
      now,
    );

    try {
      await getDocClient().send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: env.SHELTERS_TABLE,
                Key: { shelterId: shelter.shelterId },
                UpdateExpression: update.UpdateExpression,
                ConditionExpression: update.ConditionExpression,
                ExpressionAttributeValues: update.ExpressionAttributeValues,
                ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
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
      return await getShelterOrThrow(shelterId);
    } catch (err) {
      if (err instanceof TransactionCanceledException && attempt === 0) {
        continue;
      }
      if (err instanceof TransactionCanceledException) {
        throw new ConflictError('Shelter was updated concurrently; please retry');
      }
      throw err;
    }
  }

  return getShelterOrThrow(shelterId);
}
