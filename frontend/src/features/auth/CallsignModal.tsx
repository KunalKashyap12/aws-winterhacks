import { useEffect, useState, type SyntheticEvent } from 'react';
import { Shield, User } from 'lucide-react';
import { Dialog } from '../../components/Dialog.js';
import { FIXED_VOLUNTEERS, type FixedVolunteer, type UserRole } from '../../lib/identity.js';

export interface CallsignModalProps {
  open: boolean;
  initialCallsign?: string;
  initialRole?: UserRole;
  preferredTab?: UserRole | undefined;
  allowClose?: boolean;
  onClose: () => void;
  onSaveVolunteer: (volunteer: FixedVolunteer) => void;
  onSaveAdmin: (adminKey: string) => void;
}

export function CallsignModal({
  open,
  initialCallsign = '',
  initialRole = 'volunteer',
  preferredTab,
  allowClose = false,
  onClose,
  onSaveVolunteer,
  onSaveAdmin,
}: CallsignModalProps): React.ReactElement {
  const defaultVolunteerId = FIXED_VOLUNTEERS[0]?.volunteerId ?? '';
  const [tab, setTab] = useState<UserRole>(preferredTab ?? initialRole);
  const [selectedId, setSelectedId] = useState<string>(
    () =>
      FIXED_VOLUNTEERS.find((v) => v.callsign.toLowerCase() === initialCallsign.toLowerCase())
        ?.volunteerId ?? defaultVolunteerId,
  );
  const [adminKey, setAdminKey] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(preferredTab ?? initialRole);
      const matched = FIXED_VOLUNTEERS.find(
        (v) => v.callsign.toLowerCase() === initialCallsign.toLowerCase(),
      );
      setSelectedId(matched?.volunteerId ?? defaultVolunteerId);
      setAdminKey('');
      setError(null);
    }
  }, [open, preferredTab, initialRole, initialCallsign, defaultVolunteerId]);

  const handleSubmit = (e: SyntheticEvent): void => {
    e.preventDefault();
    if (tab === 'admin') {
      const trimmed = adminKey.trim();
      if (!trimmed) {
        setError('Admin key is required');
        return;
      }
      setError(null);
      onSaveAdmin(trimmed);
      return;
    }

    const chosen =
      FIXED_VOLUNTEERS.find((v) => v.volunteerId === selectedId) ?? FIXED_VOLUNTEERS[0];
    if (!chosen) {
      setError('Please select a volunteer profile');
      return;
    }
    setError(null);
    onSaveVolunteer(chosen);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={tab === 'admin' ? 'Coordinator Sign-In' : 'Volunteer Sign-In'}
      allowClose={allowClose}
    >
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-ink bg-bg p-1">
        <button
          type="button"
          onClick={() => {
            setTab('volunteer');
            setError(null);
          }}
          className={`tech-focus inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition-colors ${
            tab === 'volunteer' ? 'bg-yellow text-ink' : 'text-ink-dim hover:text-ink'
          }`}
        >
          <User className="h-3.5 w-3.5" aria-hidden="true" />
          Volunteer
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('admin');
            setError(null);
          }}
          className={`tech-focus inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-extrabold transition-colors ${
            tab === 'admin' ? 'bg-blue text-surface' : 'text-ink-dim hover:text-ink'
          }`}
        >
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          Admin
        </button>
      </div>

      {tab === 'volunteer' ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm font-medium text-ink-dim">
            Select your volunteer profile for tonight&apos;s winter relief run.
          </p>
          <div className="space-y-2">
            {FIXED_VOLUNTEERS.map((v) => {
              const selected = v.volunteerId === selectedId;
              return (
                <button
                  key={v.volunteerId}
                  type="button"
                  onClick={() => {
                    setSelectedId(v.volunteerId);
                    if (error) setError(null);
                  }}
                  className={`tech-focus flex w-full items-center justify-between rounded-xl border-2 border-ink px-3.5 py-2.5 text-left transition-colors ${
                    selected
                      ? 'bg-yellow text-ink shadow-[2px_2px_0_var(--ink)]'
                      : 'bg-bg text-ink hover:bg-surface-2'
                  }`}
                >
                  <span className="font-mono text-sm font-extrabold">{v.callsign}</span>
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            className="tech-btn tech-btn-primary tech-focus w-full px-4 text-sm"
          >
            Continue as Volunteer
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm font-medium text-ink-dim">
            Enter the Coordinator Admin Key (`x-admin-key`) to unlock the Admin Console.
          </p>
          <div>
            <label htmlFor="admin-key-input" className="mb-1.5 block text-xs font-bold text-ink">
              Admin Key
            </label>
            <input
              id="admin-key-input"
              type="password"
              value={adminKey}
              onChange={(e) => {
                setAdminKey(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter x-admin-key"
              className="tech-input w-full px-3.5 py-2 font-mono text-sm font-semibold"
            />
            {error && <p className="mt-1.5 text-xs font-bold text-red">{error}</p>}
          </div>
          <button
            type="submit"
            className="tech-btn tech-btn-primary tech-focus w-full px-4 text-sm"
          >
            Sign in as Admin
          </button>
        </form>
      )}
    </Dialog>
  );
}
