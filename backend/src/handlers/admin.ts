import { AddBundleRequestSchema, UpdateNeedsRequestSchema } from '@blanket-run/shared';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { addBundle } from '../domain/bundles.js';
import { adminForceRelease } from '../domain/claims.js';
import { updateShelterNeeds } from '../domain/shelters.js';
import { requireAdminKey } from '../lib/auth.js';
import { getEnv } from '../lib/env.js';
import { ForbiddenError, NotFoundError } from '../lib/errors.js';
import {
  errorResponse,
  getRequestId,
  jsonResponse,
  parseJsonBody,
  requirePathParam,
} from '../lib/http.js';
import { seedDemo } from '../seed/seedDemo.js';

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const requestId = getRequestId(event);
  try {
    requireAdminKey(event);

    const method = event.requestContext.http.method.toUpperCase();
    const path = event.rawPath;

    if (method === 'PATCH' && path.endsWith('/needs')) {
      const shelterId = requirePathParam(event, 'shelterId');
      const body = parseJsonBody(event, UpdateNeedsRequestSchema);
      const shelter = await updateShelterNeeds(shelterId, body.needs);
      return jsonResponse(200, { shelter, requestId });
    }

    if (method === 'POST' && path.endsWith('/bundles')) {
      const pointId = requirePathParam(event, 'pointId');
      const body = parseJsonBody(event, AddBundleRequestSchema);
      const bundle = await addBundle(pointId, body.itemType, body.qty);
      return jsonResponse(201, { bundle, requestId });
    }

    if (method === 'POST' && /^\/admin\/bundles\/[^/]+\/release$/.test(path)) {
      const bundleId = requirePathParam(event, 'bundleId');
      const result = await adminForceRelease(bundleId, requestId);
      return jsonResponse(200, { ...result, requestId });
    }

    if (method === 'POST' && path === '/admin/reset-demo') {
      if (getEnv().DEMO_MODE !== 'true') {
        throw new ForbiddenError('Demo reset is disabled unless DEMO_MODE=true');
      }
      const counts = await seedDemo();
      return jsonResponse(200, { reset: true, ...counts, requestId });
    }

    throw new NotFoundError(`Route not found: ${method} ${path}`);
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
