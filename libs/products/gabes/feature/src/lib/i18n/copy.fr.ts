import type { GabesCopy } from './copy.en';

export const FR: GabesCopy = {
  app: {
    name: 'Gabes Adventure',
    skip: 'Aller au contenu',
    nav: 'Menu principal',
    board: 'Tableau d’état',
    language: 'Langue',
    demo: 'Parc de démonstration : les noms et les mesures sont inventés.',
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
