import { z } from 'zod';
import {
  BUNDLE_STATUSES,
  CALLSIGN_MAX_LENGTH,
  CALLSIGN_MIN_LENGTH,
  DEFAULT_EVENTS_LIMIT,
  EVENT_TYPES,
  ITEM_TYPES,
  MAX_EVENTS_LIMIT,
} from './constants.js';
import { ErrorCodeSchema } from './errors.js';

export const ItemTypeSchema = z.enum(ITEM_TYPES);
export const BundleStatusSchema = z.enum(BUNDLE_STATUSES);
export const EventTypeSchema = z.enum(EVENT_TYPES);

export const CallsignSchema = z
  .string()
  .trim()
  .min(CALLSIGN_MIN_LENGTH, `Callsign must be at least ${String(CALLSIGN_MIN_LENGTH)} characters`)
  .max(CALLSIGN_MAX_LENGTH, `Callsign must be at most ${String(CALLSIGN_MAX_LENGTH)} characters`);

export const UuidSchema = z.uuid();
export const RequestIdSchema = z.string().min(8).max(64);

export const ItemCountsSchema = z.object({
  blanket: z.number().int(),
  jacket: z.number().int(),
});
export type ItemCounts = z.infer<typeof ItemCountsSchema>;

export const NonNegativeItemCountsSchema = z.object({
  blanket: z.number().int().nonnegative(),
  jacket: z.number().int().nonnegative(),
});
export type NonNegativeItemCounts = z.infer<typeof NonNegativeItemCountsSchema>;

export const PointSchema = z.object({
  pointId: z.string().min(1),
  name: z.string().min(1),
  area: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
});
export type Point = z.infer<typeof PointSchema>;

export const ShelterSchema = z.object({
  shelterId: z.string().min(1),
  name: z.string().min(1),
  area: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
  needs: NonNegativeItemCountsSchema,
  reserved: NonNegativeItemCountsSchema,
  remaining: ItemCountsSchema,
  delivered: NonNegativeItemCountsSchema,
  updatedAt: z.string(),
});
export type Shelter = z.infer<typeof ShelterSchema>;

export const BundleSchema = z.object({
  bundleId: z.string().min(1),
  pointId: z.string().min(1),
  itemType: ItemTypeSchema,
  qty: z.number().int().positive(),
  status: BundleStatusSchema,
  claimedBy: z.string().optional(),
  claimedByName: z.string().optional(),
  shelterId: z.string().optional(),
  claimedAt: z.string().optional(),
  flaggedAt: z.string().optional(),
  deliveredAt: z.string().optional(),
  lastRequestId: z.string().optional(),
  lastShelterId: z.string().optional(),
  lastOldShelterId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Bundle = z.infer<typeof BundleSchema>;

export const AlternativeShelterSchema = z.object({
  shelterId: z.string(),
  name: z.string(),
  area: z.string(),
  distanceKm: z.number(),
  remaining: NonNegativeItemCountsSchema,
});
export type AlternativeShelter = z.infer<typeof AlternativeShelterSchema>;

export const EventPayloadSchema = z.record(z.string(), z.unknown());
export type EventPayload = z.infer<typeof EventPayloadSchema>;

export const ActivityEventSchema = z.object({
  pk: z.string(),
  sk: z.string(),
  type: EventTypeSchema,
  actorName: z.string(),
  payload: EventPayloadSchema,
  createdAt: z.string(),
  expiresAt: z.number().int(),
});
export type ActivityEvent = z.infer<typeof ActivityEventSchema>;

export const DashboardStatsSchema = z.object({
  inStock: NonNegativeItemCountsSchema,
  claimed: NonNegativeItemCountsSchema,
  delivered: NonNegativeItemCountsSchema,
  openNeed: NonNegativeItemCountsSchema,
});
export type DashboardStats = z.infer<typeof DashboardStatsSchema>;

// --- Request Schemas ---

export const ClaimRequestSchema = z.object({
  bundleId: z.string().min(1),
  shelterId: z.string().min(1),
  volunteerId: UuidSchema,
  volunteerName: CallsignSchema,
  requestId: RequestIdSchema,
});
export type ClaimRequest = z.infer<typeof ClaimRequestSchema>;

export const ReleaseRequestSchema = z.object({
  volunteerId: UuidSchema,
  requestId: RequestIdSchema,
});
export type ReleaseRequest = z.infer<typeof ReleaseRequestSchema>;

export const DeliverRequestSchema = z.object({
  volunteerId: UuidSchema,
  requestId: RequestIdSchema,
});
export type DeliverRequest = z.infer<typeof DeliverRequestSchema>;

export const ReassignRequestSchema = z.object({
  volunteerId: UuidSchema,
  newShelterId: z.string().min(1),
  requestId: RequestIdSchema,
});
export type ReassignRequest = z.infer<typeof ReassignRequestSchema>;

export const UpdateNeedsRequestSchema = z.object({
  needs: NonNegativeItemCountsSchema,
});
export type UpdateNeedsRequest = z.infer<typeof UpdateNeedsRequestSchema>;

export const AddBundleRequestSchema = z.object({
  itemType: ItemTypeSchema,
  qty: z.number().int().positive().max(500),
});
export type AddBundleRequest = z.infer<typeof AddBundleRequestSchema>;

export const EventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_EVENTS_LIMIT).default(DEFAULT_EVENTS_LIMIT),
});

// --- Response Schemas ---

export const DashboardResponseSchema = z.object({
  points: z.array(PointSchema),
  shelters: z.array(ShelterSchema),
  bundles: z.array(BundleSchema),
  stats: DashboardStatsSchema,
  serverTime: z.string(),
  requestId: z.string(),
});
export type DashboardResponse = z.infer<typeof DashboardResponseSchema>;

export const EventsResponseSchema = z.object({
  events: z.array(ActivityEventSchema),
  requestId: z.string(),
});
export type EventsResponse = z.infer<typeof EventsResponseSchema>;

export const ClaimSuccessResponseSchema = z.object({
  bundle: BundleSchema,
  shelter: ShelterSchema,
  requestId: z.string(),
});
export type ClaimSuccessResponse = z.infer<typeof ClaimSuccessResponseSchema>;

export const ClaimConflictResponseSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string(),
  alternatives: z.array(AlternativeShelterSchema),
  requestId: z.string(),
});
export type ClaimConflictResponse = z.infer<typeof ClaimConflictResponseSchema>;

export const ReleaseResponseSchema = z.object({
  bundle: BundleSchema,
  shelter: ShelterSchema,
  requestId: z.string(),
});
export type ReleaseResponse = z.infer<typeof ReleaseResponseSchema>;

export const DeliverResponseSchema = z.object({
  bundle: BundleSchema,
  shelter: ShelterSchema,
  requestId: z.string(),
});
export type DeliverResponse = z.infer<typeof DeliverResponseSchema>;

export const ReassignResponseSchema = z.object({
  bundle: BundleSchema,
  oldShelter: ShelterSchema,
  newShelter: ShelterSchema,
  requestId: z.string(),
});
export type ReassignResponse = z.infer<typeof ReassignResponseSchema>;

export const AlternativesResponseSchema = z.object({
  bundleId: z.string(),
  alternatives: z.array(AlternativeShelterSchema),
  requestId: z.string(),
});
export type AlternativesResponse = z.infer<typeof AlternativesResponseSchema>;

export const UpdateNeedsResponseSchema = z.object({
  shelter: ShelterSchema,
  requestId: z.string(),
});
export type UpdateNeedsResponse = z.infer<typeof UpdateNeedsResponseSchema>;

export const AddBundleResponseSchema = z.object({
  bundle: BundleSchema,
  requestId: z.string(),
});
export type AddBundleResponse = z.infer<typeof AddBundleResponseSchema>;

export const ResetDemoResponseSchema = z.object({
  reset: z.literal(true),
  pointsCount: z.number().int(),
  sheltersCount: z.number().int(),
  bundlesCount: z.number().int(),
  requestId: z.string(),
});
export type ResetDemoResponse = z.infer<typeof ResetDemoResponseSchema>;
