import type { AppPermission } from './access';

/**
 * What a phone of the team can be told about (feature 17, ADR-0049), and
 * the right that opens the page behind it: the database only tells people
 * who hold it. A nudge from a teammate (ADR-0066) needs none.
 */
export const NOTICE_TOPICS = [
  'requests',
  'cinema',
  'open-day',
  'camps',
  'courses',
  'nudges',
] as const;

export type NoticeTopic = (typeof NOTICE_TOPICS)[number];

export const TOPIC_RIGHT: Readonly<Record<NoticeTopic, AppPermission | null>> =
  {
    requests: 'bookings.manage',
    cinema: 'bookings.manage',
    'open-day': 'bookings.manage',
    camps: 'camps.manage',
    courses: 'courses.manage',
    nudges: null,
  };

/** The topics someone with these rights can hear about. */
export function topicsFor(
  can: (permission: AppPermission) => boolean,
): readonly NoticeTopic[] {
  return NOTICE_TOPICS.filter((t) => {
    const right = TOPIC_RIGHT[t];
    return right === null || can(right);
  });
}

/** A phone, tablet or computer that gets notifications. */
export interface NoticeDevice {
  readonly id: string;
  /** Its browser's push address: how the app knows which one it is on. */
  readonly endpoint: string;
  readonly topics: readonly NoticeTopic[];
  /** "Chrome 131, Android": so people recognise their own. */
  readonly label: string;
  readonly createdAt: string;
  /** The last notification its push service took. */
  readonly sentAt: string | null;
}
