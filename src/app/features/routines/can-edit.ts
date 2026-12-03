import type { AuthService } from '../../core/services/auth.service';
import type { Routine } from '../../models/routine.model';

/** Same rule as the API: admins edit any routine, members the customized ones they created. */
export function canEditRoutine(r: Routine | null, auth: AuthService): boolean {
  if (!r) return false;
  return auth.isAdmin() || (r.type === 'customized' && r.ownerId !== null && r.ownerId === auth.me()?.id);
}
