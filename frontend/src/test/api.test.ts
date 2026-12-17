import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, ClaimConflictError } from '../lib/api.js';

describe('frontend api client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps error envelope into ApiError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'UNAUTHORIZED', message: 'Invalid admin key' },
          requestId: 'req-abc',
        }),
        { status: 401, headers: { 'content-type': 'application/json' } },
      ),
    );

    let caught: unknown;
    try {
      await api.resetDemo('wrong-key');
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({
      name: 'ApiError',
      code: 'UNAUTHORIZED',
      status: 401,
      requestId: 'req-abc',
    });
  });

  it('maps 409 claim conflict into ClaimConflictError with alternatives', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 'SHELTER_NEED_EXCEEDED',
          message: 'This shelter no longer needs that many',
          alternatives: [
            {
              shelterId: 's_sarai',
              name: 'Sarai Kale Khan Shelter',
              area: 'Sarai Kale Khan',
              distanceKm: 4.5,
              remaining: { blanket: 40, jacket: 30 },
            },
          ],
          requestId: 'req-409',
        }),
        { status: 409, headers: { 'content-type': 'application/json' } },
      ),
    );

    await expect(
      api.claimBundle({
        bundleId: 'b_hk_01',
        shelterId: 's_yamuna',
        volunteerId: '00000000-0000-4000-8000-000000000001',
        volunteerName: 'Frost-01',
        requestId: 'req-12345678',
      }),
    ).rejects.toBeInstanceOf(ClaimConflictError);
  });
});
