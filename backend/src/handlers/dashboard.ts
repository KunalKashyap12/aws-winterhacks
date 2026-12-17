import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { getDashboardData } from '../domain/dashboard.js';
import { errorResponse, getRequestId, jsonResponse } from '../lib/http.js';

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const requestId = getRequestId(event);
  try {
    const data = await getDashboardData();
    return jsonResponse(200, { ...data, requestId }, { noStore: true });
  } catch (err) {
    return errorResponse(err, requestId);
  }
}
