import { useState, type SyntheticEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Bundle, ItemType, Point, Shelter } from '@blanket-run/shared';
import { Link } from 'react-router-dom';
import { AlertTriangle, Lock, Plus, RotateCcw, User } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Dialog } from '../../components/Dialog.js';
import { useToast } from '../../components/Toast.js';
import { api, ApiError } from '../../lib/api.js';
import { getSessionAdminKey, type UserRole } from '../../lib/identity.js';
import { VolunteerTracker } from './VolunteerTracker.js';

export interface AdminPageProps {
  role: UserRole;
  points: readonly Point[];
  shelters: readonly Shelter[];
  bundles: readonly Bundle[];
  onSwitchToAdmin: () => void;
  onSwitchToVolunteer: () => void;
}

export function AdminPage({
  role,
  points,
  shelters,
  bundles,
  onSwitchToAdmin,
  onSwitchToVolunteer,
}: AdminPageProps): React.ReactElement {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [draftNeeds, setDraftNeeds] = useState<Record<string, { blanket: number; jacket: number }>>(
    {},
  );

  const [newPointId, setNewPointId] = useState<string>(points[0]?.pointId ?? 'p_hauzkhas');
  const [newItemType, setNewItemType] = useState<ItemType>('blanket');
  const [newQty, setNewQty] = useState<number>(15);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);

  const invalidateAll = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['events'] }),
    ]);
  };

  const handleError = (err: unknown): void => {
    if (err instanceof ApiError) {
      pushToast(`${err.code}: ${err.message}`, 'error');
    } else {
      pushToast('Operation failed', 'error');
    }
  };

  const adminKey = getSessionAdminKey();

  const needsMutation = useMutation({
    mutationFn: (vars: { shelterId: string; needs: { blanket: number; jacket: number } }) =>
      api.updateShelterNeeds(vars.shelterId, { needs: vars.needs }, adminKey),
    onSuccess: async (res) => {
      await invalidateAll();
      pushToast(`Updated needs for ${res.shelter.name}`, 'success');
    },
    onError: handleError,
  });

  const addBundleMutation = useMutation({
    mutationFn: () => api.addBundle(newPointId, { itemType: newItemType, qty: newQty }, adminKey),
    onSuccess: async (res) => {
      await invalidateAll();
      pushToast(
        `Added ${res.bundle.bundleId} (${String(res.bundle.qty)} ${res.bundle.itemType}${res.bundle.qty === 1 ? '' : 's'})`,
        'success',
      );
    },
    onError: handleError,
  });

  const resetMutation = useMutation({
    mutationFn: () => api.resetDemo(adminKey),
    onSuccess: async () => {
      setDraftNeeds({});
      setConfirmResetOpen(false);
      await invalidateAll();
      pushToast('Demo data reset to initial state', 'success');
    },
    onError: handleError,
  });

  const forceReleaseMutation = useMutation({
    mutationFn: (bundleId: string) => api.adminReleaseBundle(bundleId, adminKey),
    onSuccess: async (res) => {
      await invalidateAll();
      pushToast(`Released ${res.bundle.bundleId} back to available stock`, 'info');
    },
    onError: handleError,
  });

  const getDraft = (shelter: Shelter): { blanket: number; jacket: number } =>
    draftNeeds[shelter.shelterId] ?? shelter.needs;

  const estimateFlaggedCount = (
    shelter: Shelter,
    itemType: ItemType,
    proposedNeed: number,
  ): number => {
    const resultingRemaining = proposedNeed - shelter.reserved[itemType];
    if (resultingRemaining >= 0) return 0;
    let deficit = -resultingRemaining;
    const claimed = bundles
      .filter(
        (b) =>
          b.shelterId === shelter.shelterId &&
          b.itemType === itemType &&
          (b.status === 'CLAIMED' || b.status === 'AT_RISK'),
      )
      .sort((a, b) => (b.claimedAt ?? '').localeCompare(a.claimedAt ?? ''));
    let count = 0;
    for (const b of claimed) {
      if (deficit <= 0) break;
      deficit -= b.qty;
      count += 1;
    }
    return count;
  };

  if (role !== 'admin' || !adminKey) {
    return (
      <Card className="mx-auto max-w-lg space-y-4 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border-2 border-ink bg-yellow text-ink">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink">Admin Access Only</h1>
        <p className="text-sm font-medium text-ink-dim">
          Volunteer accounts can claim and deliver bundles on the Home page, but cannot modify
          shelter needs or reset demo data.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            to="/"
            className="tech-btn tech-btn-secondary tech-focus inline-flex items-center justify-center px-4 text-xs"
          >
            Back to Home
          </Link>
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="tech-btn tech-btn-primary tech-focus px-4 text-xs"
          >
            Sign in as Admin
          </button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Admin Console</h1>
          <p className="text-sm font-medium text-ink-dim">
            Adjust shelter needs, register donated bundles, or reset demo state.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSwitchToVolunteer}
            className="tech-btn tech-btn-secondary tech-focus inline-flex items-center gap-1.5 px-3 text-xs"
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            Switch to Volunteer
          </button>
          <button
            type="button"
            disabled={resetMutation.isPending}
            onClick={() => {
              setConfirmResetOpen(true);
            }}
            className="tech-btn tech-btn-destructive tech-focus inline-flex items-center gap-2 px-4 text-xs disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Demo Data
          </button>
        </div>
      </div>

      <VolunteerTracker
        points={points}
        shelters={shelters}
        bundles={bundles}
        releasingBundleId={forceReleaseMutation.isPending ? forceReleaseMutation.variables : null}
        onForceRelease={(bundleId) => {
          forceReleaseMutation.mutate(bundleId);
        }}
      />

      <section aria-label="Shelter needs editor" className="space-y-3">
        <h2 className="text-lg font-extrabold tracking-tight text-ink">Shelter Needs</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {shelters.map((shelter) => {
            const draft = getDraft(shelter);
            const remBlanket = draft.blanket - shelter.reserved.blanket;
            const remJacket = draft.jacket - shelter.reserved.jacket;
            const flaggedBlanket = estimateFlaggedCount(shelter, 'blanket', draft.blanket);
            const flaggedJacket = estimateFlaggedCount(shelter, 'jacket', draft.jacket);
            const totalFlagged = flaggedBlanket + flaggedJacket;

            return (
              <Card key={shelter.shelterId} interactive className="space-y-3">
                <div className="flex items-center justify-between gap-2 border-b-2 border-ink/15 pb-2.5">
                  <div>
                    <h3 className="text-base font-extrabold text-ink">{shelter.name}</h3>
                    <p className="font-mono text-xs font-semibold text-ink-dim">
                      On the way: {shelter.reserved.blanket} blankets · {shelter.reserved.jacket}{' '}
                      jackets
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={needsMutation.isPending}
                    onClick={() => {
                      needsMutation.mutate({ shelterId: shelter.shelterId, needs: draft });
                    }}
                    className="tech-btn tech-btn-primary tech-focus px-3.5 text-xs disabled:opacity-45"
                  >
                    Save Needs
                  </button>
                </div>

                {(['blanket', 'jacket'] as const).map((itemType) => {
                  const val = draft[itemType];
                  const resultingRem = itemType === 'blanket' ? remBlanket : remJacket;
                  return (
                    <div
                      key={itemType}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-bg px-3 py-2"
                    >
                      <div>
                        <span className="text-xs font-extrabold uppercase text-ink">
                          {itemType}s
                        </span>
                        <span
                          className={`ml-3 font-mono text-xs font-bold ${
                            resultingRem < 0 ? 'text-red' : 'text-ink-dim'
                          }`}
                        >
                          still needed: {resultingRem}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Decrease ${shelter.name} ${itemType} need`}
                          onClick={() => {
                            setDraftNeeds((prev) => ({
                              ...prev,
                              [shelter.shelterId]: {
                                ...draft,
                                [itemType]: Math.max(0, val - 5),
                              },
                            }));
                          }}
                          className="tech-btn tech-btn-secondary tech-focus flex min-h-[34px] w-9 items-center justify-center font-mono text-sm"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={0}
                          aria-label={`${shelter.name} ${itemType} need`}
                          value={val}
                          onChange={(e) => {
                            const next = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                            setDraftNeeds((prev) => ({
                              ...prev,
                              [shelter.shelterId]: { ...draft, [itemType]: next },
                            }));
                          }}
                          className="tech-input min-h-[34px] w-16 px-2 py-1 text-center font-mono text-xs font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          aria-label={`Increase ${shelter.name} ${itemType} need`}
                          onClick={() => {
                            setDraftNeeds((prev) => ({
                              ...prev,
                              [shelter.shelterId]: { ...draft, [itemType]: val + 5 },
                            }));
                          }}
                          className="tech-btn tech-btn-secondary tech-focus flex min-h-[34px] w-9 items-center justify-center font-mono text-sm"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}

                {totalFlagged > 0 && (
                  <p className="flex items-center gap-2 rounded-xl border-2 border-ink bg-red/15 px-3 py-2 text-xs font-bold text-ink">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red" aria-hidden="true" />
                    Over-subscription warning: {totalFlagged} active claim(s) will be flagged
                    AT_RISK.
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      <Card className="space-y-3">
        <h2 className="border-b-2 border-ink/15 pb-2 text-base font-extrabold tracking-tight text-ink">
          Add Donated Bundle
        </h2>
        <form
          onSubmit={(e: SyntheticEvent) => {
            e.preventDefault();
            addBundleMutation.mutate();
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-4"
        >
          <select
            aria-label="Collection point"
            value={newPointId}
            onChange={(e) => {
              setNewPointId(e.target.value);
            }}
            className="tech-input px-3 py-2 text-sm font-semibold"
          >
            {points.map((p) => (
              <option key={p.pointId} value={p.pointId}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Item type"
            value={newItemType}
            onChange={(e) => {
              setNewItemType(e.target.value as ItemType);
            }}
            className="tech-input px-3 py-2 font-mono text-sm font-semibold"
          >
            <option value="blanket">blanket</option>
            <option value="jacket">jacket</option>
          </select>

          <input
            type="number"
            min={1}
            max={500}
            aria-label="Bundle quantity"
            value={newQty}
            onChange={(e) => {
              setNewQty(Math.max(1, Number.parseInt(e.target.value || '1', 10)));
            }}
            className="tech-input px-3 py-2 font-mono text-sm font-bold tabular-nums"
          />

          <button
            type="submit"
            disabled={addBundleMutation.isPending}
            className="tech-btn tech-btn-primary tech-focus inline-flex items-center justify-center gap-1.5 px-4 text-xs disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Bundle
          </button>
        </form>
      </Card>

      <Dialog
        open={confirmResetOpen}
        onClose={() => {
          setConfirmResetOpen(false);
        }}
        title="Reset Demo Data?"
      >
        <p className="mb-4 text-sm font-medium text-ink-dim">
          This will clear all points, shelters, bundles, and activity events and restore the initial
          Delhi NCR demo dataset.
        </p>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              setConfirmResetOpen(false);
            }}
            className="tech-btn tech-btn-secondary tech-focus px-4 text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={resetMutation.isPending}
            onClick={() => {
              resetMutation.mutate();
            }}
            className="tech-btn tech-btn-destructive tech-focus px-4 text-xs"
          >
            {resetMutation.isPending ? 'Resetting...' : 'Confirm Reset'}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
