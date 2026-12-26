import type { AppVideosCopy } from './app-videos-copy.en';

export const APP_VIDEOS_COPY_FR: AppVideosCopy = {
  tabs: { app: 'L’appli et le site', build: 'Le chantier' },
  back: 'Toutes les vidéos',
  play: 'Lire',
  size: (mb) => `${mb} Mo`,
  language: 'Langue de la vidéo',
  captionsOnly: 'Pas encore de voix ici : lisez les mots à l’écran.',
  loading: 'La vidéo arrive',
  cancel: 'Annuler',
  offline:
    'Pas de réseau : la vidéo a besoin d’internet. Vous pouvez la lire plus bas.',
  failed: 'La vidéo n’est pas arrivée. Réessayez, ou lisez-la plus bas.',
  retry: 'Réessayer',
  words: 'Le texte de la vidéo',
  previous: 'Vidéo précédente',
  next: 'Vidéo suivante',
  notFound: 'Cette vidéo n’existe pas.',
};
