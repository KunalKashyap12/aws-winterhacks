import { describe, expect, it } from 'vitest';
import {
  CallsignSchema,
  ClaimRequestSchema,
  UpdateNeedsRequestSchema,
} from '@blanket-run/shared';

describe('shared schemas', () => {
  it('validates and trims callsigns', () => {
    expect(CallsignSchema.parse('  Frost-01  ')).toBe('Frost-01');
    expect(CallsignSchema.safeParse('A').success).toBe(false);
    expect(CallsignSchema.safeParse('A'.repeat(25)).success).toBe(false);
  });

  it('rejects negative shelter needs', () => {
    expect(UpdateNeedsRequestSchema.safeParse({ needs: { blanket: -1, jacket: 0 } }).success).toBe(
      false,
    );
    expect(UpdateNeedsRequestSchema.safeParse({ needs: { blanket: 10, jacket: 5 } }).success).toBe(
      true,
    );
  });

  it('validates ClaimRequestSchema', () => {
    const valid = ClaimRequestSchema.safeParse({
      bundleId: 'b_hk_01',
      shelterId: 's_yamuna',
      volunteerId: '00000000-0000-4000-8000-000000000001',
      volunteerName: 'Frost-01',
      requestId: 'req-12345678',
    });
    expect(valid.success).toBe(true);
  });
});
