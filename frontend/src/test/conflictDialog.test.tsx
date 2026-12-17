import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConflictDialog } from '../features/claims/ConflictDialog.js';

describe('ConflictDialog', () => {
  it('renders BUNDLE_UNAVAILABLE copy', () => {
    render(
      <ConflictDialog
        conflict={{
          code: 'BUNDLE_UNAVAILABLE',
          message: 'Another volunteer just claimed this bundle',
          alternatives: [],
          requestId: 'req-1',
        }}
        bundleId="b_hk_01"
        isPending={false}
        onClose={vi.fn()}
        onSelectAlternative={vi.fn()}
      />,
    );

    expect(screen.getByText('Another volunteer just claimed this bundle')).toBeInTheDocument();
  });

  it('renders SHELTER_NEED_EXCEEDED alternatives and triggers one-tap claim', () => {
    const onSelectAlternative = vi.fn();
    render(
      <ConflictDialog
        conflict={{
          code: 'SHELTER_NEED_EXCEEDED',
          message: 'This shelter no longer needs that many',
          alternatives: [
            {
              shelterId: 's_sarai',
              name: 'Sarai Kale Khan Shelter',
              area: 'Sarai Kale Khan',
              distanceKm: 4.2,
              remaining: { blanket: 40, jacket: 30 },
            },
          ],
          requestId: 'req-2',
        }}
        bundleId="b_hk_01"
        isPending={false}
        onClose={vi.fn()}
        onSelectAlternative={onSelectAlternative}
      />,
    );

    expect(screen.getByText('Sarai Kale Khan Shelter')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Claim Here' }));
    expect(onSelectAlternative).toHaveBeenCalledWith('b_hk_01', 's_sarai');
  });
});
