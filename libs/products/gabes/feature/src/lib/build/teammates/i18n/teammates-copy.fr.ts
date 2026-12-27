import type { TeammatesCopy } from './teammates-copy.en';

export const TEAMMATES_FR: TeammatesCopy = {
  title: 'Collègues',
  you: 'vous',
  loading: 'Recherche de l’équipe…',
  offline: 'Pas de connexion. L’équipe revient avec le réseau.',
  failed: 'Impossible de lire l’équipe. Réessayez dans un instant.',
  again: 'Réessayer',

  share: {
    title: 'Votre position',
    off: 'Vous ne la partagez pas.',
    on: (time) => `Partagée jusqu’à ${time}.`,
    waiting: 'Partagée ; en attente du GPS.',
    elsewhere: (time) =>
      `Partagée jusqu’à ${time} depuis votre autre appareil. Vous pouvez l’arrêter d’ici aussi.`,
    howLong: 'Pendant combien de temps',
    hours: { 1: '1 heure', 4: '4 heures', 8: '8 heures' },
    start: 'Partager ma position',
    starting: 'Localisation…',
    stop: 'Arrêter le partage',
    seenBy: (names) => `Visible par ${names}`,
    seenByNobody: 'Personne d’autre n’a encore le droit de la voir.',
    rules: 'Comment ça marche',
    rulesList: [
      'C’est vous qui l’activez. Le partage s’arrête tout seul à la fin.',
      'Le téléphone donne sa position tant que l’app est ouverte à l’écran. Verrouillé ou dans une autre app, l’équipe voit votre dernière position et son âge.',
      'Seule la dernière position est gardée, jamais votre trajet. Elle est effacée quand vous arrêtez.',
    ],
    problems: {
      denied:
        'La position est bloquée pour cette app. Autorisez-la dans les réglages du téléphone, puis réessayez.',
      unavailable:
        'Le téléphone ne se localise pas. Activez la position, sortez à l’air libre et réessayez.',
      unsupported: 'Cet appareil ne peut pas donner sa position.',
      offline: 'Pas de connexion. Réessayez avec du réseau.',
      failed: 'Ça n’a pas marché. Réessayez dans un instant.',
      'stop-later':
        'Ce téléphone a arrêté. Votre dernière position s’effacera dès qu’il y aura du réseau.',
    },
  },

  map: {
    label: 'Carte de l’équipe',
    zoomIn: 'Zoomer',
    zoomOut: 'Dézoomer',
    everyone: 'Tous',
    park: 'Parc',
    me: 'Moi',
    nobody: 'Personne ne partage sa position en ce moment.',
    away: (count) => `${count} hors du parc`,
    credit: 'Carte',
  },

  list: {
    title: 'L’équipe',
    now: 'Maintenant',
    minutes: (n) => `il y a ${n} min`,
    hours: (n) => `il y a ${n} h`,
    near: (what) => `près de ${what}`,
    fromYou: (metres) => `à ${metres} m de vous`,
    farFromYou: (km) => `à ${km} km de vous`,
    sure: (metres) => `à ${metres} m près`,
    noPlaceYet: 'Partage sa position ; pas encore localisé',
    notSharing: 'Ne partage pas sa position',
    onNow: 'Dans l’app maintenant',
    seen: (when) => `Dans l’app ${when}`,
    closed: 'Pas d’accès à l’app : son rôle n’y a pas encore de pages',
    show: 'Voir sur la carte',
    showNamed: (name) => `Voir ${name} sur la carte`,
    nudge: 'Faire signe',
    nudgeNamed: (name) => `Faire signe à ${name}`,
    noRight:
      'Vous voyez l’équipe, mais pas où elle est. Le propriétaire peut en donner le droit à votre rôle.',
  },

  nudge: {
    title: (name) => `Faire signe à ${name}`,
    all: 'Faire signe à toute l’équipe',
    close: 'Fermer',
    lead: 'Touchez ce que vous voulez dire : ça part aussitôt.',
    leadAll:
      'Touchez ce que vous voulez dire : ça part aussitôt à tout le monde.',
    toAll: (names) => `À ${names}`,
    quietAll: (names) =>
      `Seulement dans l’app, notifications coupées : ${names}`,
    quiet:
      'Ses notifications sont coupées : le message sera visible dans l’app.',
    kinds: {
      hello: 'Coucou !',
      call: 'Appelez-moi',
      come: 'Venez me voir',
      where: 'Où êtes-vous ?',
      ok: 'Tout va bien ?',
    },
    answers: {
      ok: 'D’accord',
      coming: 'J’arrive',
      later: 'Pas maintenant',
    },
    sent: (name) => `Envoyé à ${name}`,
    sentQuiet: (name) =>
      `Envoyé à ${name}, à lire dans l’app : ses notifications sont coupées.`,
    sentAll:
      'Envoyé à toute l’équipe. Les réponses s’affichent dans « Les signes du jour ».',
    answered: 'Réponse envoyée.',
    tooSoonAll:
      'Vous venez de faire signe à toute l’équipe. Attendez une minute.',
    problems: {
      'too-soon': 'Vous venez de lui faire signe. Laissez-lui une demi-minute.',
      'too-many': 'Ça fait beaucoup. Attendez un peu.',
      offline: 'Pas de connexion : rien n’est parti. Réessayez avec du réseau.',
      failed: 'Rien n’est parti. Réessayez dans un instant.',
    },
  },

  words: {
    title: 'Vos propres messages',
    lead: 'Écrivez ce que vous dites souvent. C’est proposé sous les cinq autres quand vous faites signe à quelqu’un, et ça arrive tel que vous l’avez écrit.',
    write: 'Écrire le vôtre',
    label: 'Le message',
    hint: 'Commencez par un emoji pour lui donner une image.',
    ideasLabel: 'Des idées',
    ideas: ['🌴 Venez au parc', '🚨 Réunion d’urgence', '☕ C’est la pause'],
    everyone: 'Pour toute l’équipe',
    everyoneHint: 'Tout le monde peut l’envoyer.',
    save: 'Ajouter à la liste',
    added: 'Ajouté à la liste.',
    team: 'Toute l’équipe',
    remove: 'Supprimer',
    removeNamed: (words) => `Supprimer ${words}`,
    removed: 'Supprimé.',
    problems: {
      empty: 'Écrivez d’abord le message.',
      'too-many': 'Vous en avez déjà vingt. Supprimez-en un d’abord.',
      offline:
        'Pas de connexion : rien n’a été gardé. Réessayez avec du réseau.',
      failed: 'Ça n’a pas marché. Réessayez dans un instant.',
    },
  },

  history: {
    title: 'Les signes du jour',
    toYou: (name) => `${name} à vous`,
    fromYou: (name) => `Vous à ${name}`,
    toAll: (name) => `${name} à toute l’équipe`,
    youToAll: 'Vous à toute l’équipe',
    answered: (n, of) => `Réponses : ${n} sur ${of}`,
    who: (answer, names) => `${answer} : ${names}`,
    noAnswer: 'Pas encore de réponse',
  },

  bar: {
    label: 'De vos collègues',
    says: (name) => `${name} :`,
    saysAll: (name) => `${name} à toute l’équipe :`,
    more: (n) => `${n} de plus`,
    shareToo: 'Partager ma position 1 heure',
    sharing: (time) => `Vous partagez votre position jusqu’à ${time}`,
    sharingPaused: 'Vous partagez votre position',
    stop: 'Arrêter',
  },
};
