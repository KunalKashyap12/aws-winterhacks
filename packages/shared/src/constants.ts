export const ITEM_TYPES = ['blanket', 'jacket'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const BUNDLE_STATUSES = ['AVAILABLE', 'CLAIMED', 'AT_RISK', 'DELIVERED'] as const;
export type BundleStatus = (typeof BUNDLE_STATUSES)[number];

export const EVENT_TYPES = [
  'BUNDLE_ADDED',
  'BUNDLE_CLAIMED',
  'CLAIM_RELEASED',
  'CLAIM_REASSIGNED',
  'BUNDLE_DELIVERED',
  'SHELTER_NEEDS_UPDATED',
  'CLAIM_FLAGGED_AT_RISK',
  'CLAIM_UNFLAGGED',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENTS_FEED_PK = 'FEED';
export const EVENTS_TTL_DAYS = 7;

export const CALLSIGN_MIN_LENGTH = 2;
export const CALLSIGN_MAX_LENGTH = 24;

export const DEFAULT_EVENTS_LIMIT = 30;
export const MAX_EVENTS_LIMIT = 100;
export const ALTERNATIVES_LIMIT = 3;
