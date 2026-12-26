import type { NotificationsCopy } from './notifications-copy.en';

export const NOTIFICATIONS_FR: NotificationsCopy = {
  title: 'Notifications',
  lead: 'Votre téléphone vous prévient dès que quelqu’un réserve sur le site ou qu’un collègue vous fait signe, même quand l’app est fermée.',
  thisDevice: 'Cet appareil',
  states: {
    checking: 'Vérification…',
    on: 'Activées sur cet appareil',
    off: 'Désactivées sur cet appareil',
    stopped: 'Arrêtées : réactivez-les',
    blocked: 'Bloquées dans les réglages',
    installFirst: 'Ajoutez d’abord l’app à l’écran d’accueil',
    noWorker: 'Il faut l’app installée',
    unsupported: 'Ce navigateur ne peut pas afficher de notifications',
    demo: 'La démo n’en envoie pas',
  },
  turnOn: 'Activer les notifications',
  turningOn: 'Activation…',
  turnOff: 'Désactiver',
  test: 'Envoyer un essai',
  testSent: 'Essai envoyé : il devrait s’afficher dans quelques secondes.',
  turnedOn: 'C’est fait. Envoyez un essai pour en voir une.',
  turnedOff: 'Les notifications sont désactivées sur cet appareil.',
  saved: 'Enregistré.',
  blockedHow: 'Pour les autoriser',
  blockedSteps: [
    'Ouvrez les réglages du site : l’icône à côté de l’adresse ou, pour une app installée, les réglages du téléphone pour « Gabes Adventure ».',
    'Mettez Notifications sur Autoriser.',
    'Revenez sur cette page.',
  ],
  iphoneHow: 'Sur un iPhone ou un iPad',
  iphoneSteps: [
    'Ouvrez cette page dans Safari et touchez Partager.',
    'Choisissez « Sur l’écran d’accueil ».',
    'Ouvrez l’app depuis sa nouvelle icône, revenez ici et activez les notifications.',
  ],
  about: 'Me prévenir pour',
  aboutHint: 'Choisissez ce que cet appareil vous annonce.',
  topics: {
    requests: {
      name: 'Demandes de réservation',
      hint: 'Une famille, une classe ou une équipe demande à venir.',
    },
    cinema: {
      name: 'Réservations cinéma',
      hint: 'Des places réservées pour une soirée cinéma.',
    },
    'open-day': {
      name: 'Inscriptions aux portes ouvertes',
      hint: 'Quelqu’un s’inscrit aux portes ouvertes.',
    },
    camps: {
      name: 'Réservations camping',
      hint: 'Quelqu’un réserve une place à un camp.',
    },
    courses: {
      name: 'Demandes de formation',
      hint: 'Quelqu’un demande une formation.',
    },
    nudges: {
      name: 'Signes des collègues',
      hint: 'Un collègue vous appelle, ou répond à votre signe.',
    },
  },
  lastTopic: 'Gardez-en au moins une, ou désactivez les notifications.',
  privacy:
    'Pour une réservation, la notification dit ce qui est réservé, pour combien de personnes et quand. Le nom et le numéro du visiteur restent dans l’app.',
  otherDevices: 'Vos autres appareils',
  noOthers: 'Aucun. Ouvrez cette page sur un autre appareil pour l’ajouter.',
  since: (day) => `Depuis le ${day}`,
  lastSent: (when) => `Dernière notification : ${when}`,
  neverSent: 'Rien d’envoyé pour l’instant',
  remove: 'Retirer',
  removeNamed: (device) => `Retirer ${device}`,
  removed: 'Retiré : cet appareil ne reçoit plus de notifications.',
  inviteTitle: 'Soyez prévenu dès qu’on réserve',
  inviteNudges: 'Soyez prévenu quand un collègue vous fait signe',
  inviteBody:
    'Recevez une notification sur cet appareil, même quand l’app est fermée.',
  inviteStopped: 'Cet appareil ne reçoit plus de notifications. Réactivez-les.',
  inviteHow: 'Comment les activer',
  notNow: 'Pas maintenant',
  problems: {
    offline: 'Pas de connexion. Réessayez quand vous aurez du réseau.',
    failed: 'Ça n’a pas marché. Réessayez dans un instant.',
    gone: 'Cet appareil ne reçoit plus de notifications. Réactivez-les.',
  },
};
