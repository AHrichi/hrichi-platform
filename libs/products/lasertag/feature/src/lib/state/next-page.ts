/**
 * Where to go once someone has a badge: back to the page that asked for one,
 * or to the badge. Only the team's pages and the events count, so a made-up
 * link can't send anyone elsewhere.
 */
const ASKS_FOR_A_BADGE = /^\/(staff(\/[a-z-]+)*|events(\/[0-9a-f-]{36})?)$/;

export function nextPage(wanted: string | null): string {
  return wanted && ASKS_FOR_A_BADGE.test(wanted) ? wanted : '/badge';
}
