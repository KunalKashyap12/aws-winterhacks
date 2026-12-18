import { randomUUID } from 'node:crypto';
import { DashboardResponseSchema, type DashboardResponse } from '@blanket-run/shared';

const API_URL = process.env['API_URL'] ?? 'http://localhost:3001';
const ADMIN_KEY = process.env['ADMIN_KEY'] ?? 'blanket-run-dev-admin-key-2026';
const CONCURRENCY = Number(process.env['CONCURRENCY'] ?? 25);

async function resetDemo(): Promise<void> {
  const res = await fetch(`${API_URL}/admin/reset-demo`, {
    method: 'POST',
    headers: { 'x-admin-key': ADMIN_KEY },
  });
  if (!res.ok) {
    throw new Error(`Failed to reset demo data: ${String(res.status)} ${await res.text()}`);
  }
}

async function fetchDashboard(): Promise<DashboardResponse> {
  const res = await fetch(`${API_URL}/dashboard`);
  if (!res.ok) {
    throw new Error(`Failed to fetch dashboard: ${String(res.status)}`);
  }
  return DashboardResponseSchema.parse(await res.json());
}

function assertInvariants(dashboard: DashboardResponse): void {
  for (const shelter of dashboard.shelters) {
    for (const type of ['blanket', 'jacket'] as const) {
      const expectedRemaining = shelter.needs[type] - shelter.reserved[type];
      if (shelter.remaining[type] !== expectedRemaining) {
        throw new Error(
          `Invariant 1 failed for ${shelter.shelterId}.${type}: remaining=${String(shelter.remaining[type])} != needs-reserved=${String(expectedRemaining)}`,
        );
      }

      const activeSum = dashboard.bundles
        .filter(
          (b) =>
            b.shelterId === shelter.shelterId &&
            b.itemType === type &&
            (b.status === 'CLAIMED' || b.status === 'AT_RISK'),
        )
        .reduce((acc, b) => acc + b.qty, 0);
      if (shelter.reserved[type] !== activeSum) {
        throw new Error(
          `Invariant 2 failed for ${shelter.shelterId}.${type}: reserved=${String(shelter.reserved[type])} != activeSum=${String(activeSum)}`,
        );
      }
    }
  }

  for (const bundle of dashboard.bundles) {
    const isActive = bundle.status === 'CLAIMED' || bundle.status === 'AT_RISK';
    if (isActive && !bundle.claimedBy) {
      throw new Error(`Invariant 3 failed: active bundle ${bundle.bundleId} missing claimedBy`);
    }
    if (bundle.status === 'AVAILABLE' && bundle.claimedBy) {
      throw new Error(
        `Invariant 3 failed: available bundle ${bundle.bundleId} still has claimedBy`,
      );
    }
  }
}

async function postClaim(
  bundleId: string,
  shelterId: string,
  volunteerName: string,
): Promise<{
  status: number;
  code?: string;
}> {
  const res = await fetch(`${API_URL}/claims`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      bundleId,
      shelterId,
      volunteerId: randomUUID(),
      volunteerName,
      requestId: randomUUID(),
    }),
  });
  const body = (await res.json()) as { code?: string };
  return { status: res.status, ...(body.code ? { code: body.code } : {}) };
}

async function runScenario1(): Promise<void> {
  await resetDemo();
  const targetBundle = 'b_hk_01'; // 20 blankets
  const targetShelter = 's_yamuna'; // needs 60 blankets

  const results = await Promise.all(
    Array.from({ length: CONCURRENCY }, (_, idx) =>
      postClaim(targetBundle, targetShelter, `Vol-${String(idx + 1).padStart(2, '0')}`),
    ),
  );

  const successes = results.filter((r) => r.status === 200).length;
  const conflicts = results.filter(
    (r) => r.status === 409 && r.code === 'BUNDLE_UNAVAILABLE',
  ).length;
  const other = results.length - successes - conflicts;

  const dashboard = await fetchDashboard();
  assertInvariants(dashboard);

  console.log('\n=== Scenario 1: N Simultaneous Claims on One Bundle ===');
  console.table([
    {
      concurrency: CONCURRENCY,
      bundleId: targetBundle,
      succeeded200: successes,
      conflict409_BUNDLE_UNAVAILABLE: conflicts,
      otherResponses: other,
      invariantsOk: true,
    },
  ]);

  if (successes !== 1 || conflicts !== CONCURRENCY - 1 || other !== 0) {
    throw new Error(
      `Scenario 1 failed: expected 1x200 and ${String(CONCURRENCY - 1)}x409, got ${String(successes)}x200, ${String(conflicts)}x409, ${String(other)} other`,
    );
  }
}

async function runScenario2(): Promise<void> {
  await resetDemo();
  // s_nizamuddin needs 30 blankets. Fire simultaneous claims on 6 distinct blanket bundles totaling 135 blankets.
  const targetShelter = 's_nizamuddin';
  const blanketBundles = ['b_hk_01', 'b_hk_02', 'b_hk_04', 'b_sk_01', 'b_sk_03', 'b_sk_05'];

  const results = await Promise.all(
    blanketBundles.map((bundleId, idx) =>
      postClaim(bundleId, targetShelter, `Race-${String(idx + 1).padStart(2, '0')}`),
    ),
  );

  const successes = results.filter((r) => r.status === 200).length;
  const shelterExceeded = results.filter(
    (r) => r.status === 409 && r.code === 'SHELTER_NEED_EXCEEDED',
  ).length;

  const dashboard = await fetchDashboard();
  assertInvariants(dashboard);

  const shelter = dashboard.shelters.find((s) => s.shelterId === targetShelter);
  if (!shelter) {
    throw new Error(`Shelter ${targetShelter} not found`);
  }
  if (shelter.reserved.blanket > shelter.needs.blanket) {
    throw new Error(
      `Over-reservation occurred: reserved=${String(shelter.reserved.blanket)} > needs=${String(shelter.needs.blanket)}`,
    );
  }

  console.log('\n=== Scenario 2: Concurrent Claims Against Limited Shelter Need ===');
  console.table([
    {
      bundlesAttempted: blanketBundles.length,
      shelterId: targetShelter,
      shelterNeedBlanket: shelter.needs.blanket,
      reservedBlanket: shelter.reserved.blanket,
      remainingBlanket: shelter.remaining.blanket,
      succeeded200: successes,
      conflict409_SHELTER_NEED_EXCEEDED: shelterExceeded,
      invariantsOk: true,
    },
  ]);
}

async function main(): Promise<void> {
  await runScenario1();
  await runScenario2();
  console.log('\nAll concurrency scenarios & invariants PASSED.');
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
