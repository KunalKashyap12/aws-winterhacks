import type { ItemCounts, ItemType } from '@blanket-run/shared';

export interface ShelterUpdateParams {
  UpdateExpression: string;
  ConditionExpression: string;
  ExpressionAttributeNames: Record<string, string>;
  ExpressionAttributeValues: Record<string, unknown>;
}

/**
 * Centralizes all DynamoDB UpdateExpressions for Shelters so the invariant
 * `remaining = needs - reserved` is maintained atomically on every write path.
 */
export function buildReserveShelterUpdate(
  itemType: ItemType,
  qty: number,
  now: string,
): ShelterUpdateParams {
  return {
    UpdateExpression:
      'SET reserved.#t = reserved.#t + :qty, remaining.#t = remaining.#t - :qty, updatedAt = :now',
    ConditionExpression: 'attribute_exists(shelterId) AND remaining.#t >= :qty',
    ExpressionAttributeNames: { '#t': itemType },
    ExpressionAttributeValues: { ':qty': qty, ':now': now },
  };
}

export function buildReleaseShelterUpdate(
  itemType: ItemType,
  qty: number,
  now: string,
): ShelterUpdateParams {
  return {
    UpdateExpression:
      'SET reserved.#t = reserved.#t - :qty, remaining.#t = remaining.#t + :qty, updatedAt = :now',
    ConditionExpression: 'attribute_exists(shelterId) AND reserved.#t >= :qty',
    ExpressionAttributeNames: { '#t': itemType },
    ExpressionAttributeValues: { ':qty': qty, ':now': now },
  };
}

export function buildDeliverShelterUpdate(
  itemType: ItemType,
  qty: number,
  now: string,
): ShelterUpdateParams {
  return {
    UpdateExpression:
      'SET needs.#t = needs.#t - :qty, reserved.#t = reserved.#t - :qty, delivered.#t = delivered.#t + :qty, updatedAt = :now',
    ConditionExpression:
      'attribute_exists(shelterId) AND reserved.#t >= :qty AND needs.#t >= :qty',
    ExpressionAttributeNames: { '#t': itemType },
    ExpressionAttributeValues: { ':qty': qty, ':now': now },
  };
}

export function buildUpdateNeedsShelterUpdate(
  oldNeeds: ItemCounts,
  newNeeds: ItemCounts,
  now: string,
): ShelterUpdateParams {
  const deltaBlanket = newNeeds.blanket - oldNeeds.blanket;
  const deltaJacket = newNeeds.jacket - oldNeeds.jacket;

  return {
    UpdateExpression:
      'SET needs.blanket = :nb, needs.jacket = :nj, remaining.blanket = remaining.blanket + :db, remaining.jacket = remaining.jacket + :dj, updatedAt = :now',
    ConditionExpression:
      'attribute_exists(shelterId) AND needs.blanket = :ob AND needs.jacket = :oj',
    ExpressionAttributeNames: {},
    ExpressionAttributeValues: {
      ':nb': newNeeds.blanket,
      ':nj': newNeeds.jacket,
      ':db': deltaBlanket,
      ':dj': deltaJacket,
      ':ob': oldNeeds.blanket,
      ':oj': oldNeeds.jacket,
      ':now': now,
    },
  };
}
