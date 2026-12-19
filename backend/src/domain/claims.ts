import {
  IdempotentParameterMismatchException,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type {
  AlternativeShelter,
  Bundle,
  ClaimRequest,
  DeliverRequest,
  ErrorCode,
  ReassignRequest,
  ReleaseRequest,
  Shelter,
} from '@blanket-run/shared';
import { getDocClient } from '../lib/dynamo.js';
import { getEnv } from '../lib/env.js';
import {
  ConflictError,
  ForbiddenError,
  IdempotencyMismatchError,
  InvalidStateError,
  ShelterNeedExceededError,
} from '../lib/errors.js';
import { computeAlternatives } from './alternatives.js';
import {
  getBundleOrThrow,
  getPointOrThrow,
  getShelterOrThrow,
  scanAllShelters,
} from './repositories.js';
import {
  buildClaimTransaction,
  buildDeliverTransaction,
  buildReassignTransaction,
  buildReleaseTransaction,
  type TableNames,
} from './transactions.js';

function getTableNames(): TableNames {
  const env = getEnv();
  return {
    bundlesTable: env.BUNDLES_TABLE,
    sheltersTable: env.SHELTERS_TABLE,
    eventsTable: env.EVENTS_TABLE,
  };
}

export type ClaimResult =
  | { ok: true; bundle: Bundle; shelter: Shelter }
  | {
      ok: false;
      code: Extract<ErrorCode, 'BUNDLE_UNAVAILABLE' | 'SHELTER_NEED_EXCEEDED'>;
      message: string;
      alternatives: AlternativeShelter[];
    };

export async function claimBundle(input: ClaimRequest): Promise<ClaimResult> {
  const bundle = await getBundleOrThrow(input.bundleId);
  const targetShelter = await getShelterOrThrow(input.shelterId);

  if (bundle.lastRequestId === input.requestId) {
    if (
      bundle.status === 'CLAIMED' &&
      bundle.claimedBy === input.volunteerId &&
      bundle.shelterId === input.shelterId
    ) {
      return { ok: true, bundle, shelter: targetShelter };
    }
    throw new IdempotencyMismatchError();
  }

  const now = new Date().toISOString();
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const tx = buildClaimTransaction({
      tables: getTableNames(),
      bundleId: bundle.bundleId,
      pointId: bundle.pointId,
      itemType: bundle.itemType,
      qty: bundle.qty,
      shelterId: targetShelter.shelterId,
      shelterName: targetShelter.name,
      volunteerId: input.volunteerId,
      volunteerName: input.volunteerName,
      requestId: input.requestId,
      now,
    });

    try {
      await getDocClient().send(new TransactWriteCommand(tx));
      break;
    } catch (err) {
      if (err instanceof IdempotentParameterMismatchException) {
        const latestBundle = await getBundleOrThrow(bundle.bundleId);
        if (
          latestBundle.lastRequestId === input.requestId &&
          latestBundle.status === 'CLAIMED' &&
          latestBundle.claimedBy === input.volunteerId &&
          latestBundle.shelterId === input.shelterId
        ) {
          const latestShelter = await getShelterOrThrow(targetShelter.shelterId);
          return { ok: true, bundle: latestBundle, shelter: latestShelter };
        }
        throw new IdempotencyMismatchError();
      }
      if (err instanceof TransactionCanceledException) {
        const reasons = err.CancellationReasons ?? [];
        const bundleFailed = reasons[0]?.Code === 'ConditionalCheckFailed';
        const shelterFailed = reasons[1]?.Code === 'ConditionalCheckFailed';
        const hasTxConflict = reasons.some((r) => r.Code === 'TransactionConflict');

        if (bundleFailed || shelterFailed) {
          const [point, shelters] = await Promise.all([
            getPointOrThrow(bundle.pointId),
            scanAllShelters(),
          ]);

          if (bundleFailed) {
            return {
              ok: false,
              code: 'BUNDLE_UNAVAILABLE',
              message: 'Another volunteer just claimed this bundle',
              alternatives: [],
            };
          }

          const alternatives = computeAlternatives({
            bundle,
            point,
            shelters,
            excludeShelterId: targetShelter.shelterId,
          });
          return {
            ok: false,
            code: 'SHELTER_NEED_EXCEEDED',
            message: 'This shelter no longer needs that many',
            alternatives,
          };
        }

        if (hasTxConflict) {
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 40 + Math.floor(Math.random() * 80)));
            continue;
          }
          const [latestBundle, latestShelter, point, shelters] = await Promise.all([
            getBundleOrThrow(bundle.bundleId),
            getShelterOrThrow(targetShelter.shelterId),
            getPointOrThrow(bundle.pointId),
            scanAllShelters(),
          ]);
          if (latestBundle.status !== 'AVAILABLE') {
            return {
              ok: false,
              code: 'BUNDLE_UNAVAILABLE',
              message: 'Another volunteer just claimed this bundle',
              alternatives: [],
            };
          }
          if (latestShelter.remaining[latestBundle.itemType] < latestBundle.qty) {
            return {
              ok: false,
              code: 'SHELTER_NEED_EXCEEDED',
              message: 'This shelter no longer needs that many',
              alternatives: computeAlternatives({
                bundle: latestBundle,
                point,
                shelters,
                excludeShelterId: targetShelter.shelterId,
              }),
            };
          }
          throw new ConflictError('Bundle or shelter was updated concurrently; please retry');
        }
      }
      throw err;
    }
  }

  const [updatedBundle, updatedShelter] = await Promise.all([
    getBundleOrThrow(bundle.bundleId),
    getShelterOrThrow(targetShelter.shelterId),
  ]);
  return { ok: true, bundle: updatedBundle, shelter: updatedShelter };
}

export async function releaseClaim(
  bundleId: string,
  input: ReleaseRequest,
): Promise<{ bundle: Bundle; shelter: Shelter }> {
  const bundle = await getBundleOrThrow(bundleId);
  if (
    bundle.lastRequestId === input.requestId &&
    bundle.status === 'AVAILABLE' &&
    bundle.lastShelterId
  ) {
    const shelter = await getShelterOrThrow(bundle.lastShelterId);
    return { bundle, shelter };
  }
  if (!bundle.shelterId || (bundle.status !== 'CLAIMED' && bundle.status !== 'AT_RISK')) {
    throw new InvalidStateError('Only CLAIMED or AT_RISK bundles can be released');
  }
  if (bundle.claimedBy !== input.volunteerId) {
    throw new ForbiddenError('You can only release your own claims');
  }

  const shelter = await getShelterOrThrow(bundle.shelterId);
  const now = new Date().toISOString();

  const tx = buildReleaseTransaction({
    tables: getTableNames(),
    bundleId: bundle.bundleId,
    itemType: bundle.itemType,
    qty: bundle.qty,
    shelterId: shelter.shelterId,
    shelterName: shelter.name,
    volunteerId: input.volunteerId,
    volunteerName: bundle.claimedByName ?? 'Volunteer',
    requestId: input.requestId,
    now,
  });

  try {
    await getDocClient().send(new TransactWriteCommand(tx));
  } catch (err) {
    if (err instanceof IdempotentParameterMismatchException) {
      const latest = await getBundleOrThrow(bundle.bundleId);
      if (
        latest.lastRequestId === input.requestId &&
        latest.status === 'AVAILABLE' &&
        latest.lastShelterId
      ) {
        const latestShelter = await getShelterOrThrow(latest.lastShelterId);
        return { bundle: latest, shelter: latestShelter };
      }
      throw new IdempotencyMismatchError();
    }
    if (err instanceof TransactionCanceledException) {
      const hasTxConflict = (err.CancellationReasons ?? []).some(
        (r) => r.Code === 'TransactionConflict',
      );
      if (hasTxConflict) {
        throw new ConflictError('Bundle or shelter was updated concurrently; please retry');
      }
      throw new InvalidStateError('Bundle state changed before release could complete');
    }
    throw err;
  }

  const [updatedBundle, updatedShelter] = await Promise.all([
    getBundleOrThrow(bundle.bundleId),
    getShelterOrThrow(shelter.shelterId),
  ]);
  return { bundle: updatedBundle, shelter: updatedShelter };
}

export async function adminForceRelease(
  bundleId: string,
  requestId: string,
): Promise<{ bundle: Bundle; shelter: Shelter }> {
  const bundle = await getBundleOrThrow(bundleId);
  if (!bundle.shelterId || (bundle.status !== 'CLAIMED' && bundle.status !== 'AT_RISK')) {
    throw new InvalidStateError('Only CLAIMED or AT_RISK bundles can be released');
  }

  const shelter = await getShelterOrThrow(bundle.shelterId);
  const now = new Date().toISOString();

  const tx = buildReleaseTransaction({
    tables: getTableNames(),
    bundleId: bundle.bundleId,
    itemType: bundle.itemType,
    qty: bundle.qty,
    shelterId: shelter.shelterId,
    shelterName: shelter.name,
    volunteerId: bundle.claimedBy ?? 'admin-override',
    volunteerName: `Coordinator (released ${bundle.claimedByName ?? 'runner'})`,
    requestId,
    now,
  });

  try {
    await getDocClient().send(new TransactWriteCommand(tx));
  } catch (err) {
    if (err instanceof IdempotentParameterMismatchException) {
      const latest = await getBundleOrThrow(bundle.bundleId);
      if (
        latest.lastRequestId === requestId &&
        latest.status === 'AVAILABLE' &&
        latest.lastShelterId
      ) {
        const latestShelter = await getShelterOrThrow(latest.lastShelterId);
        return { bundle: latest, shelter: latestShelter };
      }
      throw new IdempotencyMismatchError();
    }
    if (err instanceof TransactionCanceledException) {
      const hasTxConflict = (err.CancellationReasons ?? []).some(
        (r) => r.Code === 'TransactionConflict',
      );
      if (hasTxConflict) {
        throw new ConflictError('Bundle or shelter was updated concurrently; please retry');
      }
      throw new InvalidStateError('Bundle state changed before release could complete');
    }
    throw err;
  }

  const [updatedBundle, updatedShelter] = await Promise.all([
    getBundleOrThrow(bundle.bundleId),
    getShelterOrThrow(shelter.shelterId),
  ]);
  return { bundle: updatedBundle, shelter: updatedShelter };
}

export async function deliverBundle(
  bundleId: string,
  input: DeliverRequest,
): Promise<{ bundle: Bundle; shelter: Shelter }> {
  const bundle = await getBundleOrThrow(bundleId);
  if (
    bundle.lastRequestId === input.requestId &&
    bundle.status === 'DELIVERED' &&
    bundle.shelterId
  ) {
    if (bundle.claimedBy !== input.volunteerId) {
      throw new IdempotencyMismatchError();
    }
    const shelter = await getShelterOrThrow(bundle.shelterId);
    return { bundle, shelter };
  }
  if (bundle.status === 'AT_RISK') {
    throw new InvalidStateError('An AT_RISK bundle must be reassigned or released before delivery');
  }
  if (!bundle.shelterId || bundle.status !== 'CLAIMED') {
    throw new InvalidStateError('Only CLAIMED bundles can be delivered');
  }
  if (bundle.claimedBy !== input.volunteerId) {
    throw new ForbiddenError('You can only deliver your own claims');
  }

  const shelter = await getShelterOrThrow(bundle.shelterId);
  const now = new Date().toISOString();

  const tx = buildDeliverTransaction({
    tables: getTableNames(),
    bundleId: bundle.bundleId,
    itemType: bundle.itemType,
    qty: bundle.qty,
    shelterId: shelter.shelterId,
    shelterName: shelter.name,
    volunteerId: input.volunteerId,
    volunteerName: bundle.claimedByName ?? 'Volunteer',
    requestId: input.requestId,
    now,
  });

  try {
    await getDocClient().send(new TransactWriteCommand(tx));
  } catch (err) {
    if (err instanceof IdempotentParameterMismatchException) {
      const latest = await getBundleOrThrow(bundle.bundleId);
      if (
        latest.lastRequestId === input.requestId &&
        latest.status === 'DELIVERED' &&
        latest.shelterId &&
        latest.claimedBy === input.volunteerId
      ) {
        const latestShelter = await getShelterOrThrow(latest.shelterId);
        return { bundle: latest, shelter: latestShelter };
      }
      throw new IdempotencyMismatchError();
    }
    if (err instanceof TransactionCanceledException) {
      const hasTxConflict = (err.CancellationReasons ?? []).some(
        (r) => r.Code === 'TransactionConflict',
      );
      if (hasTxConflict) {
        throw new ConflictError('Bundle or shelter was updated concurrently; please retry');
      }
      throw new InvalidStateError('Bundle or shelter state changed before delivery could complete');
    }
    throw err;
  }

  const [updatedBundle, updatedShelter] = await Promise.all([
    getBundleOrThrow(bundle.bundleId),
    getShelterOrThrow(shelter.shelterId),
  ]);
  return { bundle: updatedBundle, shelter: updatedShelter };
}

export async function reassignClaim(
  bundleId: string,
  input: ReassignRequest,
): Promise<{ bundle: Bundle; oldShelter: Shelter; newShelter: Shelter }> {
  const bundle = await getBundleOrThrow(bundleId);
  if (
    bundle.lastRequestId === input.requestId &&
    bundle.status === 'CLAIMED' &&
    bundle.shelterId === input.newShelterId &&
    bundle.lastOldShelterId
  ) {
    if (bundle.claimedBy !== input.volunteerId) {
      throw new IdempotencyMismatchError();
    }
    const [oldShelter, newShelter] = await Promise.all([
      getShelterOrThrow(bundle.lastOldShelterId),
      getShelterOrThrow(input.newShelterId),
    ]);
    return { bundle, oldShelter, newShelter };
  }
  if (!bundle.shelterId || (bundle.status !== 'CLAIMED' && bundle.status !== 'AT_RISK')) {
    throw new InvalidStateError('Only CLAIMED or AT_RISK bundles can be reassigned');
  }
  if (bundle.claimedBy !== input.volunteerId) {
    throw new ForbiddenError('You can only reassign your own claims');
  }
  if (bundle.shelterId === input.newShelterId) {
    throw new InvalidStateError('New shelter must be different from current shelter');
  }

  const [oldShelter, newShelter] = await Promise.all([
    getShelterOrThrow(bundle.shelterId),
    getShelterOrThrow(input.newShelterId),
  ]);
  const now = new Date().toISOString();

  const tx = buildReassignTransaction({
    tables: getTableNames(),
    bundleId: bundle.bundleId,
    itemType: bundle.itemType,
    qty: bundle.qty,
    oldShelterId: oldShelter.shelterId,
    oldShelterName: oldShelter.name,
    newShelterId: newShelter.shelterId,
    newShelterName: newShelter.name,
    volunteerId: input.volunteerId,
    volunteerName: bundle.claimedByName ?? 'Volunteer',
    requestId: input.requestId,
    now,
  });

  try {
    await getDocClient().send(new TransactWriteCommand(tx));
  } catch (err) {
    if (err instanceof IdempotentParameterMismatchException) {
      const latest = await getBundleOrThrow(bundle.bundleId);
      if (
        latest.lastRequestId === input.requestId &&
        latest.status === 'CLAIMED' &&
        latest.shelterId === input.newShelterId &&
        latest.lastOldShelterId &&
        latest.claimedBy === input.volunteerId
      ) {
        const [latestOld, latestNew] = await Promise.all([
          getShelterOrThrow(latest.lastOldShelterId),
          getShelterOrThrow(input.newShelterId),
        ]);
        return { bundle: latest, oldShelter: latestOld, newShelter: latestNew };
      }
      throw new IdempotencyMismatchError();
    }
    if (err instanceof TransactionCanceledException) {
      const reasons = err.CancellationReasons ?? [];
      if (reasons[2]?.Code === 'ConditionalCheckFailed') {
        throw new ShelterNeedExceededError('Target shelter no longer has enough remaining need');
      }
      if (reasons.some((r) => r.Code === 'TransactionConflict')) {
        throw new ConflictError('Bundle or shelter was updated concurrently; please retry');
      }
      throw new InvalidStateError('Bundle state changed before reassignment could complete');
    }
    throw err;
  }

  const [updatedBundle, updatedOldShelter, updatedNewShelter] = await Promise.all([
    getBundleOrThrow(bundle.bundleId),
    getShelterOrThrow(oldShelter.shelterId),
    getShelterOrThrow(newShelter.shelterId),
  ]);
  return {
    bundle: updatedBundle,
    oldShelter: updatedOldShelter,
    newShelter: updatedNewShelter,
  };
}
