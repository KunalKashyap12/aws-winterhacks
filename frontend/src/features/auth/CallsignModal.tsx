import { useState, type SyntheticEvent } from 'react';
import { CallsignSchema } from '@blanket-run/shared';
import { Dialog } from '../../components/Dialog.js';

export interface CallsignModalProps {
  open: boolean;
  initialCallsign?: string;
  allowClose?: boolean;
  onClose: () => void;
  onSave: (callsign: string) => void;
}

export function CallsignModal({
  open,
  initialCallsign = '',
  allowClose = false,
  onClose,
  onSave,
}: CallsignModalProps): React.ReactElement {
  const [value, setValue] = useState(initialCallsign);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: SyntheticEvent): void => {
    e.preventDefault();
    const parsed = CallsignSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid callsign');
      return;
    }
    setError(null);
    onSave(parsed.data);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Enter your callsign"
      allowClose={allowClose}
    >
      <p className="mb-4 text-sm font-medium text-ink-dim">
        Choose a radio callsign for tonight&apos;s winter relief run. No password required.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="callsign-input" className="mb-1.5 block text-xs font-bold text-ink">
            Callsign (2–24 characters)
          </label>
          <input
            id="callsign-input"
            type="text"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Frost-01"
            maxLength={24}
            className="tech-input w-full px-3.5 py-2 font-mono text-sm font-semibold"
          />
          {error && <p className="mt-1.5 text-xs font-bold text-red">{error}</p>}
        </div>
        <button type="submit" className="tech-btn tech-btn-primary tech-focus w-full px-4 text-sm">
          Confirm Callsign
        </button>
      </form>
    </Dialog>
  );
}
