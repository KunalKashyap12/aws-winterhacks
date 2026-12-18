import { createHash } from 'node:crypto';
import type { TransactWriteCommandInput } from '@aws-sdk/lib-dynamodb';
import type { ItemType } from '@blanket-run/shared';
import { buildActivityEventItem } from './eventsBuilder.js';
import {
  buildDeliverShelterUpdate,
  buildReleaseShelterUpdate,
  buildReserveShelterUpdate,
} from './shelterExpressions.js';

export function toClientRequestToken(operation: string, requestId: string): string {
  return createHash('sha256').update(`${operation}:${requestId}`).digest('hex').slice(0, 36);
}

export interface TableNames {
  bundlesTable: string;
  sheltersTable: string;
  eventsTable: string;
}

export interface ClaimTxParams {
  tables: TableNames;
  bundleId: string;
  pointId: string;
  itemType: ItemType;
  qty: number;
  shelterId: string;
  shelterName: string;
  volunteerId: string;
  volunteerName: string;
  requestId: string;
  now: string;
}

export function buildClaimTransaction(params: ClaimTxParams): TransactWriteCommandInput {
  const shelterUpdate = buildReserveShelterUpdate(params.itemType, params.qty, params.now);
  const eventItem = buildActivityEventItem(
    'BUNDLE_CLAIMED',
    params.volunteerName,
    {
      bundleId: params.bundleId,
      pointId: params.pointId,
      shelterId: params.shelterId,
      shelterName: params.shelterName,
      itemType: params.itemType,
      qty: params.qty,
      volunteerId: params.volunteerId,
    },
    params.now,
  );

  return {
    ClientRequestToken: toClientRequestToken('claim', params.requestId),
    TransactItems: [
      {
        Update: {
          TableName: params.tables.bundlesTable,
          Key: { bundleId: params.bundleId },
          UpdateExpression:
            'SET #status = :claimed, claimedBy = :vid, claimedByName = :vname, shelterId = :sid, claimedAt = :now, updatedAt = :now, lastRequestId = :reqId',
          ConditionExpression: '#status = :available',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':claimed': 'CLAIMED',
            ':available': 'AVAILABLE',
            ':vid': params.volunteerId,
            ':vname': params.volunteerName,
            ':sid': params.shelterId,
            ':reqId': params.requestId,
            ':now': params.now,
          },
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Update: {
          TableName: params.tables.sheltersTable,
          Key: { shelterId: params.shelterId },
          ...shelterUpdate,
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Put: {
          TableName: params.tables.eventsTable,
          Item: eventItem,
          ConditionExpression: 'attribute_not_exists(pk) AND attribute_not_exists(sk)',
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
    ],
  };
}

export interface ReleaseTxParams {
  tables: TableNames;
  bundleId: string;
  itemType: ItemType;
  qty: number;
  shelterId: string;
  shelterName: string;
  volunteerId: string;
  volunteerName: string;
  requestId: string;
  now: string;
}

export function buildReleaseTransaction(params: ReleaseTxParams): TransactWriteCommandInput {
  const shelterUpdate = buildReleaseShelterUpdate(params.itemType, params.qty, params.now);
  const eventItem = buildActivityEventItem(
    'CLAIM_RELEASED',
    params.volunteerName,
    {
      bundleId: params.bundleId,
      shelterId: params.shelterId,
      shelterName: params.shelterName,
      itemType: params.itemType,
      qty: params.qty,
      volunteerId: params.volunteerId,
    },
    params.now,
  );

  return {
    ClientRequestToken: toClientRequestToken('release', params.requestId),
    TransactItems: [
      {
        Update: {
          TableName: params.tables.bundlesTable,
          Key: { bundleId: params.bundleId },
          UpdateExpression:
            'SET #status = :available, updatedAt = :now, lastRequestId = :reqId, lastShelterId = :sid REMOVE shelterId, claimedBy, claimedByName, claimedAt, flaggedAt',
          ConditionExpression: 'claimedBy = :vid AND (#status = :claimed OR #status = :atRisk)',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':available': 'AVAILABLE',
            ':claimed': 'CLAIMED',
            ':atRisk': 'AT_RISK',
            ':vid': params.volunteerId,
            ':sid': params.shelterId,
            ':reqId': params.requestId,
            ':now': params.now,
          },
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Update: {
          TableName: params.tables.sheltersTable,
          Key: { shelterId: params.shelterId },
          ...shelterUpdate,
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Put: {
          TableName: params.tables.eventsTable,
          Item: eventItem,
          ConditionExpression: 'attribute_not_exists(pk) AND attribute_not_exists(sk)',
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
    ],
  };
}

export interface DeliverTxParams {
  tables: TableNames;
  bundleId: string;
  itemType: ItemType;
  qty: number;
  shelterId: string;
  shelterName: string;
  volunteerId: string;
  volunteerName: string;
  requestId: string;
  now: string;
}

export function buildDeliverTransaction(params: DeliverTxParams): TransactWriteCommandInput {
  const shelterUpdate = buildDeliverShelterUpdate(params.itemType, params.qty, params.now);
  const eventItem = buildActivityEventItem(
    'BUNDLE_DELIVERED',
    params.volunteerName,
    {
      bundleId: params.bundleId,
      shelterId: params.shelterId,
      shelterName: params.shelterName,
      itemType: params.itemType,
      qty: params.qty,
      volunteerId: params.volunteerId,
    },
    params.now,
  );

  return {
    ClientRequestToken: toClientRequestToken('deliver', params.requestId),
    TransactItems: [
      {
        Update: {
          TableName: params.tables.bundlesTable,
          Key: { bundleId: params.bundleId },
          UpdateExpression:
            'SET #status = :delivered, deliveredAt = :now, updatedAt = :now, lastRequestId = :reqId',
          ConditionExpression: 'claimedBy = :vid AND #status = :claimed',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':delivered': 'DELIVERED',
            ':claimed': 'CLAIMED',
            ':vid': params.volunteerId,
            ':reqId': params.requestId,
            ':now': params.now,
          },
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Update: {
          TableName: params.tables.sheltersTable,
          Key: { shelterId: params.shelterId },
          ...shelterUpdate,
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Put: {
          TableName: params.tables.eventsTable,
          Item: eventItem,
          ConditionExpression: 'attribute_not_exists(pk) AND attribute_not_exists(sk)',
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
    ],
  };
}

export interface ReassignTxParams {
  tables: TableNames;
  bundleId: string;
  itemType: ItemType;
  qty: number;
  oldShelterId: string;
  oldShelterName: string;
  newShelterId: string;
  newShelterName: string;
  volunteerId: string;
  volunteerName: string;
  requestId: string;
  now: string;
}

export function buildReassignTransaction(params: ReassignTxParams): TransactWriteCommandInput {
  const oldShelterUpdate = buildReleaseShelterUpdate(params.itemType, params.qty, params.now);
  const newShelterUpdate = buildReserveShelterUpdate(params.itemType, params.qty, params.now);
  const eventItem = buildActivityEventItem(
    'CLAIM_REASSIGNED',
    params.volunteerName,
    {
      bundleId: params.bundleId,
      oldShelterId: params.oldShelterId,
      oldShelterName: params.oldShelterName,
      newShelterId: params.newShelterId,
      newShelterName: params.newShelterName,
      itemType: params.itemType,
      qty: params.qty,
      volunteerId: params.volunteerId,
    },
    params.now,
  );

  return {
    ClientRequestToken: toClientRequestToken('reassign', params.requestId),
    TransactItems: [
      {
        Update: {
          TableName: params.tables.bundlesTable,
          Key: { bundleId: params.bundleId },
          UpdateExpression:
            'SET shelterId = :newSid, #status = :claimed, updatedAt = :now, lastRequestId = :reqId, lastOldShelterId = :oldSid REMOVE flaggedAt',
          ConditionExpression:
            'claimedBy = :vid AND shelterId = :oldSid AND (#status = :claimed OR #status = :atRisk)',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: {
            ':newSid': params.newShelterId,
            ':oldSid': params.oldShelterId,
            ':claimed': 'CLAIMED',
            ':atRisk': 'AT_RISK',
            ':vid': params.volunteerId,
            ':reqId': params.requestId,
            ':now': params.now,
          },
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Update: {
          TableName: params.tables.sheltersTable,
          Key: { shelterId: params.oldShelterId },
          ...oldShelterUpdate,
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Update: {
          TableName: params.tables.sheltersTable,
          Key: { shelterId: params.newShelterId },
          ...newShelterUpdate,
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
      {
        Put: {
          TableName: params.tables.eventsTable,
          Item: eventItem,
          ConditionExpression: 'attribute_not_exists(pk) AND attribute_not_exists(sk)',
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        },
      },
    ],
  };
}
