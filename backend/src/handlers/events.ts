import { EventsQuerySchema } from '@blanket-run/shared';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { z } from 'zod';
import { getEventsFeed } from '../domain/events.js';
import { ValidationError } from '../lib/errors.js';
import { errorResponse, getRequestId, jsonResponse } from '../lib/http.js';

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const requestId = getRequestId(event);
  try {
    const parsed = EventsQuerySchema.safeParse({
      limit: event.queryStringParameters?.['limit'],
    });
    if (!parsed.success) {
      throw new ValidationError('Invalid query parameters', z.treeifyError(parsed.error));
    }
    const events = await getEventsFeed(parsed.data.limit);
    return jsonResponse(200, { events, requestId }, { noStore: true });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
