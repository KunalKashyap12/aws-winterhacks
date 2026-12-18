import { z } from 'zod';
import { CallsignSchema, UuidSchema } from '@blanket-run/shared';

const VOLUNTEER_STORAGE_KEY = 'blanket_run_volunteer';
const ROLE_STORAGE_KEY = 'blanket_run_role';
const ADMIN_SESSION_KEY = 'blanket_run_admin_key';

export type UserRole = 'volunteer' | 'admin';

export function getUserRole(): UserRole {
  try {
    const raw = window.localStorage.getItem(ROLE_STORAGE_KEY);
    return raw === 'admin' ? 'admin' : 'volunteer';
  } catch {
    return 'volunteer';
  }
}

export function saveUserRole(role: UserRole): void {
  try {
    window.localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    // ignore storage errors
  }
}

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

export interface FixedVolunteer {
  volunteerId: string;
  callsign: string;
}

export const FIXED_VOLUNTEERS: readonly FixedVolunteer[] = [
  { volunteerId: '11111111-1111-4111-8111-111111111101', callsign: 'Aarav' },
  { volunteerId: '11111111-1111-4111-8111-111111111102', callsign: 'Kabir' },
  { volunteerId: '11111111-1111-4111-8111-111111111103', callsign: 'Kunal' },
  { volunteerId: '11111111-1111-4111-8111-111111111104', callsign: 'Meera' },
  { volunteerId: '11111111-1111-4111-8111-111111111105', callsign: 'Rohan' },
];

export function selectFixedVolunteer(volunteer: FixedVolunteer): VolunteerIdentity {
  const identity: VolunteerIdentity = {
    volunteerId: volunteer.volunteerId,
    callsign: volunteer.callsign,
  };
  window.localStorage.setItem(VOLUNTEER_STORAGE_KEY, JSON.stringify(identity));
  return identity;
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
