import type { ActivityEvent } from '@blanket-run/shared';
import { queryLatestEvents } from './repositories.js';

export async function getEventsFeed(limit: number): Promise<ActivityEvent[]> {
  return queryLatestEvents(limit);
}
