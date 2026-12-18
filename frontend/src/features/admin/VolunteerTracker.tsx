import type { Bundle, Point, Shelter } from '@blanket-run/shared';
import { AlertTriangle, Award, Clock, Flame, RotateCcw, Truck } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Pill } from '../../components/Pill.js';
import { formatBundleName, formatRelativeTime } from '../../lib/formatters.js';
import { FIXED_VOLUNTEERS } from '../../lib/identity.js';

export interface VolunteerTrackerProps {
  points: readonly Point[];
  shelters: readonly Shelter[];
  bundles: readonly Bundle[];
  releasingBundleId: string | null;
  onForceRelease: (bundleId: string) => void;
}

const STALE_CLAIM_MS = 45 * 60 * 1000;

interface VolunteerSummary {
  key: string;
  name: string;
  activeRuns: Bundle[];
  deliveredRuns: Bundle[];
  blanketsDelivered: number;
  jacketsDelivered: number;
  lastUpdatedAt: string | null;
}

export function VolunteerTracker({
  points,
  shelters,
  bundles,
  releasingBundleId,
  onForceRelease,
}: VolunteerTrackerProps): React.ReactElement {
  const pointById = new Map(points.map((p) => [p.pointId, p]));
  const shelterById = new Map(shelters.map((s) => [s.shelterId, s]));

  const activeRuns = bundles
    .filter((b) => b.status === 'CLAIMED' || b.status === 'AT_RISK')
    .sort((a, b) => (a.claimedAt ?? a.updatedAt).localeCompare(b.claimedAt ?? b.updatedAt));

  const priorityShelters = [...shelters]
    .map((s) => {
      const remBlanket = Math.max(0, s.remaining.blanket);
      const remJacket = Math.max(0, s.remaining.jacket);
      const totalRemaining = remBlanket + remJacket;
      const totalNeeds = s.needs.blanket + s.needs.jacket;
      const totalDelivered = s.delivered.blanket + s.delivered.jacket;
      const coveragePct =
        totalNeeds > 0 ? Math.min(100, Math.round((totalDelivered / totalNeeds) * 100)) : 100;
      const incomingRuns = activeRuns.filter((b) => b.shelterId === s.shelterId);
      return {
        shelter: s,
        remBlanket,
        remJacket,
        totalRemaining,
        coveragePct,
        incomingRuns,
      };
    })
    .sort((a, b) => b.totalRemaining - a.totalRemaining || a.coveragePct - b.coveragePct);

  const volunteerMap = new Map<string, VolunteerSummary>();
  for (const fv of FIXED_VOLUNTEERS) {
    volunteerMap.set(fv.volunteerId, {
      key: fv.volunteerId,
      name: fv.callsign,
      activeRuns: [],
      deliveredRuns: [],
      blanketsDelivered: 0,
      jacketsDelivered: 0,
      lastUpdatedAt: null,
    });
  }

  for (const b of bundles) {
    if (!b.claimedByName && !b.claimedBy) continue;
    const byId = b.claimedBy ? volunteerMap.get(b.claimedBy) : undefined;
    const byName = b.claimedByName
      ? [...volunteerMap.values()].find(
          (v) => v.name.toLowerCase() === b.claimedByName?.toLowerCase(),
        )
      : undefined;
    const key = byId?.key ?? byName?.key ?? b.claimedBy ?? b.claimedByName ?? 'unknown';
    const existing = volunteerMap.get(key) ?? {
      key,
      name: b.claimedByName ?? key,
      activeRuns: [],
      deliveredRuns: [],
      blanketsDelivered: 0,
      jacketsDelivered: 0,
      lastUpdatedAt: b.updatedAt,
    };

    if (b.status === 'CLAIMED' || b.status === 'AT_RISK') {
      existing.activeRuns.push(b);
    } else if (b.status === 'DELIVERED') {
      existing.deliveredRuns.push(b);
      if (b.itemType === 'blanket') {
        existing.blanketsDelivered += b.qty;
      } else {
        existing.jacketsDelivered += b.qty;
      }
    }
    if (!existing.lastUpdatedAt || b.updatedAt > existing.lastUpdatedAt) {
      existing.lastUpdatedAt = b.updatedAt;
    }
    volunteerMap.set(key, existing);
  }

  const volunteers = [...volunteerMap.values()];

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      {/* 1. Live Volunteer Tracker */}
      <section aria-label="Live volunteer tracker" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
            <Truck className="h-5 w-5 text-blue" aria-hidden="true" />
            Live Volunteer Runs ({activeRuns.length})
          </h2>
          <span className="text-xs font-semibold text-ink-dim">
            Track active pickups &amp; force-release stuck claims
          </span>
        </div>

        <Card className="space-y-2.5">
          {activeRuns.length === 0 ? (
            <p className="py-4 text-center text-sm font-medium text-ink-dim">
              No active volunteer runs right now.
            </p>
          ) : (
            <ul className="space-y-2">
              {activeRuns.map((bundle) => {
                const origin = pointById.get(bundle.pointId);
                const shelter = bundle.shelterId ? shelterById.get(bundle.shelterId) : undefined;
                const claimedMs = bundle.claimedAt ? Date.parse(bundle.claimedAt) : NaN;
                const isDelayed = Number.isFinite(claimedMs) && nowMs - claimedMs > STALE_CLAIM_MS;
                const isReleasing = releasingBundleId === bundle.bundleId;

                return (
                  <li
                    key={bundle.bundleId}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ink p-3 text-sm ${
                      bundle.status === 'AT_RISK' ? 'bg-red/10' : 'bg-bg'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-blue">
                          {bundle.claimedByName ?? 'Unknown'}
                        </span>
                        <Pill
                          variant={bundle.status === 'AT_RISK' ? 'AT_RISK' : 'CLAIMED'}
                          label={bundle.status === 'AT_RISK' ? 'At risk' : 'En route'}
                          className="px-2.5 py-0.5 text-xs"
                        />
                        {isDelayed && (
                          <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-red/15 px-2 py-0.5 text-[11px] font-extrabold text-red">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Delayed (&gt;45m)
                          </span>
                        )}
                        {bundle.claimedAt && (
                          <span className="font-mono text-xs font-semibold text-ink-dim">
                            claimed {formatRelativeTime(bundle.claimedAt)}
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-bold text-ink">
                        {bundle.qty} {bundle.itemType}
                        {bundle.qty === 1 ? '' : 's'} · {formatBundleName(bundle.bundleId)}
                      </div>

                      <div className="text-xs font-semibold text-ink-dim">
                        {origin?.area ?? bundle.pointId} &rarr;{' '}
                        <span className="text-ink">{shelter?.name ?? bundle.shelterId}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isReleasing}
                      onClick={() => {
                        onForceRelease(bundle.bundleId);
                      }}
                      className="tech-btn tech-btn-destructive tech-focus inline-flex items-center gap-1.5 px-3 text-xs disabled:opacity-45"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {isReleasing ? 'Releasing...' : 'Force Release'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>

      {/* 2. High-Priority Shelter Queue */}
      <section aria-label="High priority shelter queue" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
            <Flame className="h-5 w-5 text-red" aria-hidden="true" />
            High-Priority Shelter Queue
          </h2>
          <span className="text-xs font-semibold text-ink-dim">
            Ranked by highest remaining deficit
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {priorityShelters.map((entry, idx) => {
            const { shelter, remBlanket, remJacket, totalRemaining, coveragePct, incomingRuns } =
              entry;
            const isHighPriority = idx < 2 && totalRemaining > 0;

            return (
              <Card key={shelter.shelterId} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/15 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-ink bg-surface-2 font-mono text-xs font-extrabold text-ink">
                      #{idx + 1}
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-ink">{shelter.name}</h3>
                      <p className="text-xs font-semibold text-ink-dim">{shelter.area}</p>
                    </div>
                  </div>
                  {isHighPriority ? (
                    <Pill
                      variant="AT_RISK"
                      label="High Priority"
                      className="px-2.5 py-0.5 text-xs"
                    />
                  ) : totalRemaining === 0 ? (
                    <Pill variant="AVAILABLE" label="Covered" className="px-2.5 py-0.5 text-xs" />
                  ) : (
                    <Pill
                      variant="ICE"
                      label={`${String(coveragePct)}% covered`}
                      className="px-2.5 py-0.5 text-xs"
                    />
                  )}
                </div>

                <div className="flex flex-wrap gap-4 font-mono text-xs font-bold">
                  <span className="text-ink">
                    Still needed:{' '}
                    <span className="text-red">
                      {remBlanket} blankets · {remJacket} jackets
                    </span>
                  </span>
                  <span className="text-ink-dim">
                    On the way: {shelter.reserved.blanket + shelter.reserved.jacket}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-bold text-ink-dim">En route:</span>
                  {incomingRuns.length === 0 ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-red">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      No runners en route
                    </span>
                  ) : (
                    incomingRuns.map((run) => (
                      <span
                        key={run.bundleId}
                        className="rounded-full border-2 border-ink bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-bold text-ink"
                      >
                        {run.claimedByName ?? 'Runner'} ({run.qty} {run.itemType}s)
                      </span>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 3. Volunteer Fulfillment & Parcel Trace */}
      <section aria-label="Volunteer fulfillment summary" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
            <Award className="h-5 w-5 text-blue" aria-hidden="true" />
            Volunteer Roster &amp; Parcel Trace ({volunteers.length})
          </h2>
          <span className="text-xs font-semibold text-ink-dim">
            Trace where each volunteer is going to deliver or has delivered
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {volunteers.map((v) => (
            <Card key={v.key} className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/15 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-extrabold text-blue">{v.name}</span>
                </div>
                <span className="font-mono text-xs font-semibold text-ink-dim">
                  {v.lastUpdatedAt ? `Active ${formatRelativeTime(v.lastUpdatedAt)}` : 'Idle'}
                </span>
              </div>

              <div className="flex flex-wrap gap-4 font-mono text-xs font-bold">
                <span className="text-ink">En route: {v.activeRuns.length}</span>
                <span className="text-green">Delivered: {v.deliveredRuns.length}</span>
                <span className="text-ink-dim">
                  ({v.blanketsDelivered} blankets · {v.jacketsDelivered} jackets)
                </span>
              </div>

              {v.activeRuns.length === 0 && v.deliveredRuns.length === 0 ? (
                <p className="text-xs font-medium text-ink-dim">
                  No parcels claimed or delivered yet.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {v.activeRuns.map((run) => {
                    const origin = pointById.get(run.pointId);
                    const shelter = run.shelterId ? shelterById.get(run.shelterId) : undefined;
                    return (
                      <li
                        key={run.bundleId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink/30 bg-yellow/30 px-2.5 py-1.5"
                      >
                        <span className="font-bold text-ink">
                          Going to: {origin?.area ?? run.pointId} &rarr;{' '}
                          {shelter?.name ?? run.shelterId}
                        </span>
                        <span className="font-mono font-semibold text-ink-dim">
                          {run.qty} {run.itemType}s · {formatBundleName(run.bundleId)}
                        </span>
                      </li>
                    );
                  })}
                  {v.deliveredRuns.map((run) => {
                    const origin = pointById.get(run.pointId);
                    const shelter = run.shelterId ? shelterById.get(run.shelterId) : undefined;
                    return (
                      <li
                        key={run.bundleId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink/20 bg-bg px-2.5 py-1.5"
                      >
                        <span className="font-semibold text-ink">
                          Delivered: {origin?.area ?? run.pointId} &rarr;{' '}
                          {shelter?.name ?? run.shelterId}
                        </span>
                        <span className="font-mono font-semibold text-ink-dim">
                          {run.qty} {run.itemType}s · {formatBundleName(run.bundleId)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
