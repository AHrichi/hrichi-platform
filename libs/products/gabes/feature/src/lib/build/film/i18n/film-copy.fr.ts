import type { FilmCopy } from './film-copy.en';

export const FILM_FR: FilmCopy = {
  back: 'Soirées cinéma',
  loading: 'Chargement…',
  notFound: 'Cette soirée n’existe plus.',
  failed: 'Le film n’a pas pu être lu. Réessayez.',
  offline: 'Pas de connexion : cette page en a besoin.',
  ready: 'Prêt pour la soirée',
  left: 'Avant la soirée',
  steps: {
    licence: 'Licence de projection',
    'on-site': 'Sur le site',
    poster: 'Affiche',
    story: 'Histoire',
  },
  done: 'fait',
  night: 'Le film et son heure',
  nightHint: 'Son nom, son heure, le nombre de personnes et la licence.',
  places: (count) => `${count} places`,
  licence: 'licence enregistrée',
  noLicence: 'pas encore de licence',
  site: 'Ce que voient les visiteurs',
  complete: 'Sur le site, avec son affiche et son histoire.',
  missing: (what) => `Il manque : ${what}.`,
  bookings: 'Qui a réservé',
  noBookings: 'Personne n’a encore réservé.',
  booked: (taken, all) => `${taken} places réservées sur ${all}`,
  tickets: 'Billets',
  ticketsHint:
    'Le billet de chaque visiteur, et ceux à imprimer, chaise par chaise.',
  saved: 'Enregistré.',
};
