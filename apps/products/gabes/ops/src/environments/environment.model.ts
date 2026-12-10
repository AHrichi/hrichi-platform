import type {
  GabesFocus,
  GabesSupabaseConfig,
} from '@ah/products/gabes/feature';

/** What a build of the team app talks to. Builds swap `environment.ts`. */
export interface OpsEnvironment {
  /** Null: the demo park, no server and no sign-in. */
  supabase: GabesSupabaseConfig | null;
  /** `build` while the courses are being built: the owner sees only `/build`. */
  focus: GabesFocus;
}
