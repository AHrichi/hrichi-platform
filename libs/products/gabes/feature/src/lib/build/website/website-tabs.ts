export type WebsiteTab =
  | 'guide'
  | 'theme'
  | 'layout'
  | 'texts'
  | 'activities'
  | 'offers'
  | 'events'
  | 'faq'
  | 'contact'
  | 'cinema'
  | 'tickets';

export const WEBSITE_TABS: readonly WebsiteTab[] = [
  'theme',
  'layout',
  'texts',
  'activities',
  'offers',
  'events',
  'faq',
  'contact',
  'cinema',
  'tickets',
  'guide',
];

export type TabGroup = 'look' | 'words' | 'cinema' | 'practical';

/**
 * The page's parts, by what someone wants to change (ADR-0052): eleven tabs
 * in a row showed three on a phone.
 */
export const TAB_GROUPS: readonly {
  readonly id: TabGroup;
  readonly tabs: readonly [WebsiteTab, ...WebsiteTab[]];
}[] = [
  { id: 'look', tabs: ['theme', 'layout'] },
  { id: 'words', tabs: ['texts', 'activities', 'offers', 'events', 'faq'] },
  { id: 'cinema', tabs: ['cinema', 'tickets'] },
  { id: 'practical', tabs: ['contact', 'guide'] },
];
