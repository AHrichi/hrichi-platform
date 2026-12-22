import type { Lang } from '@ah/products/gabes/domain';
import { NOTIFICATIONS_AR } from './i18n/notifications-copy.ar';
import {
  type NotificationsCopy,
  NOTIFICATIONS_EN,
} from './i18n/notifications-copy.en';
import { NOTIFICATIONS_FR } from './i18n/notifications-copy.fr';

export const NOTIFICATIONS_COPY: Readonly<Record<Lang, NotificationsCopy>> = {
  en: NOTIFICATIONS_EN,
  fr: NOTIFICATIONS_FR,
  ar: NOTIFICATIONS_AR,
};
