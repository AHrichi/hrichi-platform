import type { OpsEnvironment } from './environment.model';

/**
 * The venue's hosted Supabase project. Null until the owner creates it;
 * then its URL and publishable key go here (both public by design: RLS
 * decides what each person may do). Never put the secret key here.
 */
export const environment: OpsEnvironment = {
  supabase: null,
};
