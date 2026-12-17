import { timingSafeEqual } from 'node:crypto';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { getEnv } from './env.js';
import { ForbiddenError, UnauthorizedError } from './errors.js';

export function requireAdminKey(event: APIGatewayProxyEventV2): void {
  const env = getEnv();
  const expected = env.ADMIN_KEY;
  if (!expected) {
    throw new ForbiddenError('Admin access is not configured');
  }

  const providedEntry = Object.entries(event.headers).find(
    ([key]) => key.toLowerCase() === 'x-admin-key',
  );
  const provided = providedEntry?.[1];
  if (!provided) {
    throw new UnauthorizedError('Missing x-admin-key header');
  }

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
    throw new UnauthorizedError('Invalid admin key');
  }
}
