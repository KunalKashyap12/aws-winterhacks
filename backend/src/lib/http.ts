import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { z, type ZodType } from 'zod';
import { AppError, ValidationError } from './errors.js';
import { logger } from './logger.js';

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
} as const;

export function getRequestId(event: APIGatewayProxyEventV2): string {
  return event.requestContext.requestId || randomUUID();
}

export function jsonResponse(
  statusCode: number,
  body: Record<string, unknown>,
  options?: { noStore?: boolean },
): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: {
      ...JSON_HEADERS,
      ...(options?.noStore ? { 'cache-control': 'no-store' } : {}),
    },
    body: JSON.stringify(body),
  };
}

export function errorResponse(err: unknown, requestId: string): APIGatewayProxyStructuredResultV2 {
  if (err instanceof AppError) {
    logger.warn('Application error', {
      requestId,
      code: err.code,
      statusCode: err.statusCode,
      message: err.message,
    });
    return jsonResponse(err.statusCode, {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
      requestId,
    });
  }

  logger.error('Unhandled error', {
    requestId,
    error: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : err,
  });
  return jsonResponse(500, {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
    requestId,
  });
}

export function parseJsonBody<T>(event: APIGatewayProxyEventV2, schema: ZodType<T>): T {
  if (!event.body) {
    throw new ValidationError('Request body is required');
  }
  let raw: unknown;
  try {
    const decoded = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;
    raw = JSON.parse(decoded);
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ValidationError('Invalid request payload', z.treeifyError(parsed.error));
  }
  return parsed.data;
}

export function requirePathParam(event: APIGatewayProxyEventV2, name: string): string {
  const value = event.pathParameters?.[name];
  if (!value || value.trim().length === 0) {
    throw new ValidationError(`Missing path parameter: ${name}`);
  }
  return value.trim();
}
