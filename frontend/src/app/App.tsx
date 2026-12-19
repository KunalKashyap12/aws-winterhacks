import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Route, Routes } from 'react-router-dom';
import type { Bundle, ClaimConflictResponse } from '@blanket-run/shared';
import { ArrowRight, PackageCheck, RefreshCw, Shield, Zap } from 'lucide-react';
import { Card } from '../components/Card.js';
import { Footer } from '../components/Footer.js';
import { Skeleton } from '../components/Skeleton.js';
import { useToast } from '../components/Toast.js';
import { CoveragePage } from '../features/coverage/CoveragePage.js';
import { ActivityFeed } from '../features/activity/ActivityFeed.js';
import { AdminPage } from '../features/admin/AdminPage.js';
import { CallsignModal } from '../features/auth/CallsignModal.js';
import { AtRiskBanner } from '../features/claims/AtRiskBanner.js';
import { ClaimDrawer } from '../features/claims/ClaimDrawer.js';
import { ConflictDialog } from '../features/claims/ConflictDialog.js';
import { MyRunsPage } from '../features/claims/MyRunsPage.js';
import { ReassignDrawer } from '../features/claims/ReassignDrawer.js';
import { ClaimBoard } from '../features/dashboard/ClaimBoard.js';
import { Header } from '../features/dashboard/Header.js';
import { HeroDispatchBanner } from '../features/dashboard/HeroDispatchBanner.js';
import { HowItWorksStrip } from '../features/dashboard/HowItWorksStrip.js';
import { NextStepBanner } from '../features/dashboard/NextStepBanner.js';
import { PointsPanel } from '../features/dashboard/PointsPanel.js';
import { SheltersPanel } from '../features/dashboard/SheltersPanel.js';
import { StatsStrip } from '../features/dashboard/StatsStrip.js';
import { api, ApiError, ClaimConflictError } from '../lib/api.js';
import {
  getUserRole,
  getVolunteerIdentity,
  saveSessionAdminKey,
  saveUserRole,
  selectFixedVolunteer,
  type UserRole,
  type VolunteerIdentity,
} from '../lib/identity.js';
import {
  getVolunteerActiveClaims,
  getVolunteerAtRiskClaims,
  getVolunteerDeliveredCount,
} from '../lib/selectors.js';

type MobileTab = 'points' | 'board' | 'shelters' | 'feed';

export function App(): React.ReactElement {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [identity, setIdentity] = useState<VolunteerIdentity | null>(() => getVolunteerIdentity());
  const [role, setRole] = useState<UserRole>(() => getUserRole());
  const [editingCallsign, setEditingCallsign] = useState<boolean>(false);
  const [modalPreferredTab, setModalPreferredTab] = useState<UserRole | undefined>(undefined);
  const [mobileTab, setMobileTab] = useState<MobileTab>('points');

  const [claimingBundle, setClaimingBundle] = useState<Bundle | null>(null);
  const [reassigningBundle, setReassigningBundle] = useState<Bundle | null>(null);
  const [conflictState, setConflictState] = useState<{
    conflict: ClaimConflictResponse;
    bundleId: string;
  } | null>(null);

  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.getDashboard(),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

  const eventsQuery = useQuery({
    queryKey: ['events'],
    queryFn: () => api.getEvents(30),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

  const invalidateAll = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['events'] }),
    ]);
  };

  const handleMutationError = (err: unknown): void => {
    if (err instanceof ApiError) {
      pushToast(`${err.code}: ${err.message}`, 'error');
    } else {
      pushToast('Action failed. Please try again.', 'error');
    }
  };

  const claimMutation = useMutation({
    mutationFn: (vars: { bundleId: string; shelterId: string; requestId: string }) => {
      if (!identity) throw new Error('Callsign required');
      return api.claimBundle({
        bundleId: vars.bundleId,
        shelterId: vars.shelterId,
        volunteerId: identity.volunteerId,
        volunteerName: identity.callsign,
        requestId: vars.requestId,
      });
    },
    onSuccess: async (res) => {
      setClaimingBundle(null);
      setConflictState(null);
      await invalidateAll();
      pushToast(`Claimed ${res.bundle.bundleId} for ${res.shelter.name}`, 'success');
    },
    onError: async (err, vars) => {
      if (err instanceof ClaimConflictError) {
        setClaimingBundle(null);
        setConflictState({ conflict: err.conflict, bundleId: vars.bundleId });
        await invalidateAll();
        return;
      }
      handleMutationError(err);
    },
  });

  const releaseMutation = useMutation({
    mutationFn: (bundle: Bundle) => {
      if (!identity) throw new Error('Callsign required');
      return api.releaseClaim(bundle.bundleId, {
        volunteerId: identity.volunteerId,
        requestId: crypto.randomUUID(),
      });
    },
    onSuccess: async (res) => {
      await invalidateAll();
      pushToast(`Released ${res.bundle.bundleId} back to stock`, 'info');
    },
    onError: handleMutationError,
  });

  const deliverMutation = useMutation({
    mutationFn: (bundle: Bundle) => {
      if (!identity) throw new Error('Callsign required');
      return api.deliverBundle(bundle.bundleId, {
        volunteerId: identity.volunteerId,
        requestId: crypto.randomUUID(),
      });
    },
    onSuccess: async (res) => {
      await invalidateAll();
      pushToast(`Delivered ${res.bundle.bundleId} to ${res.shelter.name}`, 'success');
    },
    onError: handleMutationError,
  });

  const reassignMutation = useMutation({
    mutationFn: (vars: { bundle: Bundle; newShelterId: string }) => {
      if (!identity) throw new Error('Callsign required');
      return api.reassignClaim(vars.bundle.bundleId, {
        volunteerId: identity.volunteerId,
        newShelterId: vars.newShelterId,
        requestId: crypto.randomUUID(),
      });
    },
    onSuccess: async (res) => {
      setReassigningBundle(null);
      await invalidateAll();
      pushToast(`Reassigned ${res.bundle.bundleId} to ${res.newShelter.name}`, 'success');
    },
    onError: handleMutationError,
  });

  const dashboard = dashboardQuery.data;
  const activeClaims = useMemo(
    () => getVolunteerActiveClaims(identity?.volunteerId, dashboard?.bundles ?? []),
    [identity?.volunteerId, dashboard?.bundles],
  );
  const atRiskClaims = useMemo(
    () => getVolunteerAtRiskClaims(identity?.volunteerId, dashboard?.bundles ?? []),
    [identity?.volunteerId, dashboard?.bundles],
  );
  const deliveredCount = useMemo(
    () => getVolunteerDeliveredCount(identity?.volunteerId, dashboard?.bundles ?? []),
    [identity?.volunteerId, dashboard?.bundles],
  );

  const anyPending =
    claimMutation.isPending ||
    releaseMutation.isPending ||
    deliverMutation.isPending ||
    reassignMutation.isPending;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-bg text-ink">
      <Header
        identity={identity}
        role={role}
        lastSyncedAt={dashboardQuery.dataUpdatedAt || null}
        onEditCallsign={() => {
          setModalPreferredTab(undefined);
          setEditingCallsign(true);
        }}
        onOpenAdminLogin={() => {
          setModalPreferredTab('admin');
          setEditingCallsign(true);
        }}
      />

      {dashboard && (
        <AtRiskBanner
          atRiskClaims={atRiskClaims}
          shelters={dashboard.shelters}
          isPending={anyPending}
          onReassign={(bundle) => {
            setReassigningBundle(bundle);
          }}
          onRelease={(bundle) => {
            releaseMutation.mutate(bundle);
          }}
        />
      )}

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 pb-24 sm:px-6 md:pb-8">
        {dashboardQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-28" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
            </div>
          </div>
        ) : dashboardQuery.isError || !dashboard ? (
          <Card className="p-8 text-center">
            <p className="text-lg font-extrabold text-red">Unable to reach SardiShield API</p>
            <p className="mt-1 text-sm font-medium text-ink-dim">
              Could not connect to the backend service. Please try again in a moment.
            </p>
            <button
              type="button"
              onClick={() => {
                void dashboardQuery.refetch();
              }}
              className="tech-btn tech-btn-primary tech-focus mt-4 px-5 text-sm"
            >
              Try again
            </button>
          </Card>
        ) : (
          <Routes>
            <Route
              path="/"
              element={
                <div className="space-y-5">
                  <HeroDispatchBanner
                    pointsCount={dashboard.points.length}
                    sheltersCount={dashboard.shelters.length}
                    stats={dashboard.stats}
                  />

                  <NextStepBanner
                    hasCallsign={identity !== null}
                    activeClaimsCount={activeClaims.length}
                    hasAtRisk={atRiskClaims.length > 0}
                  />

                  <HowItWorksStrip />

                  {/* 4 Colored Stat Tiles */}
                  <StatsStrip stats={dashboard.stats} />

                  {/* Desktop & Tablet: Combined Pick up & Drop off Panels side-by-side */}
                  <div className="hidden md:grid md:grid-cols-2 md:items-start md:gap-4">
                    <PointsPanel
                      points={dashboard.points}
                      bundles={dashboard.bundles}
                      onClaimBundle={(bundle) => {
                        setClaimingBundle(bundle);
                      }}
                    />
                    <SheltersPanel shelters={dashboard.shelters} points={dashboard.points} />
                  </div>

                  {/* Desktop & Tablet: Activity Feed + Runner Tools + Atomic Claims */}
                  <div className="hidden md:grid md:grid-cols-1 md:items-stretch md:gap-4 lg:grid-cols-12">
                    <div className="flex flex-col lg:col-span-7">
                      <ActivityFeed
                        events={eventsQuery.data?.events ?? []}
                        isLoading={eventsQuery.isLoading}
                        isError={eventsQuery.isError}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5">
                      <Card className="flex flex-col justify-between gap-3 bg-yellow p-4">
                        <h2 className="text-base font-extrabold text-ink">Runner Tools</h2>
                        <div className="space-y-2">
                          <Link
                            to="/runs"
                            className="tech-btn tech-btn-secondary tech-focus flex w-full items-center justify-between px-3 text-sm"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <PackageCheck className="h-4 w-4 text-blue" aria-hidden="true" />
                              My Runs
                            </span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          {role === 'admin' && (
                            <Link
                              to="/admin"
                              className="tech-btn tech-btn-secondary tech-focus flex w-full items-center justify-between px-3 text-sm"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Shield className="h-4 w-4 text-blue" aria-hidden="true" />
                                Admin Console
                              </span>
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              void invalidateAll();
                            }}
                            className="tech-btn tech-btn-secondary tech-focus flex w-full items-center justify-between px-3 text-sm"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <RefreshCw className="h-4 w-4 text-blue" aria-hidden="true" />
                              Sync Now
                            </span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </Card>

                      <Card className="flex flex-col justify-between bg-blue p-4 text-surface">
                        <div>
                          <Zap className="h-5 w-5 text-yellow" aria-hidden="true" />
                          <div className="mt-2 text-lg font-extrabold leading-snug">
                            Atomic Claims, Zero Drift.
                          </div>
                          <p className="mt-1 text-sm font-medium text-surface/90">
                            Every claim and reassignment runs inside DynamoDB transactions.
                          </p>
                        </div>
                        <Link
                          to="/runs"
                          className="tech-btn tech-btn-primary tech-focus mt-3 flex items-center justify-center gap-1.5 text-sm"
                        >
                          <span>Open My Runs</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </Card>
                    </div>
                  </div>

                  {/* Desktop & Tablet: 4 equal-height Claim Board lanes */}
                  <div className="hidden md:block">
                    <ClaimBoard
                      bundles={dashboard.bundles}
                      points={dashboard.points}
                      shelters={dashboard.shelters}
                      volunteerId={identity?.volunteerId}
                      onReassignBundle={(bundle) => {
                        setReassigningBundle(bundle);
                      }}
                    />
                  </div>

                  {/* Mobile single-tab view */}
                  <div className="md:hidden">
                    {mobileTab === 'points' && (
                      <PointsPanel
                        points={dashboard.points}
                        bundles={dashboard.bundles}
                        onClaimBundle={(bundle) => {
                          setClaimingBundle(bundle);
                        }}
                      />
                    )}
                    {mobileTab === 'board' && (
                      <ClaimBoard
                        bundles={dashboard.bundles}
                        points={dashboard.points}
                        shelters={dashboard.shelters}
                        volunteerId={identity?.volunteerId}
                        onReassignBundle={(bundle) => {
                          setReassigningBundle(bundle);
                        }}
                      />
                    )}
                    {mobileTab === 'shelters' && (
                      <SheltersPanel shelters={dashboard.shelters} points={dashboard.points} />
                    )}
                    {mobileTab === 'feed' && (
                      <ActivityFeed
                        events={eventsQuery.data?.events ?? []}
                        isLoading={eventsQuery.isLoading}
                        isError={eventsQuery.isError}
                      />
                    )}
                  </div>
                </div>
              }
            />
            <Route
              path="/runs"
              element={
                <MyRunsPage
                  activeClaims={activeClaims}
                  deliveredCount={deliveredCount}
                  points={dashboard.points}
                  shelters={dashboard.shelters}
                  isPending={anyPending}
                  onDeliver={(bundle) => {
                    deliverMutation.mutate(bundle);
                  }}
                  onReassign={(bundle) => {
                    setReassigningBundle(bundle);
                  }}
                  onRelease={(bundle) => {
                    releaseMutation.mutate(bundle);
                  }}
                />
              }
            />
            <Route
              path="/coverage"
              element={
                <CoveragePage
                  shelters={dashboard.shelters}
                  points={dashboard.points}
                  bundles={dashboard.bundles}
                  stats={dashboard.stats}
                />
              }
            />
            <Route
              path="/admin"
              element={
                <AdminPage
                  role={role}
                  points={dashboard.points}
                  shelters={dashboard.shelters}
                  bundles={dashboard.bundles}
                  onSwitchToAdmin={() => {
                    setModalPreferredTab('admin');
                    setEditingCallsign(true);
                  }}
                  onSwitchToVolunteer={() => {
                    saveUserRole('volunteer');
                    setRole('volunteer');
                    pushToast('Switched to Volunteer view', 'info');
                  }}
                />
              }
            />
          </Routes>
        )}
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile view tabs"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t-2 border-ink bg-surface md:hidden"
      >
        {(
          [
            ['points', 'Points'],
            ['board', 'Board'],
            ['shelters', 'Shelters'],
            ['feed', 'Feed'],
          ] as const
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setMobileTab(tab);
            }}
            className={`min-h-[48px] text-xs font-extrabold ${
              mobileTab === tab ? 'bg-yellow text-ink' : 'text-ink-dim'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <Footer
        pointsCount={dashboard?.points.length ?? 0}
        sheltersCount={dashboard?.shelters.length ?? 0}
      />

      <CallsignModal
        open={(identity === null && role !== 'admin') || editingCallsign}
        initialCallsign={identity?.callsign ?? ''}
        initialRole={role}
        preferredTab={modalPreferredTab}
        allowClose={identity !== null || role === 'admin'}
        onClose={() => {
          setEditingCallsign(false);
          setModalPreferredTab(undefined);
        }}
        onSaveVolunteer={(volunteer) => {
          const saved = selectFixedVolunteer(volunteer);
          saveUserRole('volunteer');
          setIdentity(saved);
          setRole('volunteer');
          setEditingCallsign(false);
          setModalPreferredTab(undefined);
        }}
        onSaveAdmin={(adminKey) => {
          saveSessionAdminKey(adminKey);
          saveUserRole('admin');
          setRole('admin');
          setEditingCallsign(false);
          setModalPreferredTab(undefined);
          pushToast('Signed in as Admin', 'success');
        }}
      />

      {dashboard && (
        <ClaimDrawer
          bundle={claimingBundle}
          points={dashboard.points}
          shelters={dashboard.shelters}
          isPending={claimMutation.isPending}
          onClose={() => {
            setClaimingBundle(null);
          }}
          onConfirmClaim={(bundle, shelterId, requestId) => {
            claimMutation.mutate({
              bundleId: bundle.bundleId,
              shelterId,
              requestId,
            });
          }}
        />
      )}

      <ConflictDialog
        conflict={conflictState?.conflict ?? null}
        bundleId={conflictState?.bundleId ?? null}
        isPending={claimMutation.isPending}
        onClose={() => {
          setConflictState(null);
        }}
        onSelectAlternative={(bundleId, shelterId) => {
          claimMutation.mutate({
            bundleId,
            shelterId,
            requestId: crypto.randomUUID(),
          });
        }}
      />

      <ReassignDrawer
        bundle={reassigningBundle}
        isPending={reassignMutation.isPending}
        onClose={() => {
          setReassigningBundle(null);
        }}
        onConfirmReassign={(bundle, newShelterId) => {
          reassignMutation.mutate({ bundle, newShelterId });
        }}
      />
    </div>
  );
}
