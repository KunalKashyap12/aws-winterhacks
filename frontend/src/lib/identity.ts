import { z } from 'zod';
import { CallsignSchema, UuidSchema } from '@blanket-run/shared';

const VOLUNTEER_STORAGE_KEY = 'blanket_run_volunteer';
const ADMIN_SESSION_KEY = 'blanket_run_admin_key';

const VolunteerIdentitySchema = z.object({
  volunteerId: UuidSchema,
  callsign: CallsignSchema,
});

export type VolunteerIdentity = z.infer<typeof VolunteerIdentitySchema>;

export function getVolunteerIdentity(): VolunteerIdentity | null {
  try {
    const raw = window.localStorage.getItem(VOLUNTEER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = VolunteerIdentitySchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveVolunteerCallsign(callsign: string): VolunteerIdentity {
  const validCallsign = CallsignSchema.parse(callsign);
  const existing = getVolunteerIdentity();
  const identity: VolunteerIdentity = {
    volunteerId: existing?.volunteerId ?? crypto.randomUUID(),
    callsign: validCallsign,
  };
  window.localStorage.setItem(VOLUNTEER_STORAGE_KEY, JSON.stringify(identity));
  return identity;
}

export function getSessionAdminKey(): string {
  try {
    return window.sessionStorage.getItem(ADMIN_SESSION_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveSessionAdminKey(key: string): void {
  try {
    if (key) {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, key);
    } else {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
}
