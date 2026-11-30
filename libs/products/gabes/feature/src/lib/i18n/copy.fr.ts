import type { GabesCopy } from './copy.en';

export const FR: GabesCopy = {
  app: {
    name: 'Gabes Adventure',
    skip: 'Aller au contenu',
    nav: 'Menu principal',
    board: 'Tableau d’état',
    language: 'Langue',
    demo: 'Parc de démonstration : les noms et les mesures sont inventés.',
    checklists: 'Check-lists',
    noSignal: 'Pas de réseau (démo)',
    waiting: (count: string) => `Contrôles en attente d’envoi : ${count}`,
    sendNow: 'Envoyer maintenant',
  },
  board: {
    title: 'Aujourd’hui au parc',
    lead: 'Ce qui peut tourner maintenant. Le moindre manque ou doute garde une activité fermée.',
    loading: 'Chargement de la journée…',
    error: 'Les données du jour n’ont pas pu être chargées.',
    retry: 'Réessayer',
    open: 'Ouvert',
    paused: 'En pause',
    closed: 'Fermé',
    onDuty: 'En poste',
    nobody: 'Personne pour l’instant',
    lastGust: 'Dernière rafale',
    gustAt: (gust: string, time: string) => `${gust} km/h à ${time}`,
    noGust: 'Pas encore de mesure',
    reportFault: 'Signaler une panne',
    faultNote: 'Signalé depuis le tableau d’état',
    reportedFault: (activity: string) =>
      `Panne signalée : ${activity} reste fermé jusqu’à sa levée.`,
    openingChecklist: 'Check-list d’ouverture',
    closingChecklist: 'Check-list de fermeture',
    savedOnPhone:
      'Une check-list est enregistrée sur ce téléphone. Elle compte une fois envoyée.',
    refused: (reason: string) => `Le serveur a refusé un contrôle : ${reason}`,
  },
  checklist: {
    opening: (activity: string) => `Check-list d’ouverture : ${activity}`,
    closing: (activity: string) => `Check-list de fermeture : ${activity}`,
    lead: 'Répondez à chaque ligne. Une ligne qui n’est pas OK demande une note et garde l’activité fermée.',
    ok: 'OK',
    notOk: 'Pas OK',
    note: 'Qu’avez-vous constaté ?',
    save: 'Enregistrer la check-list',
    back: 'Retour au tableau',
    unanswered: 'Répondez à chaque ligne.',
    needsNote:
      'Dites ce que vous avez constaté sur chaque ligne qui n’est pas OK.',
    empty:
      'Pas encore de check-list pour cette activité. Rédigez-la sous Check-lists.',
    notFound: 'Cette activité n’existe pas.',
    savedPassed: (activity: string) =>
      `Check-list enregistrée pour ${activity}.`,
    savedFailed: (activity: string) =>
      `Check-list enregistrée pour ${activity}. Une ligne n’est pas OK : l’activité reste fermée.`,
  },
  admin: {
    title: 'Check-lists',
    lead: 'Rédigez les check-lists d’ouverture et de fermeture de chaque activité dans les trois langues. L’équipe reçoit la nouvelle liste dès l’enregistrement.',
    placeholder:
      'Les listes de démonstration sont des exemples, pas une check-list de sécurité. Rédigez les vôtres d’après les notices des fabricants, avec votre inspecteur.',
    activity: 'Activité',
    kind: 'Check-list',
    opening: 'Ouverture',
    closing: 'Fermeture',
    line: (n: string) => `Ligne ${n}`,
    arabic: 'Arabe',
    french: 'Français',
    english: 'Anglais',
    moveUp: (n: string) => `Monter la ligne ${n}`,
    moveDown: (n: string) => `Descendre la ligne ${n}`,
    remove: (n: string) => `Supprimer la ligne ${n}`,
    add: 'Ajouter une ligne',
    save: 'Enregistrer la check-list',
    saved: 'Check-list enregistrée.',
    incomplete: 'Chaque ligne doit être écrite dans les trois langues.',
    offline:
      'Pas de réseau : la check-list n’a pas été enregistrée. Réessayez avec une connexion.',
    failed: 'La check-list n’a pas pu être enregistrée.',
  },
  reasons: {
    noOpeningCheck: 'La check-list d’ouverture n’est pas faite.',
    failedCheck: 'Un contrôle a échoué. Une personne habilitée doit le lever.',
    closedForDay: 'Fermé pour la journée.',
    missingCrew: (roles: string) => `Manque en poste : ${roles}.`,
    noWindLimit:
      'Aucune limite de vent n’est fixée. Fixez-la dans le panneau d’administration.',
    noWindReading: 'Pas encore de mesure du vent. Mesurez-le à la tour.',
    staleWindReading: (minutes: string) =>
      `La dernière mesure du vent date de ${minutes} minutes.`,
    tooWindy: (gust: string, limit: string) =>
      `Rafales de ${gust} km/h, au-dessus de sa limite de ${limit} km/h.`,
  },
  roles: {
    'tower-operator': 'Opérateur à la tour',
    'landing-operator': 'Opérateur à l’arrivée',
    rescuer: 'Sauveteur',
    'first-aider': 'Secouriste',
    instructor: 'Moniteur',
    host: 'Hôte',
  },
};
