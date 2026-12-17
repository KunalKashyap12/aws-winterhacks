import {
  ClaimRequestSchema,
  DeliverRequestSchema,
  ReassignRequestSchema,
  ReleaseRequestSchema,
} from '@blanket-run/shared';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { claimBundle, deliverBundle, reassignClaim, releaseClaim } from '../domain/claims.js';
import { NotFoundError } from '../lib/errors.js';
import {
  errorResponse,
  getRequestId,
  jsonResponse,
  parseJsonBody,
  requirePathParam,
} from '../lib/http.js';

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const requestId = getRequestId(event);
  try {
    const method = event.requestContext.http.method.toUpperCase();
    const path = event.rawPath;

    if (method === 'POST' && path === '/claims') {
      const body = parseJsonBody(event, ClaimRequestSchema);
      const result = await claimBundle(body);
      if (!result.ok) {
        return jsonResponse(409, {
          code: result.code,
          message: result.message,
          alternatives: result.alternatives,
          requestId,
        });
      }
      return jsonResponse(200, {
        bundle: result.bundle,
        shelter: result.shelter,
        requestId,
      });
    }

    if (method === 'POST' && path.endsWith('/release')) {
      const bundleId = requirePathParam(event, 'bundleId');
      const body = parseJsonBody(event, ReleaseRequestSchema);
      const result = await releaseClaim(bundleId, body);
      return jsonResponse(200, { ...result, requestId });
    }

    if (method === 'POST' && path.endsWith('/deliver')) {
      const bundleId = requirePathParam(event, 'bundleId');
      const body = parseJsonBody(event, DeliverRequestSchema);
      const result = await deliverBundle(bundleId, body);
      return jsonResponse(200, { ...result, requestId });
    }

    if (method === 'POST' && path.endsWith('/reassign')) {
      const bundleId = requirePathParam(event, 'bundleId');
      const body = parseJsonBody(event, ReassignRequestSchema);
      const result = await reassignClaim(bundleId, body);
      return jsonResponse(200, { ...result, requestId });
    }

    throw new NotFoundError(`Route not found: ${method} ${path}`);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
