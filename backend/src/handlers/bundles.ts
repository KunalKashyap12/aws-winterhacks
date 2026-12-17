import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { getBundleAlternatives } from '../domain/bundles.js';
import { errorResponse, getRequestId, jsonResponse, requirePathParam } from '../lib/http.js';

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const requestId = getRequestId(event);
  try {
    const bundleId = requirePathParam(event, 'bundleId');
    const alternatives = await getBundleAlternatives(bundleId);
    return jsonResponse(200, { bundleId, alternatives, requestId }, { noStore: true });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
