import {
  AddBundleResponseSchema,
  AlternativesResponseSchema,
  ApiErrorEnvelopeSchema,
  ClaimConflictResponseSchema,
  ClaimSuccessResponseSchema,
  DashboardResponseSchema,
  DeliverResponseSchema,
  EventsResponseSchema,
  ReassignResponseSchema,
  ReleaseResponseSchema,
  ResetDemoResponseSchema,
  UpdateNeedsResponseSchema,
  type AddBundleRequest,
  type AddBundleResponse,
  type AlternativesResponse,
  type ClaimConflictResponse,
  type ClaimRequest,
  type ClaimSuccessResponse,
  type DashboardResponse,
  type DeliverRequest,
  type DeliverResponse,
  type ErrorCode,
  type EventsResponse,
  type ReassignRequest,
  type ReassignResponse,
  type ReleaseRequest,
  type ReleaseResponse,
  type ResetDemoResponse,
  type UpdateNeedsRequest,
  type UpdateNeedsResponse,
} from '@blanket-run/shared';
import type { ZodType } from 'zod';

export class ApiError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly requestId: string;

  constructor(code: ErrorCode, status: number, message: string, requestId: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

export class ClaimConflictError extends Error {
  public readonly conflict: ClaimConflictResponse;

  constructor(conflict: ClaimConflictResponse) {
    super(conflict.message);
    this.name = 'ClaimConflictError';
    this.conflict = conflict;
  }
}

const DEFAULT_PROD_API_URL = 'https://oz77vn7a7b.execute-api.ap-southeast-2.amazonaws.com';

function getBaseUrl(): string {
  const configured = import.meta.env['VITE_API_URL'] as string | undefined;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return DEFAULT_PROD_API_URL;
  }
  return 'http://localhost:3001';
}

async function requestJson<T>(
  path: string,
  schema: ZodType<T>,
  init?: { method?: string; body?: string; headers?: Record<string, string> },
): Promise<T> {
  const res = await fetch(`${getBaseUrl()}${path}`, {
    method: init?.method ?? 'GET',
    ...(init?.body !== undefined ? { body: init.body } : {}),
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const raw: unknown = await res.json();

  if (!res.ok) {
    const parsedErr = ApiErrorEnvelopeSchema.safeParse(raw);
    if (parsedErr.success) {
      throw new ApiError(
        parsedErr.data.error.code,
        res.status,
        parsedErr.data.error.message,
        parsedErr.data.requestId,
      );
    }
    throw new ApiError(
      'INTERNAL_ERROR',
      res.status,
      `Request failed (${String(res.status)})`,
      'unknown',
    );
  }

  return schema.parse(raw);
}

export const api = {
  getDashboard(): Promise<DashboardResponse> {
    return requestJson('/dashboard', DashboardResponseSchema, { method: 'GET' });
  },

  getEvents(limit = 30): Promise<EventsResponse> {
    return requestJson(`/events?limit=${String(limit)}`, EventsResponseSchema, { method: 'GET' });
  },

  async claimBundle(body: ClaimRequest): Promise<ClaimSuccessResponse> {
    const res = await fetch(`${getBaseUrl()}/claims`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

    const raw: unknown = await res.json();

    if (res.status === 409) {
      const conflict = ClaimConflictResponseSchema.safeParse(raw);
      if (conflict.success) {
        throw new ClaimConflictError(conflict.data);
      }
    }

    if (!res.ok) {
      const parsedErr = ApiErrorEnvelopeSchema.safeParse(raw);
      if (parsedErr.success) {
        throw new ApiError(
          parsedErr.data.error.code,
          res.status,
          parsedErr.data.error.message,
          parsedErr.data.requestId,
        );
      }
      throw new ApiError('INTERNAL_ERROR', res.status, 'Failed to claim bundle', 'unknown');
    }

    return ClaimSuccessResponseSchema.parse(raw);
  },

  releaseClaim(bundleId: string, body: ReleaseRequest): Promise<ReleaseResponse> {
    return requestJson(`/claims/${encodeURIComponent(bundleId)}/release`, ReleaseResponseSchema, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  deliverBundle(bundleId: string, body: DeliverRequest): Promise<DeliverResponse> {
    return requestJson(`/claims/${encodeURIComponent(bundleId)}/deliver`, DeliverResponseSchema, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  reassignClaim(bundleId: string, body: ReassignRequest): Promise<ReassignResponse> {
    return requestJson(`/claims/${encodeURIComponent(bundleId)}/reassign`, ReassignResponseSchema, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  getAlternatives(bundleId: string): Promise<AlternativesResponse> {
    return requestJson(
      `/bundles/${encodeURIComponent(bundleId)}/alternatives`,
      AlternativesResponseSchema,
      { method: 'GET' },
    );
  },

  updateShelterNeeds(
    shelterId: string,
    body: UpdateNeedsRequest,
    adminKey?: string,
  ): Promise<UpdateNeedsResponse> {
    return requestJson(
      `/shelters/${encodeURIComponent(shelterId)}/needs`,
      UpdateNeedsResponseSchema,
      {
        method: 'PATCH',
        headers: {
          ...(adminKey ? { 'x-admin-key': adminKey } : {}),
        },
        body: JSON.stringify(body),
      },
    );
  },

  addBundle(
    pointId: string,
    body: AddBundleRequest,
    adminKey?: string,
  ): Promise<AddBundleResponse> {
    return requestJson(`/points/${encodeURIComponent(pointId)}/bundles`, AddBundleResponseSchema, {
      method: 'POST',
      headers: {
        ...(adminKey ? { 'x-admin-key': adminKey } : {}),
      },
      body: JSON.stringify(body),
    });
  },

  adminReleaseBundle(bundleId: string, adminKey?: string): Promise<ReleaseResponse> {
    return requestJson(
      `/admin/bundles/${encodeURIComponent(bundleId)}/release`,
      ReleaseResponseSchema,
      {
        method: 'POST',
        headers: {
          ...(adminKey ? { 'x-admin-key': adminKey } : {}),
        },
      },
    );
  },

  resetDemo(adminKey?: string): Promise<ResetDemoResponse> {
    return requestJson('/admin/reset-demo', ResetDemoResponseSchema, {
      method: 'POST',
      headers: {
        ...(adminKey ? { 'x-admin-key': adminKey } : {}),
      },
    });
  },
};
