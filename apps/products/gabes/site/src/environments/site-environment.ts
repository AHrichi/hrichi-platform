/**
 * The public site's server (ADR-0041): the venue's Supabase project and its
 * publishable key, public by design. Visitors reach only the functions
 * `public_site`, `taken_seats`, `book_seats`, `request_reservation` and
 * `get_ticket`; row-level security keeps every table closed to them.
 * `null` runs the site on its built-in content, booking off.
 */
export interface SiteEnvironment {
  readonly supabase: { readonly url: string; readonly anonKey: string } | null;
}
