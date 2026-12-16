// What a push notification says, in the phone's language. Short, and
// never personal: no name, no description, no injury detail. The app
// shows the rest to those allowed to see it.

export type Lang = 'ar' | 'fr' | 'en';

export interface Queued {
  readonly kind: 'check-failed' | 'incident-filed' | 'inspections-due';
  readonly data: Record<string, unknown>;
}

export interface Message {
  readonly title: string;
  readonly body: string;
  /** Where a tap takes you in the app. */
  readonly url: string;
}

const CHECK_KIND: Record<Lang, Record<string, string>> = {
  en: {
    opening: 'the opening check',
    'during-day': 'a check during the day',
    closing: 'the closing check',
  },
  fr: {
    opening: 'le contrôle d’ouverture',
    'during-day': 'un contrôle en journée',
    closing: 'le contrôle de fermeture',
  },
  ar: {
    opening: 'فحص الافتتاح',
    'during-day': 'فحص أثناء اليوم',
    closing: 'فحص الإغلاق',
  },
};

const INCIDENT_KIND: Record<Lang, Record<string, string>> = {
  en: {
    injury: 'Injury',
    'near-miss': 'Near miss',
    equipment: 'Equipment fault',
    other: 'Incident',
  },
  fr: {
    injury: 'Blessure',
    'near-miss': 'Presque-accident',
    equipment: 'Panne de matériel',
    other: 'Incident',
  },
  ar: {
    injury: 'إصابة',
    'near-miss': 'حادث وشيك',
    equipment: 'عطل في المعدّات',
    other: 'حادث',
  },
};

const n = (v: unknown) => (typeof v === 'number' && v >= 0 ? v : 0);
const s = (v: unknown) => (typeof v === 'string' ? v : '');

/** The words for one notification, `activity` already in `lang`. */
export function messageFor(
  q: Queued,
  lang: Lang,
  activity: string | null,
): Message {
  const where =
    activity ?? { en: 'the park', fr: 'le parc', ar: 'المنتزه' }[lang];
  switch (q.kind) {
    case 'check-failed': {
      const check =
        CHECK_KIND[lang][s(q.data['checkKind'])] ??
        CHECK_KIND[lang]['during-day'];
      return {
        en: {
          title: `${where} is closed`,
          body: `It failed ${check}. It stays closed until someone allowed clears it.`,
          url: '/',
        },
        fr: {
          title: `Fermeture : ${where}`,
          body: `Échec à ${check}. Fermé jusqu’à ce qu’une personne habilitée lève l’arrêt.`,
          url: '/',
        },
        ar: {
          title: `إغلاق: ${where}`,
          body: `لم ينجح في ${check}. يبقى مغلقًا حتى يرفع الإيقاف شخص مخوّل.`,
          url: '/',
        },
      }[lang];
    }
    case 'incident-filed': {
      const kind =
        INCIDENT_KIND[lang][s(q.data['incidentKind'])] ??
        INCIDENT_KIND[lang]['other'];
      return {
        en: {
          title: `New report: ${kind}`,
          body: `At ${where}. Open the app to read it.`,
          url: '/incidents',
        },
        fr: {
          title: `Nouveau rapport : ${kind}`,
          body: `À ${where}. Ouvrez l’app pour le lire.`,
          url: '/incidents',
        },
        ar: {
          title: `بلاغ جديد: ${kind}`,
          body: `في ${where}. افتح التطبيق لقراءته.`,
          url: '/incidents',
        },
      }[lang];
    }
    case 'inspections-due': {
      const overdue = n(q.data['overdue']);
      const soon = n(q.data['soon']);
      return {
        en: {
          title: 'Inspections to plan',
          body: `${overdue} overdue or never done, ${soon} due within 7 days.`,
          url: '/inspections',
        },
        fr: {
          title: 'Inspections à prévoir',
          body: `${overdue} en retard ou jamais faites, ${soon} dues sous 7 jours.`,
          url: '/inspections',
        },
        ar: {
          title: 'فحوص دورية للتخطيط',
          body: `${overdue} متأخرة أو لم تُجرَ، ${soon} مستحقة خلال 7 أيام.`,
          url: '/inspections',
        },
      }[lang];
    }
  }
}
