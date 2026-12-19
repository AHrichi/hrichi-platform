import type { GuidesCopy } from './guides-copy.en';

export const GUIDES_FR: GuidesCopy = {
  hub: {
    search: 'Trouver un guide',
    searchHint: 'Un mot dans n’importe quelle langue : ladder, échelle, سلم.',
    found: (count: string) => `Guides trouvés : ${count}`,
    none: 'Aucun guide n’a tous ces mots. Essayez un seul mot.',
    carryOn: 'Reprendre là où vous en étiez',
    stepOf: (step: string, total: string) => `Étape ${step} sur ${total}`,
    ready: 'Préparation',
    checking: 'Vérification du travail',
    pages: 'Chaque sorte de guide',
    draft: 'Brouillon',
  },
  kinds: {
    safety: 'Guide de sécurité',
    knot: 'Nœud',
    gear: 'Matériel',
  },
  run: {
    back: 'Guides',
    progress: 'Avancement',
    notFound: 'Il n’y a pas de guide à cette adresse.',
    draft:
      'Pas encore approuvé par le propriétaire dans cette langue : suivez-le avec quelqu’un qui connaît le travail.',
    ready: 'Se préparer',
    readyLead: 'Cochez chaque point une fois fait.',
    wear: 'À porter',
    never: 'Jamais',
    start: 'Commencer',
    left: (count: string) => `Encore à cocher : ${count}`,
    step: (step: string, total: string) => `Étape ${step} sur ${total}`,
    previous: 'Retour',
    next: 'Étape suivante',
    lastStep: 'Dernière étape faite',
    check: 'Vérifiez avant de vous y fier',
    finish: 'Terminé',
    done: 'Terminé',
    doneBody: (time: string) =>
      `Toutes les étapes faites, à ${time}. Ce téléphone le garde ; l’équipe le verra quand les tâches arriveront.`,
    again: 'Recommencer',
    card: 'La fiche complète',
    awake: 'L’écran reste allumé tant qu’un guide est ouvert.',
  },
};
