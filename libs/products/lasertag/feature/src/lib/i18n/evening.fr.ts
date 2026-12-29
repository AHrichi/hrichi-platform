import type { EveningCopy } from './evening-words';

export const EVENING_FR: EveningCopy = {
  title: 'Événements',
  all: 'Tous les événements',
  none: 'Aucune soirée prévue pour l’instant. La prochaine s’affichera ici.',
  past: 'Événements passés',
  gone: 'Cet événement n’est plus ici.',
  on: 'En ce moment',
  over: 'C’est terminé. Merci à tous ceux qui sont venus.',
  results: 'Voir les résultats',
  map: 'Voir sur la carte',
  free: 'Gratuit',
  coming: 'Vous venez',
  keeps:
    'Une place vous est gardée. Si vos plans changent, dites-le ici : quelqu’un d’autre pourra la prendre.',
  full: 'Toutes les places sont prises. Dès que quelqu’un se désiste, une place s’ouvre ici.',
  needsBadge:
    'Pour garder une place, il faut un badge. C’est gratuit et cela prend une minute.',
  share: 'Envoyer à vos amis',
  copied: 'Copié : collez-le où vous voulez.',
  copyFailed: 'Copiez ce lien à la main :',
  cup: 'Le tournoi',
  cupLive: 'Les scores se mettent à jour tout seuls pendant les parties.',
  retry: 'Réessayer',
  follow: {
    title: 'Soyez au courant des prochaines soirées',
    text: 'Quand une soirée est annoncée, la nouvelle arrive dans vos messages, ici. Rien d’autre, et vous arrêtez quand vous voulez.',
    on: 'Me prévenir des prochains événements',
    following:
      'Vous suivez les événements : les nouvelles arrivent dans vos messages.',
    off: 'Ne plus suivre',
    visitor:
      'Créez votre badge, et BARQ pourra vous dire quand a lieu la prochaine.',
    minor:
      'BARQ n’écrit qu’aux adultes. Un parent peut suivre les événements depuis son téléphone et vous prévenir.',
  },
  phone: {
    ask: 'Ce téléphone doit-il aussi vous prévenir quand l’application est fermée ? Il vous demandera l’autorisation, puis quelques secondes suffisent.',
    turnOn: 'Oui, sur ce téléphone',
    asking: 'Un instant…',
    on: 'Ce téléphone vous prévient quand une soirée est annoncée.',
    turnOff: 'Plus sur ce téléphone',
    blocked:
      'Les notifications de BARQ sont coupées dans les réglages de ce téléphone. Autorisez-les, puis revenez ici.',
    'install-first':
      'Un iPhone ne prévient que les applications de l’écran d’accueil. Touchez Partager, puis « Sur l’écran d’accueil », ouvrez BARQ depuis là et revenez à cette page.',
    unsupported:
      'On ne peut pas activer les notifications ici. Les nouvelles arrivent quand même dans vos messages.',
    demo: 'Dans la démo, aucun téléphone ne sonne. Dans la vraie application, c’est ici que votre téléphone vous demande.',
    failed: 'Cela n’a pas marché. Vérifiez votre connexion et réessayez.',
  },
  install: {
    title: 'Mettez BARQ sur votre téléphone',
    text: 'Elle s’ouvre comme toute autre application, et votre badge marche sans connexion.',
    button: 'L’ajouter',
    iphone:
      'Touchez Partager en bas de l’écran, puis « Sur l’écran d’accueil ».',
    later: 'Pas maintenant',
  },
  soon: {
    title: 'Pas encore ouvert',
    text: 'BARQ s’ouvre étape par étape, pour que chacun apprenne d’abord le jeu. Chaque partie jouée compte déjà : attendre ne vous fait rien perdre.',
    events: 'Voir les événements',
  },
  themes: {
    circus: 'Cirque',
    neon: 'Néon',
    space: 'Espace',
    jungle: 'Jungle',
  },
  kinds: {
    demo: 'Soirée découverte',
    open: 'Soirée ouverte',
    tournament: 'Tournoi',
  },
  tournament: {
    table: 'Le classement',
    group: (letter: string) => `Groupe ${letter}`,
    stages: {
      league: 'Championnat',
      group: 'Groupe',
      last16: 'Huitième de finale',
      quarter: 'Quart de finale',
      semi: 'Demi-finale',
      third: 'Troisième place',
      final: 'Finale',
    },
    columns: {
      place: 'Place',
      team: 'Équipe',
      played: ['J', 'Joués'],
      won: ['G', 'Gagnés'],
      drawn: ['N', 'Nuls'],
      lost: ['P', 'Perdus'],
      difference: ['+/−', 'Différence'],
      points: ['Pts', 'Points'],
    },
    games: 'Les parties',
    next: 'À suivre',
    versus: 'contre',
    winnerOf: (game: string) => `Gagnant de la partie ${game}`,
    loserOf: (game: string) => `Perdant de la partie ${game}`,
    firstOf: (group: string) => `Premier du groupe ${group}`,
    secondOf: (group: string) => `Deuxième du groupe ${group}`,
    champion: (team: string) => `${team} remporte le tournoi`,
  },
};
