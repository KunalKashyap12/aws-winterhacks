import { useState } from 'react';
import type { Point, Shelter } from '@blanket-run/shared';
import { AlertTriangle, ArrowRight, Building2, MapPin } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Drawer } from '../../components/Drawer.js';
import { SegmentedBar } from '../../components/SegmentedBar.js';
import { formatDistanceKm } from '../../lib/formatters.js';
import { getShelterBreakdown, haversineKm } from '../../lib/selectors.js';

export interface SheltersPanelProps {
  shelters: readonly Shelter[];
  points?: readonly Point[];
}

export function SheltersPanel({ shelters, points = [] }: SheltersPanelProps): React.ReactElement {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedShelterId, setSelectedShelterId] = useState<string>('ALL');
  const [originKey, setOriginKey] = useState<string>('NONE');
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);

  const selectedPoint = points.find((p) => p.pointId === originKey);
  const referenceCoords =
    originKey === 'GEO'
      ? geoCoords
      : selectedPoint
        ? { lat: selectedPoint.lat, lng: selectedPoint.lng }
        : null;

  const getDistance = (shelter: Shelter): number | null =>
    referenceCoords
      ? haversineKm(referenceCoords.lat, referenceCoords.lng, shelter.lat, shelter.lng)
      : null;

  const sortedShelters = referenceCoords
    ? [...shelters].sort((a, b) => {
        const da = getDistance(a) ?? 0;
        const db = getDistance(b) ?? 0;
        return da !== db ? da - db : a.shelterId.localeCompare(b.shelterId);
      })
    : shelters;

  const totalBlanketsNeeded = shelters.reduce(
    (sum, s) => sum + Math.max(0, s.remaining.blanket),
    0,
  );
  const totalJacketsNeeded = shelters.reduce((sum, s) => sum + Math.max(0, s.remaining.jacket), 0);

  const visibleShelters =
    selectedShelterId === 'ALL'
      ? sortedShelters
      : sortedShelters.filter((s) => s.shelterId === selectedShelterId);

  const openFor = (shelterId: string): void => {
    setSelectedShelterId(shelterId);
    setDrawerOpen(true);
  };

  return (
    <section aria-label="Drop off shelters" className="h-full">
      <Card className="flex h-full flex-col justify-between gap-4">
        {/* Clickable Drop off Header */}
        <button
          type="button"
          onClick={() => {
            openFor('ALL');
          }}
          className="tech-focus flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ink bg-blue p-3.5 text-left text-surface shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5 sm:flex-nowrap"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-surface text-ink">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold tracking-tight text-surface">
                2. Drop off ({shelters.length} shelters)
              </h2>
              <p className="text-sm font-semibold text-surface/90">
                {totalBlanketsNeeded} blankets · {totalJacketsNeeded} jackets still needed
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-ink bg-surface px-3 py-1.5 text-xs font-extrabold text-ink">
            <span>Show all</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        {/* Quick shelter chips */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              openFor('ALL');
            }}
            className="tech-focus rounded-full border-2 border-ink bg-surface-2 px-3 py-1 text-xs font-bold text-ink transition-colors hover:bg-yellow"
          >
            All ({shelters.length})
          </button>
          {sortedShelters.map((s) => {
            const rem = Math.max(0, s.remaining.blanket) + Math.max(0, s.remaining.jacket);
            const dist = getDistance(s);
            return (
              <button
                key={s.shelterId}
                type="button"
                onClick={() => {
                  openFor(s.shelterId);
                }}
                className="tech-focus rounded-full border-2 border-ink bg-surface px-3 py-1 text-xs font-bold text-ink transition-colors hover:bg-yellow"
              >
                {s.area} ({rem}
                {dist !== null ? ` · ${formatDistanceKm(dist)}` : ''})
              </button>
            );
          })}
        </div>
      </Card>

      {/* Slide-over Drawer (no page stretching) */}
      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
        }}
        title="Drop off Shelters"
        subtitle={`${String(totalBlanketsNeeded)} blankets · ${String(totalJacketsNeeded)} jackets still needed`}
      >
        <div className="space-y-4">
          {points.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-surface-2 px-3 py-2">
              <label
                htmlFor="shelter-distance-origin"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink"
              >
                <MapPin className="h-3.5 w-3.5 text-blue" aria-hidden="true" />
                <span>Sort nearest to:</span>
              </label>
              <select
                id="shelter-distance-origin"
                value={originKey}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'GEO' && 'geolocation' in navigator) {
                    navigator.geolocation.getCurrentPosition(
                      (pos) => {
                        setGeoCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                        setOriginKey('GEO');
                      },
                      () => {
                        setOriginKey('NONE');
                      },
                    );
                    return;
                  }
                  setOriginKey(val);
                }}
                className="tech-input min-h-[34px] px-2.5 py-1 text-xs font-bold"
              >
                <option value="NONE">Default order</option>
                {'geolocation' in navigator && <option value="GEO">My current location</option>}
                {points.map((p) => (
                  <option key={p.pointId} value={p.pointId}>
                    {p.area} depot
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedShelterId('ALL');
              }}
              className={`tech-focus rounded-full border-2 border-ink px-3 py-1 text-xs font-bold transition-colors ${
                selectedShelterId === 'ALL'
                  ? 'bg-ink text-surface'
                  : 'bg-surface-2 text-ink hover:bg-yellow'
              }`}
            >
              All ({shelters.length})
            </button>
            {shelters.map((s) => {
              const rem = Math.max(0, s.remaining.blanket) + Math.max(0, s.remaining.jacket);
              return (
                <button
                  key={s.shelterId}
                  type="button"
                  onClick={() => {
                    setSelectedShelterId(s.shelterId);
                  }}
                  className={`tech-focus rounded-full border-2 border-ink px-3 py-1 text-xs font-bold transition-colors ${
                    selectedShelterId === s.shelterId
                      ? 'bg-ink text-surface'
                      : 'bg-surface text-ink hover:bg-yellow'
                  }`}
                >
                  {s.area} ({rem})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-ink-dim">
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-sm border border-ink bg-green"
                aria-hidden="true"
              />
              Delivered
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-sm border border-ink bg-yellow"
                aria-hidden="true"
              />
              On the way
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-sm border border-ink bg-blue/70"
                aria-hidden="true"
              />
              Still needed
            </span>
          </div>

          {visibleShelters.length === 0 ? (
            <p className="py-6 text-center text-sm font-medium text-ink-dim">
              No shelters match your filter.
            </p>
          ) : (
            <div className="space-y-3">
              {visibleShelters.map((shelter) => {
                const blanket = getShelterBreakdown(shelter, 'blanket');
                const jacket = getShelterBreakdown(shelter, 'jacket');
                const deficitBlanket = blanket.oversubscribed ? Math.abs(blanket.remaining) : 0;
                const deficitJacket = jacket.oversubscribed ? Math.abs(jacket.remaining) : 0;
                const totalDeficit = deficitBlanket + deficitJacket;

                return (
                  <div
                    key={shelter.shelterId}
                    className={`space-y-3 rounded-xl border-2 border-ink p-3.5 ${
                      totalDeficit > 0 ? 'bg-red/10' : 'bg-bg'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-ink/15 pb-2">
                      <div>
                        <h3 className="flex items-center gap-1.5 text-base font-extrabold text-ink">
                          <Building2 className="h-4 w-4 shrink-0 text-blue" aria-hidden="true" />
                          <span>{shelter.name}</span>
                        </h3>
                        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-dim">
                          <span>{shelter.area}</span>
                          {getDistance(shelter) !== null && (
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-blue">
                              <MapPin className="h-3 w-3" aria-hidden="true" />
                              {formatDistanceKm(getDistance(shelter) ?? 0)}
                            </span>
                          )}
                        </p>
                      </div>

                      {totalDeficit > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-red px-2.5 py-0.5 text-xs font-bold text-surface">
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>Over-subscribed by {totalDeficit}</span>
                        </span>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <SegmentedBar label="Blankets" breakdown={blanket} />
                      <SegmentedBar label="Jackets" breakdown={jacket} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Drawer>
    </section>
  );
}
