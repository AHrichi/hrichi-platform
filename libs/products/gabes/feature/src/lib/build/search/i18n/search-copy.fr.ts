import type { SearchCopy } from './search-copy.en';

export const SEARCH_FR: SearchCopy = {
  title: 'Rechercher',
  close: 'Fermer la recherche',
  label: 'Que cherchez-vous ?',
  hint: 'Un nom, un code de réservation, un téléphone ou une page.',
  start: 'Souvent ouvertes',
  groups: {
    people: 'Personnes et réservations',
    planned: 'Films, camps, formations et événements',
    pages: 'Pages',
    guides: 'Guides et matériel',
    site: 'Sur le chantier',
  },
  found: (count) => (count === '1' ? '1 résultat' : `${count} résultats`),
  none: (typed) => `Rien pour « ${typed} ».`,
  noneHint:
    'Essayez un seul mot, le début du code ou les quatre derniers chiffres.',
  reading: 'Recherche dans les réservations…',
  offline: 'Pas de connexion : les réservations ne sont pas cherchées.',
  failed: 'Réservations illisibles : elles ne sont pas cherchées.',
};
