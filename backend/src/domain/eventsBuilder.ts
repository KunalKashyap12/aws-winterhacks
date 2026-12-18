import { randomUUID } from 'node:crypto';
import {
  EVENTS_FEED_PK,
  EVENTS_TTL_DAYS,
  type ActivityEvent,
  type EventType,
} from '@blanket-run/shared';

export function buildActivityEventItem(
  type: EventType,
  actorName: string,
  payload: Record<string, unknown>,
  now: string,
): ActivityEvent {
  const epochSeconds = Math.floor(Date.parse(now) / 1000);
  return {
    pk: EVENTS_FEED_PK,
    sk: `${now}#${randomUUID()}`,
    type,
    actorName,
    payload,
    createdAt: now,
    expiresAt: epochSeconds + EVENTS_TTL_DAYS * 86400,
  };
}
