import { useState } from 'react';
import { Card } from '../../components/Card.js';

const STORAGE_KEY = 'blanket_run_hide_how_it_works';

function readHidden(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function HowItWorksStrip(): React.ReactElement | null {
  const [hidden, setHidden] = useState<boolean>(() => readHidden());

  if (hidden) return null;

  const steps = [
    { num: '1', title: 'Pick a bundle', desc: 'Choose blankets or jackets at a collection point.' },
    { num: '2', title: 'Choose a shelter', desc: 'Assign it where need is still open.' },
    { num: '3', title: 'Deliver & confirm', desc: 'Mark delivered; live counts update for all.' },
  ];

  const handleHide = (): void => {
    setHidden(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-extrabold uppercase tracking-wider text-blue">
          How it works
        </span>
        <button
          type="button"
          onClick={handleHide}
          className="tech-focus rounded-lg border-2 border-ink bg-surface-2 px-3 py-1 text-sm font-bold text-ink hover:bg-yellow"
        >
          Hide
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {steps.map((s) => (
          <div
            key={s.num}
            className="flex items-start gap-3 rounded-xl border-2 border-ink bg-bg p-3.5"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-yellow font-mono text-sm font-extrabold text-ink">
              {s.num}
            </span>
            <div>
              <div className="text-base font-extrabold text-ink">{s.title}</div>
              <p className="text-sm font-medium text-ink-dim">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
